import test from 'node:test'
import assert from 'node:assert/strict'
import R from '@dimforge/rapier3d-compat/rapier.es.js'
import {simulate} from '../src/workshop/simulation.js'

await R.init()

const rectangle=(id,x,z,rx=3,rz=3)=>({
  id,name:id,x,z,rx,rz,
  outline:[[x-rx,z-rz],[x+rx,z-rz],[x+rx,z+rz],[x-rx,z+rz]]
})
const islands={
  lands:[rectangle('松林',-5,0),rectangle('海湾',5,0)],
  links:[{id:'walkway',a:{x:-4,z:2},b:{x:4,z:2},width:1.2}],
  rail:{a:{x:-5,z:0},b:{x:5,z:0},speed:4},
  props:[],spawn:{x:-7,z:2},rain:false,water:-1.35
}
const pond={
  ...islands,
  lands:[rectangle('草甸',0,0,5,3)],
  links:[],rail:null,spawn:{x:-4,z:0},
  props:[{kind:'volcano',id:'crater',name:'火山',x:0,z:0,r:1}]
}
function setup(t,spec){
  const world=new R.World({x:0,y:-9.81,z:0})
  const s=simulate(world,spec)
  t.after(()=>{
    s.dispose()
    assert.equal(world.bodies.len(),0)
    assert.equal(world.colliders.len(),0)
    world.free()
  })
  return s
}
function advance(s,seconds,check=()=>{}){
  for(let i=0; i<Math.round(seconds*60); i++) {s.step();check()}
}
function until(s,predicate,seconds=20){
  for(let i=0;i<seconds*60;i++){
    if(predicate()) return
    s.step()
  }
  assert.fail('Timed out in '+s.phase+' at '+s.t+': '+s.log.join(', '))
}

test('routes clear the solid volcanic cone by a capsule radius',t=>{
  const s=setup(t,pond)
  s.action('go',{x:4,z:0})
  assert.ok(s.path.length>1)
  let nearest=Infinity
  advance(s,6,()=>{nearest=Math.min(nearest,Math.hypot(s.actor.x,s.actor.z))})
  assert.ok(nearest>=1.23)
  assert.ok(s.actor.x>3.9)
  assert.equal(s.phase,'idle')
  s.action('go','crater')
  advance(s,3)
  assert.ok(Math.hypot(s.actor.x,s.actor.z)<1.68)
})

test('bridge disappears before departure, underfoot, or after crossing',t=>{
  for(const when of [0,3.3,7]){
    const s=setup(t,islands)
    s.action('go',{x:6,z:2})
    advance(s,when)
    s.action('bridge','walkway')
    assert.ok(s.removed.has('walkway'))
    advance(s,.3)
    if(when===3.3) assert.ok(s.actor.y<-.2)
    advance(s,1)
    assert.equal(s.log.some(line=>line.includes('救回')),when===3.3)
    if(when===7) assert.ok(s.actor.x>5)
    else {
      assert.ok(s.actor.x< -6)
      s.action('go',{x:6,z:2})
      assert.equal(s.path.length,0)
      s.action('bridge','walkway')
      s.action('go',{x:6,z:2})
      advance(s,7)
      assert.ok(s.actor.x>5)
    }
  }
})

test('board, ride on local seat, disembark and return on an independent track',t=>{
  const s=setup(t,islands)
  s.action('bridge')
  for(const sign of [1,-1]){
    s.action('ride')
    until(s,()=>s.phase==='boarding')
    advance(s,.5,()=>assert.equal(s.vehicle.speed,0))
    until(s,()=>s.actor.seated)
    until(s,()=>s.vehicle.speed*sign>.1)
    advance(s,2,()=>{
      assert.ok(s.actor.seated)
      assert.ok(Math.abs(s.actor.x-s.vehicle.x+.86)<.001)
      assert.ok(Math.abs(s.actor.y-.68)<.001)
    })
    until(s,()=>s.phase==='idle')
    assert.equal(s.actor.hit,false)
    assert.ok(s.actor.x*sign>3)
    assert.ok(Math.abs(s.actor.z-1.2)<.01)
    assert.ok(Math.abs(s.actor.y)<.02)
    assert.ok(s.log.some(line=>line.includes('已下车')))
  }
})

test('a rotated train preserves seat offset and defers walking orders until exit',t=>{
  const rotate=p=>({x:-p.z,z:p.x})
  const s=setup(t,{
    ...islands,lands:[rectangle('甲',0,-5),rectangle('乙',0,5)],
    links:[],rail:{a:rotate(islands.rail.a),b:rotate(islands.rail.b),speed:4},
    spawn:rotate(islands.spawn)
  })
  s.action('ride')
  until(s,()=>s.actor.seated)
  assert.ok(Math.abs(s.actor.z-s.vehicle.z+.86)<.001)
  s.action('go',{x:-2,z:6})
  until(s,()=>s.phase==='walk')
  assert.ok(s.actor.z>3)
  until(s,()=>s.phase==='idle')
  assert.ok(s.actor.z>5.9)
})

test('an exposed actor is hit by a moving rigid body, a nearby actor is not',t=>{
  for(const z of [0,1.2]){
    const s=setup(t,{...islands,spawn:{x:-2.65,z}})
    s.action('stop')
    let peak=0,furthest=s.actor.x
    advance(s,4.5,()=>{
      peak=Math.max(peak,s.actor.y)
      furthest=Math.max(furthest,s.actor.x)
    })
    assert.equal(s.log.some(line=>line.includes('撞飞')),z===0)
    assert.equal(peak>.5,z===0)
    assert.equal(furthest>-2,z===0)
  }
})

test('eruption launches real projectiles with bounded lifetimes; rain and tide can be reversed',t=>{
  const s=setup(t,pond)
  s.action('stop')
  s.action('rain')
  assert.equal(s.rain,true)
  s.action('erupt','crater')
  assert.equal(s.eruptions.crater,0)
  s.action('flood')
  advance(s,.5)
  assert.ok(s.rocks.length>0)
  assert.ok(s.rocks.every(r=>r.y>0&&Math.hypot(r.x,r.z)>.45))
  advance(s,5)
  assert.equal(s.rocks.length,0)
  assert.ok(s.water>0)
  s.action('flood')
  s.action('rain')
  advance(s,4)
  assert.equal(s.water,pond.water)
  assert.equal(s.rain,false)
})

test('a named destination on a disconnected island can be reached via transit',t=>{
  const s=setup(t,{...islands,links:[],
    props:[{id:'tower',name:'灯塔',x:6,z:1.8,r:.52}]})
  s.action('go','tower')
  until(s,()=>s.actor.seated)
  until(s,()=>s.message==='抵达灯塔')
  assert.ok(Math.hypot(s.actor.x-6,s.actor.z-1.8)<1.2)
  assert.equal(s.actor.seated,false)
})

test('rising tide interrupts exploration and keeps the passenger aboard until ebb',t=>{
  const s=setup(t,islands)
  s.action('flood')
  until(s,()=>s.actor.seated)
  advance(s,8)
  assert.ok(s.actor.seated)
  assert.equal(s.vehicle.speed,0)
  assert.ok(s.actor.y>s.water)
  s.action('flood')
  until(s,()=>s.phase==='idle')
  assert.equal(s.actor.seated,false)
  assert.ok(s.actor.x>3)
})

test('a walker crossing between two stations yields and then continues',t=>{
  const s=setup(t,{
    ...islands,lands:[rectangle('公园',0,0,7,4)],links:[],
    spawn:{x:0,z:2}
  })
  s.action('stop')
  advance(s,3.1)
  s.action('go',{x:0,z:-2})
  advance(s,4)
  assert.ok(s.log.some(text=>text.includes('等它驶离')))
  assert.ok(!s.log.some(text=>text.includes('撞飞')))
  assert.ok(s.actor.z< -1.9)
})

test('an island with a blocked centre is approached from a free patch on its own shore',t=>{
  const dest=rectangle('小岛',4,0,2,2)
  const s=setup(t,{
    ...islands,rail:null,lands:[rectangle('港口',-4,0),dest],
    links:[{id:'path',a:{x:-4,z:0},b:{x:4,z:0},width:1.3}],
    spawn:{x:-4,z:0},props:[{id:'hut',kind:'house',x:4,z:0,r:1.15}]
  })
  s.action('go',dest.id)
  until(s,()=>s.message==='抵达小岛')
  assert.ok(Math.abs(s.actor.z)<2 && Math.abs(s.actor.x-4)<2)
  assert.ok(Math.hypot(s.actor.x-4,s.actor.z)>1.15+.24)
})

test('if the only bridge runs along the railway, wait for transit instead of turning on the tracks',t=>{
  const s=setup(t,{
    ...islands,
    links:[{id:'overlap',a:{x:-5,z:0},b:{x:5,z:0},width:.9}],
    props:[{id:'gem',name:'矿脉',kind:'crystal',x:4,z:2,r:.45}]
  })
  s.action('stop')
  advance(s,5)
  s.action('go','gem')
  until(s,()=>s.actor.seated)
  until(s,()=>s.message==='抵达矿脉')
  assert.ok(!s.log.some(text=>text.includes('撞飞')))
})
