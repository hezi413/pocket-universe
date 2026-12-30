import test from 'node:test'
import assert from 'node:assert/strict'
import R from '@dimforge/rapier3d-compat/rapier.es.js'
import {simulate, distanceToProp} from '../src/workshop/simulation.js'

await R.init()

const desk={
  desk:{},water:-1.35,links:[],rail:null,
  lands:[{id:'land0',name:'书桌',x:0,z:0,rx:11.5,rz:7.5,
    outline:[[-11.5,-7.5],[11.5,-7.5],[11.5,7.5],[-11.5,7.5]]}]
}
const keyboard={id:'keys',type:'prop',kind:'desk',object:'keyboard',name:'键盘',
  x:0,z:0,w:8,d:1,h:.16,r:.5,yaw:Math.PI/4}
const cup={id:'cup',type:'prop',kind:'desk',object:'cup',name:'杯子',
  x:5,z:2,w:1,d:1,h:1.6,r:.5,yaw:0,round:true}

function local(u,v){
  return {x:(u+v)/Math.SQRT2,z:(v-u)/Math.SQRT2}
}
function setup(t,spawn,props=[keyboard,cup]){
  const world=new R.World({x:0,y:-9.81,z:0})
  const s=simulate(world,{...desk,spawn,props})
  t.after(()=>{s.dispose();world.free()})
  return {s,world}
}
function travel(s,target,props=[keyboard,cup]){
  s.action('go',target)
  for(let i=0;i<1200 && s.phase==='walk';i++){
    s.step()
    for(const o of props) assert.ok(distanceToProp(s.actor,o)>=.235,'actor crossed '+o.name)
  }
  assert.match(s.message,/^抵达/)
}

test('signed clearances and Rapier colliders match a rotated thin keyboard and upright cup',t=>{
  const {world}=setup(t,{x:0,z:4})
  const shapes={}
  world.forEachCollider(c=>{shapes[c.shapeType()]=c})
  const box=shapes[R.ShapeType.Cuboid], cylinder=shapes[R.ShapeType.Cylinder]
  assert.equal(distanceToProp(keyboard,keyboard),-.5)
  assert.ok(Math.abs(distanceToProp(local(4.3,.9),keyboard)-.5)<1e-6)
  assert.ok(box.containsPoint({...local(3.95,0),y:.15}))
  assert.ok(!box.containsPoint({...local(3.95,0),y:.17}))
  assert.ok(!box.containsPoint({...local(0,.6),y:.1}))
  assert.equal(distanceToProp({x:5,z:2.5},cup),0)
  assert.ok(cylinder.containsPoint({x:5.49,z:2,y:1.59}))
  assert.ok(!cylinder.containsPoint({x:5.4,z:2.4,y:1}))
})

test('both a named object and a click near its end approach the nearest face',t=>{
  for(const [from,target,expected] of [
    [local(6,0),'keys',local(4.42,0)],
    [local(-6,0),local(3.8,0),local(-4.42,0)],
    [local(1.5,4),'keys',local(1.5,.92)]
  ]){
    const {s}=setup(t,from)
    travel(s,target)
    assert.equal(s.message,'抵达键盘')
    assert.ok(Math.hypot(s.actor.x-expected.x,s.actor.z-expected.z)<.1)
  }
})

test('free clicks detour around the long axis and a blocked edge has alternate stopping points',t=>{
  const {s}=setup(t,local(0,-4))
  const dest=local(0,4)
  travel(s,dest)
  assert.ok(s.log.some(text=>text.includes('绕开障碍')))
  assert.ok(Math.hypot(s.actor.x-dest.x,s.actor.z-dest.z)<.1)
  const blocker={...cup,...local(0,1.4)}
  const other=setup(t,dest,[keyboard,blocker]).s
  travel(other,'keys',[keyboard,blocker])
  assert.ok(distanceToProp(other.actor,keyboard)<.66)
  travel(other,'cup',[keyboard,blocker])
  assert.ok(distanceToProp(other.actor,blocker)<.66)
})

test('activation uses the closest edge, ignores scenery and keeps all lights on until toggled',t=>{
  const tree={kind:'tree',name:'树',id:'tree',...local(-5,2),r:.35}
  const {s}=setup(t,local(-5,0),[tree,keyboard,{...cup,...local(-7,0)}])
  s.action('stop')
  s.action('activate')
  assert.deepEqual([...s.active],['keys'])
  s.action('activate','tree')
  assert.equal(s.active.size,1)
  s.action('activate','cup')
  assert.match(s.log[0],/全部点亮/)
  for(let i=0;i<300;i++) s.step()
  assert.equal(s.active.size,2)
  s.action('activate','keys')
  assert.match(s.log[0],/熄灭/)
  assert.deepEqual([...s.active],['cup'])
})

test('autonomy visits tabletop objects and continues exploring open ground',t=>{
  const {s}=setup(t,local(0,-4))
  for(let i=0;i<60*36;i++) s.step()
  for(const label of ['键盘','杯子','桌面空地']) assert.ok(s.log.includes('抵达'+label),s.log.join(' '))
  assert.equal(s.active.size,0)
  assert.ok(!s.log.some(line=>line.includes('被挡住') || line.includes('救回')))
})
