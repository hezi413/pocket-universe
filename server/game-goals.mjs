// Tests derived from the player's concrete constraints. They do not supply
// event code, an order of operations, or the solution. The author invents all
// three, and receives any failed check as feedback for the next attempt.
import {byReference,heightRequests,partsOf,features,housesPattern} from '../src/workshop/edits.js'
import {nouns} from '../src/workshop/projection.js'

const countOf=s=>s==='两'?2:Number(s)||'零一二三四五六七八九十'.indexOf(s)
function pairOf(q,items){
  if(!/分别|一个.{1,12}一个|一[张枚块支个颗只件瓶台盒根].{1,12}另/.test(q))return
  const noun=q.match(/(?:2|两|二)[张枚块支个颗只件瓶台盒根]?([\u4e00-\u9fff]{1,8})/)?.[1]
  if(!noun)return
  for(let n=noun.length;n>0;n--){
    const group=items.filter(p=>p.sourceName?.includes(noun.slice(0,n)))
    if(group.length===2)return group
  }
}

export function goalsFor(input,spec){
  const text=input.prompt||'',items=spec.props.map(p=>({...p,selected:p.id===input.selected}))
  const selected=items.find(p=>p.selected)
  const explicit=items.map(p=>({...p,selected:false}))
  const anchored=selected&&!input.revise&&(!byReference(text,explicit)||/选中|这个物|这里|这座|它的/.test(text))
  const focus=byReference(text.split(/跳/)[0],items)
  const nearJump=/(?:附近|旁边|身边|靠近|边上|周围)[^，,。]{0,10}跳/.test(text)&&focus
  const twin=pairOf(text,items)
  const plate=text.match(/(?:([二两三四五六2-6])\s*[块枚个片张面座]?(?:不同颜色的|发光的|不同的|彩色|发光)?(?:踏板|地砖|踩板)|(?:踩上|踩下|脚踩|踩踏).{0,10}(?:板|砖|格)|踏板|踩板)/)
  const plates=plate&&(countOf(plate[1])>0?countOf(plate[1]):1)
  const heights=heightRequests(text,items).filter(({target,part})=>
    input.mode!=='build'||!items.find(p=>p.id===target)?.edits?.[part]?.height)
  const wet=text.split(/[。！；，,]/).some(q=>!/(?:不|别|禁止|停|取消).{0,4}(?:下雨|降雨)/.test(q)&&
    /(?:成功|完成|通关|第.{1,5}次|触发|正确|破解|获胜).{0,14}(?:下雨|降雨)/.test(q))
  const requirements=[]
  // A constant height can pass an end-state test while doing nothing after
  // the first jump. Test the visible progression up to the named milestone.
  const milestone=text.match(/第([一二两三四五六七八九十]|\d+)次/)
  const prefix=text.slice(0,milestone?.index??text.length).split(/[。；;]/)[0]
  const rising=input.rule&&/(?:每[^。]{0,28}跳|跳(?:跃)?一次.{0,10}就)/.test(prefix)?
    heightRequests(prefix,items).filter(r=>!r.exact&&r.target):[]
  const repetitions=Math.max(2,Math.min(10,countOf(milestone?.[1])))
  for(const {target,part,height} of rising)requirements.push(
    'height 是相对原始造型的绝对倍数。每次有效跳跃都要让 '+target+' 的 '+part+' 继续'+(height>1?'升高':'降低')+
    '，请用计数变量计算新倍数，包含第 '+repetitions+' 次，不能重复设置常量。solution 至少实际跳 '+repetitions+' 次。')
  if(anchored)requirements.push('围绕选中的 '+selected.id+'（'+(selected.sourceName||selected.name)+'）设计，实际用到它或改变它。')
  const involved=new Set(),reactions=[],counts=[],taps=new Set(),order=[]
  let entrance
  for(const clause of text.split(/[，,。；;！\n]/)){
    if(/不需要|不要|不用|禁止|无需|不许|别用/.test(clause))continue
    const item=byReference(clause,explicit)||(/选中|这个|这里|它|附近|旁边|点一下|每次点击[时后，]?$/.test(clause)?selected:undefined)
    if(item&&/点击|轻触|点按|^(?:最后|然后|再|接着)?点(?!亮)/.test(clause)){
      taps.add(item.id)
      order.push([item.id,'tap'])
    }else if(item&&/(?:到|去|前往|靠近).{1,16}(?:收集|蓄能|反相|充电|启动|操作|激活|吸收|按下|拨动|敲)/.test(clause)&&
      !/房间|室内|密室/.test(clause)){
      involved.add(item.id)
      order.push([item.id,'walk'])
    }
    const repeated=clause.match(/(敲|按|操作|点击|轻触|收集|拨动|投放|输入|旋转|触碰).{0,10}?([一二两三四五六七八九十]|\d+)(?:次|下)/)
    if(item&&repeated){
      const n=countOf(repeated[2]),kind=/点击|轻触/.test(repeated[1])?'tap':'use'
      counts.push({id:item.id,n,kind})
      requirements.push(item.id+' 必须实际执行 '+n+' 次 '+kind+'。建议在一个动作内用计数器记录次数，不能只做最后一步绕过前面。')
    }
    if(item&&housesPattern.test(clause)&&features.garden[2].test(clause)&&/回应|响应|变化|联动|共鸣/.test(clause)){
      for(const part of ['flower','houses'])if(partsOf(item).includes(part))reactions.push([item.id,part])
    }
    for(const p of items){
      const names=[p.sourceName,p.name,nouns[p.sourceKind]].filter(n=>n&&clause.includes(n)&&n.length>1)
      if(!names.length)continue
      const n=names.sort((a,b)=>b.length-a.length)[0]
      if(items.some(o=>o!==p&&[o.name,o.sourceName,nouns[o.sourceKind]].includes(n)))continue
      const [before,after]=clause.split(n)
      if(/^(?:上面|里|里面|中|的|内|上){0,3}(?:房间|密室|屋内|内部|大厅)/.test(after))entrance=p.id
      if(/^(?:里面|上面|中的|里的|上的|旁边|里|的|内|上){0,3}(?:数字|取|谜题|算式|按|敲|读|提取|收集|转动|输入|充电|触发|操作|调节|获取|控制|拿|开关)/.test(after)||
        /(?:使用|操作|按下|转动|点按|拨动|收集|敲击|启动|激活)(?:这个|那个|白色|黑色)?$/.test(before))involved.add(p.id)
    }
  }
  if(entrance)requirements.push('room.host 必须是 '+entrance)
  if(plates)requirements.push('房间里需要'+(plates===1?'可踩的':plates+' 块不同的')+'踏板。每块必须单独用 step，动词填空，走上去自动触发，解法里写 go:踏板id。')
  for(const id of taps)requirements.push('点击触发。请使用 ["tap","'+id+'","","代码"]，solution 写 "tap:'+id+'"。')
  if(spec.links.length&&/切换|交替|轮流/.test(text)&&text.includes('桥'))requirements.push('每次切换请直接调用 bridge(); 自动读取并反转当前桥面，不能通过独立变量推断桥面状态。')
  for(const id of involved)requirements.push(id+' 是必要的操作地点，必须在此通过 '+(taps.has(id)?'tap':'use 或 near')+' 改变通关需要的变量，不能只有提示或装饰。')
  if(order.some(([,kind])=>kind==='walk'))
    requirements.push('必须按顺序 '+order.map(([id,kind])=>kind==='walk'?'机器人走到 '+id+' 进行 use（禁止 tap）':'玩家 tap:'+id).join(' → '))
  for(const [id,part] of reactions)requirements.push('按用户要求触发 '+id+' 上 '+part+' 的可见变化，使用 paint、spin、height、lift 或 size。')
  if(nearJump)requirements.push("jump 必须先判断 if(nearby('"+focus.id+"')){...}。离开此处跳跃绝不能累计或领奖。solution 第一项用 go:"+focus.id)
  if(twin)requirements.push('两个实物 '+twin.map(p=>p.sourceName+'='+p.id).join(' 与 ')+' 各分配一个不同动作，必须在通关路线中实际使用两个不同 id。不能给每个实物都分配相同动作。')
  if(wet)requirements.push('成功后必须调用 rain(true)')
  for(const {part,target,height,exact} of heights)requirements.push((target||'对应实物')+' 的 '+part+' 必须使用 height '+(exact?'倍数 '+height:height>1?'升高':'变矮'))
  const operated=id=>e=>e.id===id&&(Object.keys(e.vars).some(k=>e.before[k]!==e.vars[k])||e.effects.some(([op])=>op==='win'||
    input.rule&&!['hint','say'].includes(op)))
  // Preserve observable requirements as part of the state used by replanning.
  // The real simulation below still has the final say on order and effects.
  const checks=[
    ...[...involved].map(id=>({when:operated(id)})),
    ...[...taps].map(id=>({when:e=>e.kind==='tap'&&e.id===id})),
    ...counts.map(({id,n,kind})=>({count:n,when:e=>e.kind===kind&&e.id===id})),
    ...reactions.map(([id,part])=>({when:e=>e.effects.some(([,a,b])=>a===id&&b===part)})),
    ...heights.map(({target,part})=>({when:e=>e.effects.some(([op,a,b])=>op==='height'&&(!target||a===target)&&b===part)}))
  ]
  function check(def,g,events){
    if(anchored&&!Object.hasOwn(def.bindings,selected.id))
      throw Error('玩法没有使用选中的 '+selected.id+'，请让它参与互动')
    if(entrance&&def.room?.host!==entrance)throw Error('指定房间入口必须绑定到 '+entrance)
    if(plates){
      const n=def.room?.props.filter(o=>o.pad).length
      if(!n||plates>1&&n!==plates)throw Error('请用 step 事件实现用户要求的 '+plates+' 块可踩踏板')
      if(!events.some(e=>e.kind==='step'))throw Error('实测路线没有踩上任何踏板')
    }
    let index=-1
    for(const [id,kind] of order){
      index=events.findIndex((e,i)=>i>index&&e.id===id&&(kind==='tap'?e.kind==='tap':['use','near'].includes(e.kind)))
      if(index<0)throw Error(kind==='walk'?'要求机器人到 '+id+' 处实际操作，请使用 use，不能用 tap 隔空触发':'需要按顺序直接点击 '+id+'，请使用 tap 事件和 tap:'+id+' 测试动作')
    }
    for(const id of taps){
      const event=events.find(e=>e.kind==='tap'&&e.id===id)
      if(!event)throw Error('需要直接点击 '+id+'，请使用 tap 事件和 tap:'+id+' 测试动作')
      if(/切换|交替|轮流/.test(text)&&/桥/.test(text)){
        const toggles=(effects,from)=>effects.findLast(([kind])=>kind==='bridge')?.[1]===!from
        const before=event.env.bridged
        if(!toggles(event.effects,before))throw Error('首次点击没有切换桥面，请使用无参数 bridge()')
        if(/每次|每当|交替|轮流/.test(text)&&
          !toggles(event.program.run(event.vars,{...event.env,bridged:!before}).effects,!before))
          throw Error('再次点击没有切回原来的桥面，请使用无参数 bridge()')
      }
    }
    for(const {id,n,kind} of counts){
      const total=events.filter(e=>e.id===id&&e.kind===kind).length
      if(total!==n)throw Error(id+' 要实际 '+kind+' '+n+' 次，通关却只用了 '+total+' 次。请补足前置条件，计数操作不要拆成不同按钮。')
    }
    for(const id of involved){
      const changed=events.some(operated(id))
      if(!changed)throw Error('通关过程没有操作 '+id+' 并改变数值，请把用户指定的地点写进解题逻辑。')
    }
    for(const [id,part] of reactions)if(!g.looks.has(id+'/'+part))
      throw Error(id+' 上的 '+part+' 没有按要求联动，不能用整体发光替代')
    if(wet&&!g.rain)throw Error('结束时没有按要求下雨，需在正确分支执行 rain(true)')
    for(const {part,target,height,exact} of heights){
      const ids=target?[target]:[...def.targets].filter(([,o])=>o.parts.includes(part)).map(([id])=>id)
      const changed=ids.some(id=>{
        const level=g.looks.get(id+'/'+part)?.height
        return level&&(exact?Math.abs(level-height)<.01:(level-1)*(height-1)>0)
      })
      if(!changed)throw Error(ids.join('/')+' 未按要求改变 '+part+' 高度，请使用 height'+(exact?' 倍数 '+height:''))
    }
    if(twin){
      const actions=twin.map(o=>events.filter(e=>e.kind==='use'&&e.id===o.id))
      if(actions.some(group=>!group.length))throw Error('解法遗漏了指定的第二个实物，两个不同 id 必须承担不同的操作')
      const menu=twin.map(o=>def.verbs.get(o.id)?.slice().sort().join('|'))
      if(menu[0]===menu[1]&&def.verbs.get(twin[0].id)?.length>1)throw Error('两处包含完全相同的多个动作，请区分用途，每件实物仅保留自己的那一个动作')
    }
    for(const {part,height,target} of rising){
      const jumps=events.filter(e=>e.kind==='jump')
      let prior=1
      for(let i=0;i<repetitions;i++){
        const effect=jumps[i]?.effects.findLast(([op,a,b])=>op==='height'&&a===target&&b===part)
        const next=effect?Math.max(.3,Math.min(3,effect[3])):prior
        if((next-prior)*(height-1)<=0)
          throw Error('第 '+(i+1)+' 次跳跃 '+part+' 的高度没有继续变化，请让每次有效跳跃都按计数计算 height。')
        prior=next
      }
    }
    if(nearJump){
      const jumps=events.filter(e=>e.kind==='jump')
      if(!jumps.length)throw Error('请编写并测试在 '+focus.id+' 附近的 jump 事件')
      for(const {program,before,env} of jumps){
        // Counterfactual replay with identical clock, weather and inventory.
        // Only distance changes. A far-away jump may give a hint, no reward.
        const far=program.run(before,{...env,distance:()=>999})
        if(!program.reads.has('distance:'+focus.id)||Object.keys(before).some(k=>before[k]!==far.vars[k])||
          far.effects.some(([op])=>!['say','hint'].includes(op)))
          throw Error('在目标以外跳跃也能触发事件，必须用 nearby(\''+focus.id+'\') 限制整个 jump 分支')
      }
      const threshold=text.match(/第([一二两三四五六七八九十]|\d+)次.{0,12}(?:下雨|降雨)/)?.[1]
      const count=countOf(threshold)
      if(wet&&count>0&&jumps.findIndex(row=>row.effects.some(([op,v])=>op==='rain'&&v))!==count-1)
        throw Error('下雨时机有误，需要在第 '+count+' 次有效跳跃时触发')
    }
  }
  // Changing a counter once doesn't prove the actual puzzle depends on it.
  // Replay without each explicit input, or one press short of a required
  // count. Optional routes and ambient rules have no such obligation.
  function* shortcuts(def){
    if(!def.challenge||/任选|可选|选做|支线|或是|或者|多种解法|不同解法|非必需|允许跳过|可以跳过/.test(text))return
    const inputs=new Set([...involved,...counts.map(c=>c.id),...(twin||[]).map(p=>p.id)])
    for(const id of [...inputs].slice(0,4)){
      const count=counts.find(c=>c.id===id)
      const matches=s=>s.target===id&&(count?s.op===count.kind:s.op==='use'||s.op==='tap')
      const last=def.steps.findLastIndex(matches)
      if(last<0)continue
      const steps=def.steps.filter((s,i)=>count?i!==last:!matches(s))
      if(steps.length)yield {id,steps,reason:count?'少一次操作':'不操作'}
    }
  }
  return {requirements,check,checks,shortcuts}
}
