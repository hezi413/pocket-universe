import test from 'node:test'
import assert from 'node:assert/strict'
import R from '@dimforge/rapier3d-compat/rapier.es.js'
import {simulate} from '../src/workshop/simulation.js'
import {command,execute} from '../src/workshop/commands.js'

await R.init()

function island(id,x,z){
  const r=2.7
  return {type:'land',id,name:id,x,z,rx:r,rz:r,outline:[
    [x-r,z-r],[x+r,z-r],[x+r,z+r],[x-r,z+r]
  ]}
}
const book=island('书页崖',-5,0),tower=island('星泉岛',5,0)
const pencil={type:'link',id:'bridge0',name:'云栈笔桥',pencil:true,open:false,
  width:1.18,a:{x:-3,z:0},b:{x:3,z:0}}
const scenery={id:'prop0',name:'潮汐塔',sourceName:'红色水杯',type:'prop',kind:'landmark',form:'spire',x:5,z:0,r:1.15}
const scene={
  lands:[book,tower],props:[scenery],links:[pencil],water:-1.35,spawn:{x:-6.5,z:1.2},
  projection:{bridgeId:pencil.id,startId:book.id,goalId:tower.id}
}
function play(t,spec=scene){
  const world=new R.World({x:0,y:-9.81,z:0})
  const s=simulate(world,spec)
  t.after(()=>{s.dispose();world.free()})
  const items=[...spec.lands,...spec.links,...spec.props]
  const ask=text=>execute({spec,sim:s,sync(){}},command(text,items))
  const step=n=>{for(let i=0;i<n;i++)s.step()}
  const until=(ok,frames=1200)=>{
    for(let i=0;i<frames;i++){
      if(ok())return
      s.step()
    }
    assert.fail('Timeout '+s.phase+' '+s.log.join(','))
  }
  return {s,ask,step,until,world}
}

test('no bridge means no deck and no walk across water, even after waiting',t=>{
  const {s,world,step,until,ask}=play(t)
  assert.ok(s.removed.has(pencil.id))
  const deck=[]
  world.forEachCollider(c=>{if(c.shapeType()===R.ShapeType.Cuboid)deck.push(c.parent())})
  assert.equal(deck[0].isEnabled(),false)
  until(()=>s.crossing.state==='waiting')
  assert.match(s.message,/搭桥/)
  assert.ok(s.actor.x>-3.45&&s.actor.x<-2.6&&Math.abs(s.actor.z)<.36)
  step(1200)
  assert.equal(s.crossing.reached,false)
  assert.equal(s.actor.airborne,false)
  assert.equal(s.log.some(msg=>msg.includes('救回')),false)
  ask('用铅笔搭桥')
  assert.equal(deck[0].isEnabled(),true)
  assert.equal(s.crossing.state,'crossing')
  assert.equal(ask('搭桥'),'桥已搭好')
  let across=0,stable=0
  until(()=>{
    const {x,z,airborne}=s.actor
    if(Math.abs(x)<2.2&&Math.abs(z)<.6&&!airborne)across++
    stable=!airborne&&!s.actor.walking&&x>2.35?stable+1:0
    return s.crossing.reached
  })
  assert.ok(across>90)
  assert.ok(stable>=12)
  assert.match(s.message,/过岸成功/)
  assert.ok(s.actor.x<4&&s.actor.x>2.5)
  assert.ok(s.log.includes('笔桥已搭好'))
  ask('移走笔桥')
  assert.ok(s.removed.has(pencil.id))
  step(90)
  assert.ok(s.actor.x>2.5)
})

test('restore from the current position, including reverse endpoints and an occupied mouth',t=>{
  const blocked={...scenery,id:'statue',x:-3,r:.42,z:.53}
  const {s,ask,step,until}=play(t,{...scene,props:[blocked,scenery],links:[{...pencil,a:pencil.b,b:pencil.a}]})
  ask('去对岸')
  step(22)
  ask('搭桥')
  step(9)
  ask('撤桥')
  until(()=>s.crossing.state==='waiting')
  assert.ok(s.actor.x<-2.5)
  ask('用笔搭起一座桥')
  until(()=>s.crossing.reached)
  assert.ok(s.actor.x>2.5)
  assert.ok(!s.log.some(m=>m.includes('救回')))
})

test('withdraw support beneath the robot, then let the player rebuild after rescue',t=>{
  const {s,ask,step,until}=play(t)
  ask('去水杯')
  ask('搭桥')
  until(()=>Math.abs(s.actor.x)<.25)
  ask('移走笔桥')
  assert.equal(s.crossing.state,'fallen')
  step(15)
  assert.ok(s.actor.airborne&&s.actor.y<-.2)
  until(()=>s.log.some(m=>m.includes('救回')))
  assert.ok(s.actor.x<-2.5)
  assert.equal(s.crossing.reached,false)
  ask('复桥')
  until(()=>s.crossing.reached)
  assert.match(s.message,/潮汐塔/)
  assert.ok(Math.hypot(s.actor.x-scenery.x,s.actor.z-scenery.z)<scenery.r+.67)
})

test('automatic crossing is opt-in; named landmarks can be awakened using source names',t=>{
  const {s,step,ask}=play(t,{...scene,projection:{},links:[{...pencil,open:true,pencil:false}]})
  assert.equal(s.crossing,null)
  assert.equal(s.removed.size,0)
  ask('唤醒水杯')
  assert.ok(s.active.has(scenery.id))
  assert.match(s.message,/唤醒了潮汐塔/)
  assert.equal(ask('点亮潮汐塔'),'已点亮')
  ask('熄灭红色水杯')
  assert.equal(s.active.size,0)
  step(630)
  assert.ok(s.log.some(msg=>msg.includes('抵达')))
})

const gates={
  ...scene,projection:{portals:['west','east']},links:[],
  props:[
    {...scenery,name:'西门',id:'west',x:-4,form:'arch',r:.7},
    {...scenery,name:'东门',id:'east',x:5,form:'arch',r:.9}
  ]
}
test('paired gates require reaching an entrance and finding a clear landing before transit',t=>{
  const {s,step,until}=play(t,gates)
  assert.equal(s.crossing,null)
  s.action('activate','east')
  assert.equal(s.portal,null)
  assert.match(s.message,/走不到/)
  s.action('activate','west')
  assert.equal(s.portal.to,'east')
  assert.deepEqual([...s.active],['west','east'])
  step(12)
  assert.ok(s.actor.x<-5)
  let last
  until(()=>{
    if(!s.portal)return true
    last={...s.actor}
  })
  assert.ok(Math.hypot(last.x+4,last.z)<1.4)
  assert.ok(s.actor.x>2.5)
  assert.ok(Math.hypot(s.actor.x-5,s.actor.z)>1.2)
  assert.match(s.message,/穿过西门.*东门/)
  step(90)
  assert.equal(s.active.size,0)
  assert.equal(s.actor.airborne,false)
  s.action('activate','east')
  until(()=>s.actor.x<0)
  assert.match(s.message,/穿过东门.*西门/)
  step(330)
  assert.ok(s.log.some(m=>m.includes('抵达')))
})

test('blocked portal exits and cancelled walks never transfer the actor',t=>{
  const plug={...scenery,id:'plug',r:2.45}
  const blocked=play(t,{...gates,props:[...gates.props,plug]})
  blocked.s.action('activate','west')
  assert.equal(blocked.s.portal,null)
  assert.match(blocked.s.message,/没有安全/)
  blocked.step(720)
  assert.ok(blocked.s.actor.x<0)
  const {s,step}=play(t,gates)
  s.action('activate','west')
  s.action('stop')
  step(300)
  assert.equal(s.portal,null)
  assert.equal(s.active.size,0)
  assert.ok(s.actor.x<0)
})
