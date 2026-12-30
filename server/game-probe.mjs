// Execute the author's proposed solution with the production navigator, Rapier
// bodies and interaction triggers. No Three.js, canvas, network or model here.
import R from '@dimforge/rapier3d-compat/rapier.es.js'
import {simulate} from '../src/workshop/simulation.js'
import {chamber} from '../src/workshop/room.js'
import {pilot} from '../src/workshop/pilot.js'
let init

export async function probeGame(spec,{signal,check,shortcut}={}){
  await (init??=R.init())
  const {game}=spec
  function start(layout){
    const world=new R.World({x:0,y:-9.81,z:0})
    try{
      const sim=simulate(world,layout)
      return {spec:layout,sim,sync(){},dispose(){sim.dispose();world.free()}}
    }catch(e){world.free();throw e}
  }
  const outdoor=start(spec)
  let current=outdoor
  const g=outdoor.sim.game
  const events=[]
  if(check)g.observe=row=>{if(['jump','use','tap','near','step'].includes(row.kind))events.push(row)}
  const exit=()=>{
    current.dispose()
    current=outdoor
    outdoor.sim.install(g,'exit')
  }
  const plan=pilot(shortcut??game.steps,{get:()=>current,exit,challenge:game.challenge,openBridge:true})
  try{
    if(g.error)throw Error(g.error)
    if(g.won)throw Error('挑战在玩家行动前就结束了')
    const initial=g.changed
    let entered=false,usedRoom=false
    for(let i=0;i<10800&&!plan.done;i++){
      if(i%120===0)signal?.throwIfAborted()
      current.sim.step()
      const j=current.sim.journey
      if(g.error)throw Error(g.error)
      if(j.door){
        if(current!==outdoor||j.door!==game.room?.host)throw Error('进入了错误的房间')
        const o=spec.props.find(p=>p.id===j.door)
        j.door=null
        current=start(chamber(spec,o,null,g))
        entered=true
      }
      if(entered&&current!==outdoor&&game.targets.get(g.last?.id)?.room)usedRoom=true
      plan.tick()
      // A bypass is real as soon as the player wins. It need not satisfy the
      // suggested solution's own checks (including going inside or back out).
      if(shortcut&&g.won)break
    }
    if(shortcut)return {won:g.won}
    if(!plan.done)throw Error('验证路线超过三分钟')
    if(plan.error)throw Error(plan.error+'，最终 vars='+JSON.stringify(g.vars))
    if(game.challenge){
      if(game.room&&!usedRoom)throw Error('Solution 必须进入生成的室内并操作机关')
      if(!g.uses&&!game.sensors.size)throw Error('通关过程没有真实互动')
      if(!g.log.some(row=>Object.keys(game.vars).some(k=>row.vars[k]!==game.vars[k])))throw Error('通关时没有任何变量变化')
    }
    if(g.changed<=initial)throw Error('测试步骤未触发游戏效果，请检查 solution 和分支条件')
    check?.(g,events)
    return {seconds:Math.round(g.clock*10)/10,actions:g.uses,entered,won:g.won,steps:plan.trace.length,vars:g.vars}
  }finally{
    if(current!==outdoor)current.dispose()
    outdoor.dispose()
  }
}
