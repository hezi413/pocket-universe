import test from 'node:test'
import assert from 'node:assert/strict'
import R from '@dimforge/rapier3d-compat/rapier.es.js'
import {compile} from '../src/workshop/program.js'
import {chamber} from '../src/workshop/room.js'
import {simulate,distanceToProp} from '../src/workshop/simulation.js'
import {canEnter,nextStep} from '../src/workshop/adventure.js'
import {command,execute} from '../src/workshop/commands.js'
import {revise,setEdits} from '../src/workshop/edits.js'
import ember from '../examples/workshop/ember.json' with {type:'json'}
import studio from '../examples/workshop/studio.json' with {type:'json'}

await R.init()
const sample=()=>compile(ember.program,ember.seed)
function run(t,spec=sample()){
  const world=new R.World({x:0,y:-9.81,z:0})
  const sim=simulate(world,spec)
  t.after(()=>{sim.dispose();world.free()})
  const step=n=>{while(n-->0)sim.step()}
  const until=(ok,limit=1800)=>{
    for(let i=0;i<limit;i++){
      if(ok())return
      step(1)
    }
    assert.fail('Timed out '+sim.phase+' '+sim.log.join('/'))
  }
  return {spec,s:sim,j:sim.journey,step,until,world}
}
test('each delivery requires a stable arrival at both places and changes the simulation',t=>{
  const {spec,s,j,step,until}=run(t)
  assert.ok(spec.actorScale<.75)
  for(let i=0;i<3;i++){
    const idx=j.index,job=nextStep(j),o=id=>spec.props.find(o=>o.id===id)
    assert.equal(job.target,job.m.from)
    s.action('interact',job.target)
    assert.equal(j.cargo,null)
    until(()=>s.actor.working)
    assert.ok(!s.actor.airborne&&!s.actor.walking)
    assert.ok(distanceToProp(s.actor,o(job.target))<=.74)
    assert.equal(j.cargo,null)
    until(()=>j.cargo)
    assert.equal(j.cargo,job.task.cargo)
    assert.equal(j.choose((idx+1)%3),false)
    assert.equal(nextStep(j).target,job.m.to)
    step(20)
    assert.equal(j.done.size,i)
    s.action('interact',job.m.to)
    until(()=>j.done.has(idx))
    assert.ok(distanceToProp(s.actor,o(job.m.to))<=.74)
    assert.equal(j.cargo,null)
    assert.equal(j.rewards.get(job.m.to),job.m.kind)
    assert.ok(s.active.has(job.m.to))
    assert.equal(!!s.boost,i>=1)
    assert.ok(!s.auto)
  }
  assert.equal(nextStep(j),undefined)
  assert.equal(j.burst.kind,'signal')
  assert.ok(!s.log.some(m=>m.includes('救回')))
})
test('manual movement, jumps, stopping and bridge cuts interrupt a task without granting it',t=>{
  const {spec,s,j,step,until}=run(t)
  const target=nextStep(j).target
  s.action('interact',target);step(17)
  assert.ok(j.work)
  s.steer(1,0);step(10)
  assert.equal(j.work,null)
  assert.ok(s.actor.walking)
  const x=s.actor.x
  s.action('jump')
  step(16)
  assert.ok(s.actor.x>x&&s.actor.airborne&&s.actor.y>.2)
  s.steer(0,0);step(62)
  assert.ok(!s.actor.airborne)
  const link=spec.links[0]
  s.action('bridge',link.id)
  s.action('interact',target)
  step(460)
  assert.equal(j.cargo,null)
  s.action('bridge',link.id)
  s.action('interact',target)
  until(()=>j.progress>.16)
  s.action('stop');step(90)
  assert.equal(j.progress,0)
  assert.equal(j.cargo,null)
  s.action('interact',target)
  until(()=>j.cargo)
  s.action('stop')
  assert.equal(j.cargo,'清泉')
})
test('a real door and three walkable prism stations, with persistent per-building state',t=>{
  const {spec,s,j,until}=run(t)
  const o=spec.props.find(o=>o.form==='citadel')
  s.action('enter',o.id)
  assert.equal(j.door,null)
  until(()=>j.door)
  assert.ok(distanceToProp(s.actor,o)<=.74)
  const roomSpec=chamber(spec,o),room=roomSpec.room
  const play=run(t,roomSpec)
  const turn=(i)=>{
    play.s.action('interact','station'+i)
    play.until(()=>!play.j.work)
  }
  const outside=s.t
  turn(3)
  assert.equal(room.state.solved,false)
  for(let i=0;i<3;i++){
    for(let k=0;k<3&&room.state.turns[i]%4;k++)turn(i)
    assert.equal(room.lit,i+1)
  }
  turn(3)
  assert.equal(room.state.solved,true)
  assert.equal(s.t,outside)
  assert.deepEqual(chamber(spec,o,room.state).room.state,room.state)
  assert.equal(chamber(spec,spec.props.find(p=>p.form==='spire')).room.lit,0)
  assert.throws(()=>chamber(spec,spec.props.find(p=>!canEnter(p))))
})
test('autonomous exploration cannot collect a delivery, and lava and gates are not water sources',t=>{
  const {spec,j,step}=run(t,compile(studio.program,studio.seed))
  step(900)
  assert.equal(j.done.size,0)
  assert.equal(j.cargo,null)
  for(const m of j.missions)for(const id of [m.from,m.to]){
    assert.ok(!['volcano','arch'].includes(spec.props.find(o=>o.id===id).form))
  }
})
test('a greenhouse key flips a cross only under the robot, with a solvable reversible board',t=>{
  const spec=sample()
  const garden=spec.props.find(p=>p.form==='garden')
  const roomSpec=chamber(spec,garden)
  const {state}=roomSpec.room
  const {s,j,until}=run(t,roomSpec)
  const press=p=>{
    s.action('interact',p.id)
    until(()=>!j.work)
    assert.ok(distanceToProp(s.actor,p)<-.08)
  }
  const center=roomSpec.props[4],before=state.lights
  press(center)
  assert.equal(before^state.lights,0b010111010)
  press(center)
  assert.equal(before,state.lights)
  const stored=chamber(spec,garden,state)
  assert.deepEqual(stored.room.state,state)
  for(const p of roomSpec.props)if(state.pending&(1<<p.index))press(p)
  assert.equal(roomSpec.room.lit,9)
  assert.ok(state.solved)
  assert.equal(stored.room.state.solved,false)
})
test('player-defined two-stop deliveries can be intercepted and resumed without mutating the world template',t=>{
  const {spec,s,j,until,step}=run(t)
  const send=q=>{
    const action=command(q,spec.props)
    assert.equal(action.op,'deliver')
    execute({sim:s,spec,sync(){}},action)
    return action
  }
  const c=send('让机器人从水瓶取水，去浇白色键盘上的花')
  until(()=>!!j.cargo)
  assert.equal(j.work.o.id,c.target)
  s.steer(-1,0);step(4);s.steer(0,0)
  assert.equal(j.work,null)
  assert.equal(j.cargo,'清泉')
  const power=send('从计算器取电芯送到显示器')
  assert.match(s.message,/先把清泉/)
  send('把水从水瓶送到白色键盘')
  until(()=>j.done.size===1)
  assert.equal(j.rewards.get(c.target),'grow')
  send('从计算器取电芯送到显示器')
  until(()=>j.done.size===2)
  assert.equal(j.rewards.get(power.target),'power')
  assert.equal(j.missions.length,4)
  assert.equal(spec.missions.length,3)
  assert.equal(s.boost,true)
})
test('the live capsule follows the new scale without shifting the feet or changing mass',t=>{
  const {s,spec,step,world}=run(t)
  s.action('stop')
  step(40)
  let shape
  world.forEachCollider(c=>{if(c.shapeType()===R.ShapeType.Capsule)shape=c})
  const body=shape.parent()
  const before=s.actor.y
  for(const scale of [.48,.9,.66]){
    s.resize(scale)
    assert.equal(spec.actorScale,scale)
    assert.ok(Math.abs(shape.radius()-scale*.24)<1e-6)
    assert.ok(Math.abs(shape.halfHeight()+shape.radius()-scale*.5)<1e-6)
    assert.ok(Math.abs(body.translation().y-scale*.5-before)<.01)
    step(20)
    assert.ok(Math.abs(s.actor.y-before)<.01)
    assert.ok(Math.abs(body.mass()-1)<1e-5)
  }
  assert.throws(()=>s.resize(5))
  s.action('jump')
  step(13)
  assert.ok(s.actor.airborne)
  const y=s.actor.y
  s.resize(.53)
  assert.ok(Math.abs(body.translation().y-.53*.5-y)<.001)
})
test('walk bounds stop the robot at the greenhouse planters and rear ledge',t=>{
  const spec=sample(),room=chamber(spec,spec.props.find(p=>p.form==='garden'))
  const {s,step}=run(t,room)
  assert.match(s.message,/花键/)
  s.steer(1,0);step(185)
  assert.ok(s.actor.x>3.1&&s.actor.x<3.44)
  s.steer(0,-1);step(200)
  assert.ok(s.actor.z> -2.8&&s.actor.z< -2.3)
})
test('switches, weather and entry impulses affect the actual player without cancelling a delivery',t=>{
  const {spec,s,j,step,until,world}=run(t)
  let program={...ember.program,reactions:[]}
  const rule=q=>{
    const c=command(q,spec.props)
    assert.equal(c.target,'actor')
    program=revise(program,spec,c).program
    setEdits(program,spec)
  }
  rule('点击计算器时让机器人冲刺')
  rule('下雨时机器人进入低重力')
  rule('靠近键盘时把机器人弹起来')
  assert.equal(spec.playerRules.length,3)
  let body
  world.forEachCollider(c=>{if(c.shapeType()===R.ShapeType.Capsule)body=c.parent()})
  const id=spec.props.find(o=>o.sourceKind==='calculator').id
  s.action('activate',id);s.action('rain');step(2)
  assert.equal(s.dash,true)
  assert.equal(body.gravityScale(),.5)
  s.action('activate',id);s.action('rain');step(2)
  assert.equal(s.dash,false)
  assert.equal(body.gravityScale(),1)
  execute({sim:s,spec,sync(){}},command('从水瓶取水，去浇键盘上的花',spec.props))
  until(()=>s.launched)
  const first=s.launched
  step(28)
  assert.ok(s.actor.airborne&&s.actor.y>1)
  assert.equal(j.cargo,'清泉')
  until(()=>j.done.size===1)
  step(150)
  assert.equal(s.launched,first)
  assert.ok(!s.actor.airborne&&!s.actor.hit)
  s.action('go',id)
  until(()=>s.phase==='idle')
  s.action('go',spec.missions[0].to)
  until(()=>s.launched>first)
  rule('清除伙伴联动')
  assert.equal(spec.playerRules.length,0)
  assert.equal(spec.props.find(o=>o.id===id).switch,undefined)
})
