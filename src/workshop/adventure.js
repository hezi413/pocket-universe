// Missions reference real, compiled props. Routes and reachability belong to
// the same navigator and collision world as direct movement and train rides.
import {list,label} from './values.js'
import {distanceToProp} from './footprint.js'

export const tasks={
  grow:{cargo:'清泉',take:'取水',give:'浇灌',reward:'花海盛开',color:'#5cffff',
    from:['spire','atoll','bottle','mug','jar'],to:['garden','grove','tree','plant']},
  power:{cargo:'电芯',take:'取电芯',give:'接通电源',reward:'电网重启，移动加速',color:'#ffda58',
    from:['crystal','mill','forge','windmill','calculator','battery'],to:['citadel','house','forge','tower','keyboard','monitor']},
  signal:{cargo:'信号芯片',take:'收集信号',give:'发射信号',reward:'救援焰火升空',color:'#ff9fed',
    from:['observatory','shrine','guardian','speaker','phone'],to:['beacon','lighthouse','arch','spire','observatory','tower']}
}
export const canEnter=o=>!!o&&(o.gameDoor===true||['citadel','shrine','forge','observatory','beacon','mill','spire','garden'].includes(o.form)||
  ['house','tower','lighthouse','windmill'].includes(o.kind))
const usablePlace=p=>p?.type==='prop'&&!['volcano','arch'].includes(p.form||p.kind)&&!p.station
export function checkDelivery(c,items){
  if(!Object.hasOwn(tasks,c.kind))throw Error('可以运送清泉、电芯或信号芯片')
  const a=items.find(p=>p.id===c.source),b=items.find(p=>p.id===c.target)
  if(!usablePlace(a)||!usablePlace(b)||a===b)throw Error('请指定两个不同的景物，避开火山和星门')
  return {from:a.id,to:b.id,kind:c.kind,title:tasks[c.kind].give+' · '+b.name}
}
// Explicit two-stop orders share the normal quest state. Keep names out of
// the verb match so places such as “净水高塔” don't count as commands.
export function deliveryOrder(q,items,byReference){
  const kind=/取水|接水|送水|运水|浇花|浇灌|灌溉|浇水|把水|把清泉|带水|送去水/.test(q)?'grow':
    /取电|送电|供电|充电|电芯|接通电源|运电/.test(q)?'power':
    /信号芯片|收集信号|传递信号|发射信号|送信号/.test(q)?'signal':null
  if(!kind||/不|别|勿|禁止/.test(q))return
  const places=items.filter(usablePlace).map(p=>({...p,selected:false}))
  for(const separator of q.matchAll(/送到|送往|送去|送给|运到|传给|交给|带到|拿到|带去|然后|[，,。]|去|给|向|到|浇|供电/g)){
    const a=byReference(q.slice(0,separator.index),places)
    const b=byReference(q.slice(separator.index+separator[0].length),places)
    if(a&&b&&a!==b)return {op:'deliver',kind,source:a.id,target:b.id}
  }
}
const rank=(o,types)=>Math.max(0,...[o.form||o.kind,o.sourceKind].map((k,i)=>types.includes(k)?
  (types.length-types.indexOf(k))*(i?.28:1):0))
export function planMissions(program,{props}){
  if(props.length<2||program.missions===false)return []
  const usable=props.filter(usablePlace)
  if(usable.length<2)return []
  const find=name=>typeof name==='string'&&name&&usable.find(p=>p.name===name||p.sourceName===name)
  const out=[]
  function add(a,b,kind,title){
    if(!a||!b||a===b||!Object.hasOwn(tasks,kind)||out.some(m=>m.kind===kind||m.to===b.id))return
    const task=tasks[kind]
    if(kind==='grow'&&!rank(b,task.to)&&usable.some(o=>rank(o,task.to)))return
    out.push({from:a.id,to:b.id,kind,title:label(title,task.give+' · '+b.name,22)})
  }
  for(const [x,y,kind,title] of list(program.missions).slice(0,6).map(list))add(find(x),find(y),kind,title)
  if(out.length)return out
  // Prefer places with an obvious use. A tiny scene may only support one job.
  const used=new Set()
  function choose(types,except){
    return usable.filter(o=>o!==except&&!out.some(m=>m.to===o.id)).sort((a,b)=>
      (rank(b,types)-rank(a,types))*3+(used.has(a.id)-used.has(b.id)))[0]
  }
  for(const [key,t] of Object.entries(tasks)){
    const b=choose(t.to)
    if(!b||!rank(b,t.to))continue
    const a=choose(t.from,b)||usable.find(p=>p!==b)
    if(!rank(a,t.from))continue
    add(a,b,key)
    used.add(a.id)
    if(out.length>=Math.min(3,Math.ceil(props.length/2)))break
  }
  if(!out.length)add(usable[0],usable.at(-1),'signal')
  return out
}
export function nextStep(j){
  const m=j.missions[j.index]
  if(!m||j.done.has(j.index))return
  const task=tasks[m.kind],delivering=!!j.cargo
  return {m,task,delivering,target:delivering?m.to:m.from,verb:delivering?task.give:task.take}
}
export function newJourney(spec,s,say){
  const j={missions:[...spec.missions||[]],index:0,done:new Set(),cargo:null,work:null,
    progress:0,visited:new Set(),rewards:new Map(),burst:null,door:null,rooms:new Map(),serial:0}
  const find=id=>spec.props.find(p=>p.id===id)
  const near=o=>distanceToProp(s.actor,o)<=(o.sensor?-.08:.74)
  function cancel(){
    j.work=null;j.progress=0
    s.actor.working=false
  }
  function choose(index){
    if(j.cargo){say('先把'+j.cargo+'送到'+find(nextStep(j).target).name);return false}
    if(!j.missions[index]||j.done.has(index))return false
    j.index=index
    return true
  }
  function deliver(c){
    let order
    try{order=checkDelivery(c,spec.props)}catch(error){say(error.message);return}
    const same=m=>m.from===order.from&&m.to===order.to&&m.kind===order.kind
    if(j.cargo&&!same(nextStep(j).m)){
      say('先把'+j.cargo+'送到'+find(nextStep(j).target).name)
      return
    }
    let index=j.missions.findIndex(same)
    if(index<0){
      if(j.missions.length>=12){say('本局委托已满');return}
      index=j.missions.push(order)-1
    }
    j.done.delete(index)
    j.index=index
    request('interact',nextStep(j).target,true)
  }
  function request(op,id,carryOn=false,choice){
    const step=nextStep(j)
    const o=find(id)||(id?null:op==='interact'&&step?find(step.target):
      spec.props.filter(p=>near(p)).sort((a,b)=>distanceToProp(s.actor,a)-distanceToProp(s.actor,b))[0])
    if(!o){say('请靠近景物，或点选要互动的地方');return}
    if(op==='interact'&&spec.room?.custom){
      if(o.pad)return s.action('go',o.id)
      if(!o.verbs?.length)return s.action('tap',o.id)
      op='use'
    }
    if(op==='use'&&(!s.game||!o.verbs?.length||choice&&!o.verbs.includes(choice))){say('没有找到这个机关动作');return}
    if(op==='enter'&&!canEnter(o)){say('这里没有入口');return}
    if(op==='interact'&&!j.cargo&&o.id!==step?.target){
      const index=j.missions.findIndex((m,k)=>m.from===o.id&&!j.done.has(k))
      if(index>=0)choose(index)
    }
    const next=nextStep(j)
    const job=op==='interact'&&o.id===next?.target?next:null
    const verb=op==='enter'?'进入':op==='use'?choice||o.verbs[0]:job?.verb||interaction(o)
    if(!near(o)||s.actor.seated||['boarding','alighting'].includes(s.phase))s.action('go',o.id)
    else s.action('stop')
    if(s.phase==='idle'&&!near(o)&&s.crossing?.state!=='waiting')return
    j.work={o,op,job,verb,carryOn}
    if(s.phase==='walk')say('去'+o.name+' · '+verb)
    return true
  }
  function interact(o){
    j.visited.add(o.id)
    if(spec.room){spec.room.turn(o,say);return}
    if(o.kind==='volcano'){s.action('erupt',o.id);return}
    if(spec.projection?.portals?.includes(o.id)){s.action('activate',o.id);return}
    const on=!s.active.delete(o.id)
    if(on)s.active.add(o.id)
    const event=spec.when[o.id]
    if(event&&event!=='activate')s.action(event)
    else say(o.name+' · '+(on?interaction(o)+'成功':'机关已休眠'))
    j.burst={id:o.id,t:s.t,kind:'visit'}
  }
  function finish({o,op,job,carryOn,verb}){
    cancel()
    j.last={op,id:o.id,serial:++j.serial}
    if(op==='use'){
      if(s.game.fire('use',s,say,o.id,verb)){
        j.visited.add(o.id)
        j.burst={id:o.id,t:s.t,kind:'visit'}
      }
      return
    }
    if(op==='enter'){
      if(o.gameDoor&&!s.game?.canOpen(s,say))return
      j.door=o.id
      say('进入'+o.name)
      return
    }
    if(!job){interact(o);return}
    j.visited.add(o.id)
    s.active.add(o.id)
    if(!job.delivering){
      j.cargo=job.task.cargo
      say('带上'+j.cargo+'，送往'+find(job.m.to).name)
      j.burst={id:o.id,kind:'visit',t:s.t}
      if(carryOn)request('interact',job.m.to)
      return
    }
    j.cargo=null
    j.done.add(j.index)
    j.rewards.set(o.id,job.m.kind)
    j.burst={id:o.id,kind:job.m.kind,t:s.t}
    if(job.m.kind==='power')s.boost=true
    say(job.task.reward+(j.done.size===j.missions.length?' · 全部委托完成！':''))
    j.index=j.missions.findIndex((m,i)=>!j.done.has(i))
  }
  function tick(dt){
    const w=j.work
    if(!w||s.phase!=='idle'||s.crossing?.state==='waiting')return
    if(s.actor.airborne||s.actor.hit||s.actor.seated||s.actor.walking){j.progress=0;return}
    if(!near(w.o)){cancel();return}
    s.actor.yaw=Math.atan2(w.o.x-s.actor.x,w.o.z-s.actor.z)
    if(!j.progress)say(w.verb+'中 · '+w.o.name)
    s.actor.working=true
    j.progress+=dt/(w.op==='enter'?.35:w.op==='use'?.46:.84)
    if(j.progress>=1)finish(w)
  }
  function nearest(){
    const nearby=spec.props.filter(o=>(!spec.room?.custom||o.verbs?.length)&&near(o))
    const first=nextStep(j)?.target
    return nearby.find(o=>o.id===first)||nearby.sort((a,b)=>distanceToProp(s.actor,a)-distanceToProp(s.actor,b))[0]
  }
  return Object.assign(j,{tick,request,deliver,cancel,choose,nearest})
}

export function interaction(o){
  if(o.pad)return '踩下'
  if(o.sensor)return '按下花键'
  if(o.station)return o.station==='hub'?'启动核心':'调整棱镜'
  return ({garden:'照料花圃',grove:'摇动树冠',citadel:'升旗',mill:'启动风轮',forge:'启动齿轮',guardian:'唤醒守卫',
    shrine:'摇响风铃',beacon:'点亮信标',observatory:'校准星盘',crystal:'激活晶核',arch:'启动星门',
    spire:'启动水轮',volcano:'触发喷发'})[o.form||o.kind]||'探索'
}
