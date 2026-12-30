import {command} from './commands.js'
import {byReference,heightOf,heightRequests} from './edits.js'
import {validateCommand} from './program.js'

// A precise local match is also available in exported offline copies. If any
// clause fails, defer the *whole* utterance to the model with the live scene.
const number=q=>({一:1,两:2,二:2,三:3,四:4,五:5,六:6,七:7,八:8,九:9,十:10}[q]||Number(q))
const repeat=/([一二两三四五六七八九十]|\d+)\s*(?:次|下)$/
const reject=/不要|不想|不用|无需|别再|禁止|取消|不许|停止|移除|删掉/
const clauses=q=>q.split(/(?:[，,；;。！!\n]+|然后|接着|随后|之后再|再(?=去|跳|走|向|下雨|降雨|按|进|出|操作|等|把|让)|最后再|最后把|接下来)/).map(s=>s.trim().replace(/^(?:先|再|最后)(?=去|让|把|到|跳|走|等|下|给|将|进|出|按|用|操作)/,'')).filter(Boolean)
// Resolve lists against the current game's actual devices. In particular,
// never let an ambiguous second name silently reuse the selected object.
function deviceList(q,items){
  const match=q.match(/^(?:请|帮我|让机器人|让伙伴)?(?:先|再|最后)?(?:依次|分别|挨个|先后|按顺序)?(操作|点击|轻触|踩下|踩上|走上|使用|按下)(.+)$/)
  if(!match||reject.test(q))return
  const names=match[2].split(/、|和|与|以及/)
  if(names.length<2)return
  const devices=items.filter(o=>o.type==='prop').map(o=>({...o,selected:false}))
  const steps=[]
  for(const name of names){
    const o=byReference(name.trim(),devices)
    if(!o||repeat.test(name))return null
    if(/点击|轻触/.test(match[1])){
      if(!o.tappable)return null
      steps.push({op:'tap',target:o.id})
    }else if(o.pad)steps.push({op:'go',target:o.id})
    else if(o.verbs?.length===1&&!/踩|走上/.test(match[1]))steps.push({op:'use',target:o.id,verb:o.verbs[0]})
    else return null
  }
  return {op:'plan',steps}
}
function single(q,items){
  const sequence=deviceList(q,items)
  if(sequence!==undefined)return sequence
  if(/^(?:请|帮我)?(?:点按|点击|轻触|点一下|点)/.test(q)&&!reject.test(q)){
    const o=byReference(q,items.filter(p=>p.type==='prop'))
    if(o?.tappable)return {op:'tap',target:o.id}
  }
  const wait=q.match(/^(?:等|停|等候|等待|停留)([一二两三四五六七八九十]|\d+)\s*秒$/)
  if(wait&&number(wait[1])>0&&number(wait[1])<=30)return {op:'wait',seconds:number(wait[1])}
  if(/^(?:让机器人)?(?:出来|出门|出屋|回到室外|返回地面|离开房间|退出房间|出去)$/.test(q))return {op:'exit'}
  const candidates=items.filter(o=>o.verbs?.length||o.indoors)
  if(candidates.length&&!reject.test(q)){
    // Explicit names win over both a previous selection and an action at
    // another location. In particular, never walk to a different machine
    // just because it implements the verb the player asked for.
    const named=byReference(q,items.filter(p=>p.type==='prop').map(p=>({...p,selected:false})))
    const matches=candidates.filter(p=>p.verbs?.some(v=>q.includes(v)))
    const o=named||(matches.length===1?matches[0]:byReference(q,candidates))
    if(o){
      if(o.pad&&/踩|踏|走上|站上|按下|操作|互动/.test(q))return {op:'go',target:o.id}
      if(o.tappable&&!o.verbs?.length&&/操作|互动/.test(q))return {op:'tap',target:o.id}
      const action=o.verbs?.filter(v=>q.includes(v)).sort((x,y)=>y.length-x.length)[0]
      if(named&&matches.length&&!action)return null
      if(action&&!(/^(?:进入|进到|走进)/.test(q)&&o.enterable))return {op:'use',target:o.id,verb:action}
      if(o.verbs?.length&&/操作|互动|交互|使用|按下|按一下|按$|敲$/.test(q)&&
        (o.verbs.length===1||/互动|交互/.test(q)))
        return {op:'use',target:o.id,verb:o.verbs[0]}
    }
  }
  if(/^(?:让)?(?:伙伴|小?机器人|角色)?(?:原地)?(?:跳跃|起跳|跳一下|跳起来|跳|蹦)$/i.test(q))return {op:'jump'}
  if(/(?:到|去|抵达)(?:这里|那儿|选中位置|这里来|这儿)$/.test(q)){
    const o=items.find(p=>p.selected)
    if(o)return {op:'go',target:o.id}
  }
  return command(q,items)
}
function stepsFor(q,items){
  q=q.replace(/按([一二两三四五六七八九十\d]+(?:次|下))键/,'按键$1')
  const count=q.match(repeat),n=count?number(count[1]):1
  if(!n||n>12)return
  const clean=count?q.slice(0,count.index).replace(/连续|连着|连$/g,''):q
  if(count&&deviceList(clean,items)!==undefined)return
  const c=single(clean,items)
  if(!c||['none','undo'].includes(c.op))return
  if(count&&c.op==='go'&&items.some(o=>o.id===c.target&&o.pad))
    return [c,...Array.from({length:n-1},()=>({op:'jump'}))]
  if(count&&!['jump','use','tap','interact','edit'].includes(c.op))return
  const steps=c.op==='plan'?c.steps:[c]
  if(n*steps.length>12)return
  return Array.from({length:n},()=>steps).flat()
}

export function intent(text,items,session){
  const q=text.trim().replace(/[。！!]+$/,'')
  if(!q)return {op:'none'}
  if(/^(?:停止|取消|中止|中断)(?:执行|计划|行动|自动|任务|指令|操作|挑战)?$/.test(q))return {op:'stop'}
  if(session&&!/每当|如果|当.+时|玩法|设计|触发|写一个/.test(q)){
    const goal=valueGoal(q,session.game.labels,items)
    if(goal)return goal
  }
  if(/^(?:取消|删除|移除|关闭|清除|关掉)(?:当前|这个|自创|编写的|新的)?(?:玩法|游戏规则|挑战|新规则)$/.test(q))return {op:'removeGame'}
  if(!reject.test(q)&&/(?:自动|自己|帮我|替我|直接|让伙伴|让机器人|请).*(?:完成|通关|解开|解谜|解锁|玩一遍)|^(?:通关|演示玩法|完成挑战|解开谜题|运行玩法)$/.test(q)&&!/(?:创作|编写|设计|新玩法|做个)/.test(q))
    return {op:'solve'}
  const revise=/(?:修改|调整|改造|改写|更改).{0,7}(?:玩法|规则|机关|挑战|游戏|谜题)|(?:现有|已有|原本|当前|刚才|这个|原来)的?(?:玩法|规则|机关|挑战|游戏|谜题)|在此基础|沿用|保留.{0,4}规则/.test(q)
  if(!/^(?:不要|不用|禁止|不想|取消|别)/.test(q)&&
    /(?:设计|自创|创建|想玩|发明|添加|加个|做|换|生成|来个|写|改|玩|出个|增加|加入|创造|想要).*(?:玩法|游戏|机关|谜题|挑战|密室|解谜|机制|小游戏|规则)|(?:设计|自创|编写|改造).*(?:室内|房间|关卡)|^(?:新玩法|新游戏|新规则|玩法|做个小游戏)/.test(q))
    return {op:'compose',revise,rule:/联动规则|新规则|^规则|只要规则/.test(q)&&!/挑战|解谜|玩法/.test(q)}
  const condition=/每(?:次|当|逢|跳|按|碰|点击|点|敲)|如果|只要|只有|当.{1,30}时|累计|第.{1,3}次|连续.{1,12}次.{1,}|每.{1,8}次就|(?:靠近|点击|下雨|跳跃|互动|触碰).{0,32}(?:的时候|后就|就会|时)/.test(q)
  const quick=command(q,items)
  if(condition){
    if(reject.test(q)&&!/(?:如果|每当|只有)/.test(q))return {op:'none'}
    if(['react','bind'].includes(quick?.op)&&!/(?:次|[，,；;]|并且|同时|和|然后)/.test(q))return quick
    return {op:'compose',rule:true,revise}
  }
  if(quick?.op==='deliver'||quick?.op==='tint'||quick?.op==='plan')return quick
  const phrases=clauses(q)
  if(phrases.length===1&&!repeat.test(q)){
    if(/(?:跳|按|敲).{0,3}[次下]键/.test(q))return null
    const action=single(q,items)
    return action?.op==='plan'&&action.steps.length>12?null:action
  }
  const steps=[]
  let context=items
  for(const clause of phrases){
    const group=stepsFor(clause,context)
    if(!group)return null
    steps.push(...group)
    const prev=group.at(-1)
    if(prev.target)context=items.map(p=>({...p,selected:p.id===prev.target,selectedPart:p.id===prev.target?prev.part:undefined}))
  }
  return steps.length>12?null:steps.length===1?steps[0]:steps.length?{op:'plan',steps}:null
}

// Translate a requested value into a predicate, not a write to the game.
// Only the character's legal, observable actions can change the variables.
function valueGoal(q,labels,items){
  const [head,...tail]=q.split(/[，,。；;]/)
  if(tail.some(t=>t&&!/^(?:先|就|之后|然后)?(?:别|不|无需|勿|停)/.test(t)))return
  const amount=head.match(/(至少|不低于|最多|不超过|等于|变成|为|到|凑成|达到|调成|弄成|变为|=)\s*(-?\d+(?:\.\d+)?|[一二两三四五六七八九十])(?:点|格|个|级|下|次)?(?:后|就)?(?:停|停下|停止)?$/)
  if(!amount||/不要|别把|禁止|不许/.test(head))return
  const entries=labels.filter(([,label])=>head.includes(label))
  if(entries.length!==1)return
  const avoid=items.filter(o=>o.verbs&&tail.some(q=>[o.name,o.sourceName,...o.verbs].some(v=>v&&q.includes(v)))).map(o=>o.id)
  return {op:'goal',key:entries[0][0],value:number(amount[2]),
    compare:/至少|不低于/.test(amount[1])?'ge':/最多|不超过/.test(amount[1])?'le':'eq',
    beforeWin:!!tail.length||/停/.test(q),avoid}
}

// Enter or leave the single custom room when an instruction names a
// machine on the other side of its door. Never teleport to the machine.
export function viaDoors(c,session,indoors){
  const game=session?.game
  if(!game?.room||!['go','use','tap','enter','plan'].includes(c.op))return c
  const steps=[]
  for(const step of c.op==='plan'?c.steps:[c]){
    const item=game.targets.get(step.target)
    if(item&&['go','use','tap','interact','enter'].includes(step.op)&&item.room!==indoors){
      steps.push(indoors?{op:'exit'}:{op:'enter',target:game.room.host})
      indoors=item.room
    }
    if(step.op==='enter')indoors=true
    if(step.op==='exit')indoors=false
    steps.push(step)
  }
  return steps.length===1?steps[0]:{op:'plan',steps}
}

// A syntactically valid plan may still drop half a request. Feed precise
// omissions back to the planner for one repair rather than running a prefix.
export function checkIntent(c,text,world,state){
  if(c?.op==='goal'){
    if(!Object.hasOwn(state?.game?.vars||{},c.key)||!['eq','le','ge'].includes(c.compare)||
      !(Number.isFinite(c.value)||typeof c.value==='boolean')||c.beforeWin!==undefined&&typeof c.beforeWin!=='boolean'||
      c.avoid!==undefined&&(!Array.isArray(c.avoid)||!c.avoid.every(id=>world.some(o=>o.id===id))))
      throw Error('请给出玩法中真实存在的变量和目标值')
    return c
  }
  if(c?.op==='compose'){
    if(typeof c.rule!=='boolean')throw Error('请注明是否为局部联动')
    return c
  }
  validateCommand(c,world)
  if(c.op==='none')return c
  const steps=c.op==='plan'?c.steps:[c]
  let cursor=0
  for(const phrase of clauses(text)){
    const list=deviceList(phrase,world)
    if(!list)continue
    for(const wanted of list.steps){
      const index=steps.findIndex((s,i)=>i>=cursor&&s.op===wanted.op&&s.target===wanted.target&&(!s.verb||s.verb===wanted.verb))
      if(index<0)throw Error('请按顺序执行全部机关，缺少 '+wanted.target+' 的 '+wanted.op)
      cursor=index+1
    }
  }
  for(const {part,height,exact,target} of heightRequests(text,world)){
    const edit=steps.find(a=>a.op==='edit'&&a.part===part&&(!target||a.target===target))
    if(!edit?.height)throw Error('必须逐项设置 height，漏了 '+(target||'')+' 的 '+part)
    if(exact?Math.abs(edit.height-height)>.001:(edit.height-1)*(height-1)<=0)
      throw Error(part+' 的高度方向或倍数不符合要求，请使用 height='+height)
  }
  if(steps.some(s=>s.op==='edit'&&s.factor)&&heightOf(text)&&!/大小|放大|缩小|变大|变小/.test(text))
    throw Error('只要求改高度，应用 height 而非 factor')
  const jumps=text.match(/跳(?:跃)?([一二两三四五六七八九十]|\d+)\s*(?:次|下)/)
  if(jumps&&steps.filter(a=>a.op==='jump').length!==number(jumps[1]))throw Error('跳跃次数不对，请按要求展开动作')
  return c
}
