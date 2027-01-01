import {partsOf} from './edits.js'
import {color,label,clamp,parts} from './values.js'
import {distanceToProp} from './footprint.js'
import {variables,handler} from './script.js'

const localEvents=['use','tap','near','leave','step']
const events=[...localEvents,'jump','weather','second','enter','exit','start']
const pair=(a,b)=>[a,b].sort().join('/')
const need=(value,message)=>{if(!value)throw Error(message);return value}
const name=(v,what,n=24)=>need(label(v,'',n),'缺少'+what)
const positions=[[-3,0],[0,-1.9],[3,0],[-1.5,1.15],[1.5,1.15],[-3.4,-2],[3.4,-2]]
function makeRoom(raw,targets){
  if(!raw)return
  const {host,nodes}=raw
  need(targets.has(host),'室内入口需要真实的景物 id')
  need(Array.isArray(nodes)&&nodes.length>=2&&nodes.length<=6,'室内需要 2～6 个机关')
  const props=[]
  for(const row of nodes){
    need(Array.isArray(row),'机关需要 [id,名称,x,z,颜色,零件]')
    let [id,title,x,z,paint,shapes]=row
    need(typeof id==='string'&&/^[a-z][a-z0-9_]{0,17}$/i.test(id)&&
      !/^(enter|exit|out|rain|flood|jump|wait|go|floor|actor|weather|frieze|__proto__|constructor|prototype|toString)$/.test(id)&&!targets.has(id),'机关 id 无效或重复')
    const geometry=parts(shapes)
    need(geometry.length&&geometry.length<=10&&geometry.length===shapes?.length,'请为 '+id+' 设计 1～10 个合法的几何零件')
    const open=([a,b])=>Math.hypot(a,b-2.52)>1.44&&props.every(p=>Math.hypot(a-p.x,b-p.z)>1.82)
    x=clamp(x,-3.65,3.65,0)
    z=clamp(z,-2.18,1.8,0)
    // Keep the entrance and a full capsule width clear, assigning the nearest
    // free socket only if authored locations overlap.
    if(!open([x,z])){
      const dist=p=>Math.hypot(p[0]-x,p[1]-z)
      const fallback=positions.filter(open).sort((p,q)=>dist(p)-dist(q))[0]
      ;[x,z]=need(fallback,'请将室内机关分开摆放')
    }
    const o={id,name:name(title,'机关名称',12),x,z,r:.58,h:1.62,parts:geometry,
      type:'prop',kind:'station',station:'custom',color:color(paint,'#85fff9')}
    props.push(o)
    targets.set(id,{room:true,parts:partsOf(o),o})
  }
  return {host,title:name(raw.title,'房间名称'),paint:color(raw.color,'#4c7594'),props,
    frieze:parts(raw.frieze).slice(0,7),hint:label(raw.hint,'',60)}
}

// Compile against the *actual* fitted models. Source ids must not silently bind
// to a different cup or keyboard after the user corrects a desk observation.
export function gameDefinition(raw,spec){
  need(raw&&typeof raw==='object'&&JSON.stringify(raw).length<=18000,'玩法文件过大')
  const vars=variables(raw.vars),title=name(raw.title,'玩法名称'),hint=name(raw.hint,'首步提示',80)
  const targets=new Map(spec.props.map(o=>[o.id,{room:false,parts:partsOf(o),o}]))
  const room=makeRoom(raw.room,targets)
  const rules=new Map(),verbs=new Map(),refs=new Set(),ops=new Set(),sensors=new Set(),taps=new Set()
  let length=0,door
  need(Array.isArray(raw.events)&&raw.events.length&&raw.events.length<=18,'需要 1～18 段事件')
  for(const row of raw.events){
    need(Array.isArray(row)&&row.length===4,'每个事件需 [事件,id,动作名,代码]')
    const [event,id,action,source]=row
    need(events.includes(event),'未知事件 '+String(event).slice(0,18))
    if(localEvents.includes(event)){
      need(targets.has(id),'触发物体不存在 '+String(id).slice(0,20))
      if(event==='step'){
        const entry=targets.get(id)
        need(entry.room,'step 踏板只能放在自创房间')
        Object.assign(entry.o,{sensor:true,pad:true,box:true,w:1.33,d:1.33,h:.12})
      }
      refs.add(id)
      if(event==='tap')taps.add(id)
      else if(event!=='use')sensors.add(id)
    }else if(!(['enter','exit'].includes(event)&&id===room?.host))
      need(id===''||id==null,'全局事件 '+event+' 的 id 应为空字符串')
    if(['enter','exit'].includes(event))need(room,'请先定义 room')
    const verb=event==='use'?name(action,'交互动作',12):''
    const key=[event,localEvents.includes(event)?id:'',verb].join('|')
    need(!rules.has(key)&&!verb.includes('|'),'请合并重复事件 '+key)
    let program
    try{program=handler(source,vars,targets)}catch(e){throw Error(key+' · '+e.message)}
    length+=source.length
    need(length<=7200,'整套玩法代码超过 7200 字符')
    for(const ref of program.references)refs.add(ref)
    for(const op of program.operations)ops.add(op)
    if(program.operations.has('enter')){
      need(event==='use'&&room?.host===id&&!door,'enter() 只能在房间入口的一个 use 事件中调用')
      door=program
      rules.set('door||',program)
      continue
    }
    if(verb){
      const choices=verbs.get(id)||[]
      need(choices.length<3,'每个地点最多设置三个动作')
      verbs.set(id,[...choices,verb])
    }
    rules.set(key,program)
  }
  if(room){
    refs.add(room.host)
    for(const o of room.props){
      if(o.pad)need(!verbs.has(o.id)&&!taps.has(o.id)&&!rules.has('near|'+o.id+'|'),o.id+' 踏板请只用 step 与可选的 leave')
      else need(verbs.has(o.id)||taps.has(o.id),'请为室内机关 '+o.id+' 编写 use、step 或 tap 事件')
    }
  }
  const bindings={}
  for(const id of refs){
    const {o,room}=targets.get(id)
    if(room)continue
    bindings[id]=o.sourceName||o.name
    if(raw.bindings)need(raw.bindings[id]===bindings[id],'桌面物件已改变，请为当前布局重新编写玩法')
  }
  const challenge=raw.mode!=='rule'
  if(challenge){
    need(ops.has('win')&&Object.keys(vars).length,'挑战需要 vars、状态判断和 win')
    need(verbs.size||sensors.size||taps.size,'挑战至少需要一个实地机关')
  }
  need([...ops].some(op=>!['say','hint','win','enter'].includes(op)),'请让玩法改变可见的世界或伙伴能力')
  const labels=Object.keys(vars).map(k=>[k,label(raw.labels?.[k],'',9)]).filter(([,title])=>title).slice(0,6)
  const additions=Array.isArray(raw.additions)?raw.additions.slice(-8).map(r=>({title:name(r.title,'规则名称'),hint:name(r.hint,'规则说明',80)})):[]
  const bridge=spec.projection?.bridgeId||spec.links?.[0]?.id
  if(ops.has('bridge'))need(bridge,'当前地图没有可开合的桥')
  const game={title,hint,vars,labels,rules,verbs,targets,sensors,taps,bridge,room,challenge,bindings,door,additions}
  const solution=raw.solution
  need(Array.isArray(solution)&&solution.length&&solution.length<=24,'solution 需要 1～24 步测试动作')
  game.steps=solutionSteps(game,solution)
  return game
}

export function solutionSteps(game,solution){
  const steps=[]
  let inside=false
  const changeRoom=to=>{
    if(inside===to)return
    need(game.room,'未定义室内')
    steps.push(to?{op:'enter',target:game.room.host}:{op:'exit'})
    inside=to
  }
  for(const token of solution){
    need(typeof token==='string'&&token.length<=50,'solution 必须使用简短的动作字符串')
    if(token==='enter'||token==='exit'||token==='out'){changeRoom(token==='enter');continue}
    if(['rain','flood','jump'].includes(token)){steps.push({op:token});continue}
    if(/^wait:([1-9]|1\d|20)$/.test(token)){steps.push({op:'wait',seconds:Number(token.slice(5))});continue}
    const go=token.startsWith('go:'),tap=token.startsWith('tap:')
    const [target,verb]=token.replace(/^(go|use|tap):/,'').split('|')
    const entry=need(game.targets.get(target),'solution 找不到 '+target)
    changeRoom(entry.room)
    const choices=game.verbs.get(target)
    if(tap||!go&&!choices&&game.taps.has(target)){
      need(game.taps.has(target),'这里没有对应的 tap 事件')
      steps.push({op:'tap',target})
      continue
    }
    if(go||!choices){steps.push({op:'go',target});continue}
    need(choices&&(!verb||choices.includes(verb)),target+' 缺少对应的 use 动作')
    steps.push({op:'use',target,verb:verb||choices[0]})
  }
  need(steps.length&&steps.length<=32,'通关步骤过多或为空')
  return steps
}

export function bindGame(spec,game){
  spec.game=game
  for(const o of spec.props){
    delete o.gameDoor
    delete o.tappable
    delete o.verbs
    if(game?.room?.host===o.id)o.gameDoor=true
    if(game?.taps.has(o.id))o.tappable=true
    if(game?.verbs.has(o.id))o.verbs=game.verbs.get(o.id)
  }
}

// The same live values are shown on both sides of a door. Only authored
// player-facing counters are displayed, not internal flags or source code.
export function counters(g){
  return g.game.labels.map(([key,title])=>{
    const v=g.vars[key]
    return title+' '+(typeof v==='boolean'?(v?'开':'关'):Math.round(v*100)/100)
  }).join('  ·  ')
}
export function guidance(g,indoors=false){
  if(g.error)return g.error
  if(g.won)return g.hint
  if(g.feedback&&g.feedback.inside===indoors)return g.feedback.text
  if(g.hintInside===indoors)return g.hint
  return indoors?g.game.room?.hint||'选择机关操作，观察数值和装置的变化':g.game.hint
}

// Hot installation creates a fresh session for the new handlers. Carry over
// only data, never bound closures, and do not mutate the undo snapshot.
export function keepProgress(previous,next){
  for(const k of ['vars','clock','revision','uses','last','triggers','marks','beams','looks','log','powers','shield','won','hint','hintInside']){
    const old=structuredClone(previous[k])
    if(k==='vars')next.vars={...next.vars,...old}
    else if(old instanceof Map)next[k]=new Map([...next[k],...old])
    else next[k]=old
  }
  next.feedback=null
  next.revision++
}

// One live session is shared by the outdoor scene and its authored interior.
// Script variables are primitive copies. Only a checked effect list crosses
// into the physics or rendering engine.
export function gameSession(game){
  let exterior
  const g={vars:{...game.vars},hint:game.hint,hintInside:false,won:false,clock:0,revision:0,uses:0,changed:0,
    marks:new Map(),beams:new Map(),looks:new Map(),powers:{},triggers:new Set(),log:[],game}
  function apply([op,a,b,c],s,say){
    if(op==='say'){say(a);return}
    if(op==='hint'){
      if(!g.won){g.hint=a;g.hintInside=!!s.indoors;g.feedback=null}
      return
    }
    if(op==='win'){
      g.won=true
      g.hint=a
      say('完成 · '+a)
      return
    }
    g.changed++
    switch(op){
      case 'glow':g.marks.set(a,b);break
      case 'dark':g.marks.delete(a);break
      case 'beam':g.beams.set(pair(a,b),{a,b,color:c});break
      case 'cut':g.beams.delete(pair(a,b));break
      case 'burst':g.burst={id:a,t:g.clock,color:b};break
      case 'rain':case 'flood':
        s[op]=a
        g[op]=a
        break
      case 'bridge':
        if(exterior?.removed?.has(game.bridge)===a)exterior.action('bridge',game.bridge)
        else g.changed--
        break
      case 'erupt':exterior?.action?.('erupt',a);break
      case 'boost':case 'light':g.powers[op]=g.clock+clamp(a,0,120);break
      case 'shield':g.shield=true;break
      case 'bounce':g.bounce=true;break
      case 'enter':g.allowed=true;break
      default:{
        const key=a+'/'+b,change=g.looks.get(key)||{}
        change[op]=op==='paint'?c:op==='spin'?clamp(c,-5,5):op==='lift'?clamp(c,0,2.5):clamp(c,.3,3)
        g.looks.set(key,change)
      }
    }
  }
  function fire(event,s,say,id='',verb=''){
    if(g.error)return false
    if(event==='use'&&!verb)verb=game.verbs.get(id)?.[0]
    const program=game.rules.get([event,id,verb].join('|'))
    if(!program)return false
    const env={rainy:s.rain,flooded:s.flood,indoors:!!s.indoors,seconds:Math.floor(g.clock),
      bridged:!!game.bridge&&!exterior?.removed?.has(game.bridge),
      distance(key){
        const target=game.targets.get(key)
        return env.indoors===target.room?Math.max(0,distanceToProp(s.actor,target.o)):999
      }}
    try{
      const result=program.run(g.vars,env)
      g.observe?.({kind:event,id,verb,program,env,before:g.vars,...result})
      g.vars=result.vars
      if(event==='use'||event==='tap'||event==='step'){
        g.uses++
        g.last={id,verb,count:g.uses,t:g.clock}
        g.feedback=null
        say((verb||(event==='step'?'踩下':'轻触'))+' · '+game.targets.get(id).o.name)
      }
      for(const effect of result.effects){
        if(effect[0]==='say'&&['use','tap','step','door','enter'].includes(event))g.feedback={text:effect[1],inside:!!s.indoors}
        apply(effect,s,say)
      }
      g.revision++
      if(event!=='second'||result.effects.length){
        g.log.unshift({event,id,verb,vars:{...g.vars},time:Math.round(g.clock)})
        if(g.log.length>24)g.log.pop()
      }
      return true
    }catch(err){
      g.error=event+' '+id+' · '+err.message
      say('玩法已暂停 · '+g.error)
      return false
    }
  }
  function attach(s,say,event){
    s.game=g
    if(!s.indoors)exterior=s
    g.triggers.clear()
    g.feedback=null
    if(event==='start'){g.rain=s.rain;g.flood=s.flood}
    else {s.rain=g.rain;s.flood=g.flood}
    fire(event,s,say)
    // Don't let a script-triggered shower re-trigger itself every frame.
    g.rain=s.rain;g.flood=s.flood
    g.bridged=!!game.bridge&&!exterior?.removed?.has(game.bridge)
  }
  function tick(dt,s,say){
    if(g.error)return
    if(game.bridge)g.bridged=!exterior?.removed?.has(game.bridge)
    const last=Math.floor(g.clock)
    g.clock+=dt
    if(g.rain!==s.rain||g.flood!==s.flood){
      g.rain=s.rain;g.flood=s.flood
      fire('weather',s,say)
    }
    for(const id of game.sensors){
      const target=game.targets.get(id)
      if(target.room!==!!s.indoors)continue
      const dist=distanceToProp(s.actor,target.o)
      const pad=target.o.pad
      // A floor pad triggers once per contact. Flying over a pad is legal,
      // and jumping on it in place releases it until the next landing.
      const offFloor=pad&&(s.actor.airborne||s.actor.seated)
      if(!g.triggers.has(id)&&!offFloor&&dist<=(pad?-.08:1.12)){
        g.triggers.add(id);fire(pad?'step':'near',s,say,id)
      }else if(g.triggers.has(id)&&(offFloor||dist>(pad?.04:1.42))){
        g.triggers.delete(id);fire('leave',s,say,id)
      }
    }
    if(Math.floor(g.clock)>last)fire('second',s,say)
  }
  function canOpen(s,say){
    if(!game.door)return true
    g.allowed=false
    fire('door',s,say)
    return g.allowed
  }
  return Object.assign(g,{fire,tick,attach,canOpen})
}
