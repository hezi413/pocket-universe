// A plan runs on physics ticks, not wall-clock sleeps. The browser and the
// server's preflight share these arrival, interruption and completion checks.
import {distanceToProp} from './footprint.js'
import {editOps} from './edits.js'
import {execute} from './commands.js'

const names={go:'前往',use:'操作',tap:'轻触',interact:'互动',enter:'进入',exit:'返回地面',jump:'跳跃',ride:'乘车',deliver:'运送',
  rain:'调整降雨',flood:'调整潮位',auto:'自主',stop:'停下',activate:'开关',bridge:'桥梁',erupt:'喷发',wait:'等待',bind:'联动'}
const walk=['go','interact','use','enter','deliver','ride']
const toggles=['auto','rain','flood']
function onSite(actor,o){
  if(actor.airborne||actor.hit||actor.seated||actor.walking)return false
  if(o.outline)return o.outline.every(([x,z],i,pts)=>{
    const [a,b]=pts[(i+1)%pts.length]
    return (a-x)*(actor.z-z)-(b-z)*(actor.x-x)>=0
  })
  return distanceToProp(actor,o)<=(o.sensor?-.08:.74)
}
export function stepName(c,spec){
  if(c.op==='wait')return '等 '+c.seconds+' 秒'
  const name=spec?.props.find(p=>p.id===c.target)?.name||spec?.lands.find(p=>p.id===c.target)?.name||''
  return c.verb||((names[c.op]||'修改')+name)
}
export function pilot(steps,{get,edit,bind,exit,challenge=false,openBridge=false,onProgress}){
  let index=0,pending,done=false,error='',summary='',retries=0
  const trace=[]
  function stop(reason){
    done=true
    error=reason
    if(pending&&walk.includes(pending.step.op))get().sim.action('stop')
  }
  function finish(info=''){
    trace.push({step:pending.step,seconds:Math.round(pending.time*10)/10,info})
    index+=pending.count
    pending=null
    retries=0
    if(index===steps.length){
      done=true
      if(challenge&&!get().sim.game?.won)error='执行到最后一步仍未完成 · '+(get().sim.game?.hint||'请检查机关条件')
    }
  }
  function begin(){
    const {sim:s,spec}=get()
    const c=steps[index],op=c.op
    const target=c.target==='opposite'?spec.projection?.goalId:c.target
    const o=[...spec.props,...spec.lands,...spec.links].find(p=>p.id===target)
    const p=pending={step:c,o,sim:s,count:1,time:0,serial:s.journey.serial,used:s.game?.uses,jumps:s.jumps,rides:s.rides,
      expected:c.enabled??!s[op],start:s.t}
    onProgress?.(index,c)
    if(editOps.includes(op)){
      while(editOps.includes(steps[index+p.count]?.op))p.count++
      if(!edit||spec.room)throw Error('请在地面上编辑景物')
      const batch=steps.slice(index,index+p.count)
      summary=edit(batch)
      finish(summary)
      return
    }
    if(op==='exit'){
      if(!spec.room||!exit)throw Error('已经在地面')
      exit()
      if(get().spec.room)throw Error('未能离开房间')
      finish()
      return
    }
    if(op==='wait')return
    if(op==='tap'){
      if(!o?.tappable||!s.action('tap',o.id))throw Error('轻触事件未触发')
      finish(s.message)
      return
    }
    if(op==='bind'){
      if(!bind)throw Error('无法设置联动')
      bind(c);finish();return
    }
    if(['go','interact','enter','use'].includes(op)&&!o)throw Error('当前位置没有这个目标')
    if(op==='enter'&&spec.room)throw Error('请先返回地面')
    if(op==='use'&&(!o.verbs?.length||c.verb&&!o.verbs.includes(c.verb)))throw Error('这里没有这个机关动作')
    if(op==='bridge'){
      const bridge=o?.type==='link'?o:spec.links.find(l=>l.pencil)||spec.links[0]
      if(!bridge)throw Error('这里没有木桥')
      const expected=c.enabled??s.removed.has(bridge.id)
      if(expected===s.removed.has(bridge.id))s.action('bridge',bridge.id)
      if(expected===s.removed.has(bridge.id))throw Error('桥面状态没有改变')
      finish();return
    }
    if(op==='activate'){
      if(!o)throw Error('请指定机关')
      const enabled=c.enabled??!s.active.has(o.id)
      if(enabled!==s.active.has(o.id)){
        s.action('activate',o.id,enabled)
        const when=spec.when[o.id]
        if(when&&when!=='activate')s.action(when)
      }
      if(!spec.projection?.portals?.includes(o.id)&&s.active.has(o.id)!==enabled)throw Error('机关状态没有改变')
      finish();return
    }
    if(op==='erupt'){
      const vent=o||spec.props.find(p=>p.kind==='volcano')
      if(!vent||vent.kind!=='volcano')throw Error('请指定火山')
      s.action(op,vent.id)
      if(s.eruptions[vent.id]!==s.t)throw Error('火山还在冷却')
      finish();return
    }
    if(toggles.includes(op)||op==='stop'){
      if(op==='stop'||p.expected!==s[op])s.action(op)
      if(op!=='stop'&&s[op]!==p.expected)throw Error('开关状态没有改变')
      return
    }
    const error=execute(get(),c)
    if(error)throw Error(error)
  }
  function observe(dt){
    const {sim:s,spec}=get(),p=pending,{step:c,o}=p,{op}=c
    p.time+=dt
    if(s.game?.error)throw Error(s.game.error)
    if(op==='enter'&&p.sim!==s){
      if(spec.room?.building!==o.id)throw Error('进入了其他房间')
      finish()
      return
    }
    if(s!==p.sim)throw Error('已切换场景')
    if(op==='wait'){if(p.time+1e-6>=c.seconds)finish();return}
    if(toggles.includes(op)||op==='stop'){finish();return}
    if(p.time>(op==='deliver'?92:48))throw Error('行动超时 · '+s.message)
    if(op==='jump'){
      if(s.jumps===p.jumps){
        if(p.time>3)throw Error('无法起跳')
        if(!s.actor.airborne)s.action('jump')
      }else if(!s.actor.airborne&&p.time>.15)finish()
      return
    }
    if(op==='ride'&&s.rides>p.rides&&s.phase==='idle'){finish();return}
    if(op==='enter'&&s.journey.door===o.id)return
    if(op==='enter'&&s.journey.serial>p.serial)throw Error('入口未开启 · '+s.message)
    if(op==='use'&&s.game?.uses>p.used&&s.game.last.id===o.id&&(!c.verb||s.game.last.verb===c.verb)){
      finish(s.message);return
    }
    if(op==='interact'&&s.journey.serial>p.serial&&s.journey.last.id===o.id){finish(s.message);return}
    if(op==='deliver'&&s.journey.serial>p.serial&&s.journey.last.id===c.target&&!s.journey.cargo){finish(s.message);return}
    if(s.phase!=='idle'||s.actor.airborne||s.actor.hit)return
    if(op==='go'&&onSite(s.actor,o)){finish();return}
    const pencil=spec.projection?.bridgeId
    if(openBridge&&s.crossing?.state==='waiting'&&s.removed.has(pencil)){
      s.action('bridge',pencil)
      return
    }
    if(s.journey.work&&s.crossing?.state!=='waiting'||p.time<.35)return
    if(retries++<1&&['go','enter','use','interact'].includes(op)&&s.crossing?.state!=='waiting'){
      pending=null
      return
    }
    throw Error(s.message||'行动中断')
  }
  function tick(dt=1/60){
    if(done)return
    try{
      if(pending)observe(dt)
      else begin()
    }catch(e){stop('第 '+(index+1)+' 步 · '+e.message)}
  }
  return {tick,stop,trace,steps,get index(){return index},get done(){return done},get error(){return error},get summary(){return summary}}
}
