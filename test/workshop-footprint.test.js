import test from 'node:test'
import assert from 'node:assert/strict'
import R from '@dimforge/rapier3d-compat/rapier.es.js'
import {distanceToProp,gapBetween,gapToSegment} from '../src/workshop/footprint.js'
import {simulate} from '../src/workshop/simulation.js'

await R.init()
const near=(a,b,tolerance=1e-7)=>assert.ok(Math.abs(a-b)<tolerance,a+' differs from '+b)
const wall={kind:'landmark',form:'citadel',id:'city',name:'阶梯城',box:true,
  x:0,z:0,w:8,d:1,h:2.6,yaw:Math.PI/4,r:.22}
const local=(u,v)=>({x:(u+v)/Math.SQRT2,z:(v-u)/Math.SQRT2})
const road=(a,b)=>({a:local(...a),b:local(...b)})

test('rotated districts use exact box, disc and finite centreline clearances',()=>{
  near(distanceToProp(local(3,.2),wall),-.3)
  near(gapBetween(wall,{...wall,...local(8.3,1.4)}),.5)
  near(gapBetween(wall,{...wall,...local(3,.91)}),-.09)
  near(gapBetween(wall,{...wall,yaw:wall.yaw+Math.PI/2,...local(3.6,2)}),-.9)
  const disc={...local(4.3,.9),round:true,r:.4}
  near(gapBetween(disc,wall),.1)
  near(gapBetween(wall,disc),.1)
  near(gapBetween(disc,{...local(4.3,.2),r:.6}),-.3)
  near(gapToSegment(wall,road([4.3,.9],[5,1])),.5)
  near(gapToSegment(wall,road([-6,.9],[6,.9])),.4)
  near(gapToSegment(wall,road([0,.4],[0,.4])),-.1)
  assert.ok(gapToSegment(wall,road([-2,3],[-2,-3]))<0)
  near(gapToSegment(disc,road([-3,.9],[3,.9])),.9)
})

const plateau={id:'plain',x:0,z:0,rx:11,rz:8,outline:[[-11,-8],[11,-8],[11,8],[-11,8]]}
function play(t,spawn,props,projection={}){
  const world=new R.World({x:0,y:-9.81,z:0})
  const sim=simulate(world,{spawn,props,projection,lands:[plateau],links:[],water:-1.35})
  t.after(()=>{sim.dispose();world.free()})
  function walk(target){
    sim.action('go',target)
    for(let i=0;i<800&&sim.phase==='walk';i++){
      sim.step()
      for(const o of props)assert.ok(distanceToProp(sim.actor,o)>.235)
    }
    assert.match(sim.message,/抵达/)
  }
  return {world,sim,walk}
}

test('walking to or around a long district matches the full rotated collision body',t=>{
  const {world,sim,walk}=play(t,local(-2,-3),[wall])
  let collider
  world.forEachCollider(c=>{if(c.shapeType()===R.ShapeType.Cuboid)collider=c})
  assert.ok(collider.containsPoint({...local(-3.9,.47),y:2.58}))
  assert.ok(!collider.containsPoint({...local(-3.9,.47),y:2.62}))
  assert.ok(!collider.containsPoint({...local(-3.9,.55),y:1}))
  walk('city')
  near(sim.actor.x,local(-2,-.92).x,.1)
  near(sim.actor.z,local(-2,-.92).z,.1)
  walk(local(-2,3))
  assert.ok(sim.log.some(l=>l.includes('绕开障碍')))
})

test('a gateway can discharge the walker along an unblocked part of a long wall',t=>{
  const west={...wall,x:-6,form:'arch',id:'west',w:3,yaw:0}
  const east={...wall,x:5,form:'arch',id:'east',yaw:Math.PI/2,d:2}
  const front={...wall,id:'block1',x:6.75,w:1,d:3,yaw:0}
  const back={...front,id:'block2',x:3.25}
  const {sim}=play(t,{x:-6,z:4},[west,east,front,back],{portals:['west','east']})
  sim.action('activate',west.id)
  assert.ok(sim.portal)
  for(let n=0;n<500&&sim.portal;n++)sim.step()
  assert.match(sim.message,/穿过/)
  near(distanceToProp(sim.actor,east),.46,.05)
  assert.ok(Math.abs(sim.actor.z)>1.5)
  for(const o of [front,back])assert.ok(distanceToProp(sim.actor,o)>.3)
})

test('the vent and collider of a tall volcano follow its height independently of radius',t=>{
  const cone={id:'cone',name:'赤焰山',kind:'volcano',x:0,z:0,r:.8,h:5,round:true}
  const {sim,world}=play(t,{x:-7,z:2},[cone])
  let collider
  world.forEachCollider(c=>{if(c.shapeType()===R.ShapeType.Cylinder)collider=c})
  assert.ok(collider.containsPoint({x:.7,y:4.9,z:0}))
  assert.ok(!collider.containsPoint({x:.7,y:5.1,z:0}))
  sim.action('erupt','cone')
  sim.step()
  assert.equal(sim.rocks.length,9)
  assert.ok(sim.rocks.every(r=>r.y-r.r>cone.h))
})
