import test from 'node:test'
import assert from 'node:assert/strict'
import {Group,Vector3} from 'three'
import {biped} from '../src/tide/biped.js'
import {animateRobot} from '../src/tide/robot.js'
import {createWorld,edit,step,SLOW,FAST} from '../src/tide/sim.js'
import {defaultIsland} from '../src/tide/map.js'

function rig(){
  const model=biped(new Group())
  const {base,parts}=model,pose=animateRobot(model)
  const run=(s,n)=>{
    for(let i=0;i<n;i++){step(s);pose(s,false,s.clock)}
  }
  return {parts,base,pose,run}
}

test('robot surveys a stop, freezes while paused, then tires and recharges',()=>{
  const {parts,run,pose}=rig(),s=createWorld()
  run(s,90)
  assert.ok(s.delay>0)
  const angle=parts.head.rotation.y
  pose(s,false,932)
  assert.equal(parts.head.rotation.y,angle)
  run(s,30)
  assert.ok(Math.abs(parts.head.rotation.y-angle)>.25)
  run(s,660)
  assert.equal(parts.beacon.material.color.getHex(),0xff601b)
  run(s,480)
  assert.ok(s.charging)
  assert.equal(parts.beacon.material.color.getHex(),0x00f6be)
  assert.equal(parts.cell.scale.x,s.energy/100)
})

test('jump and look-back use the chosen route without changing simulation',()=>{
  const {parts,base,run}=rig(),s=createWorld(),reference=createWorld()
  for(const world of [s,reference]){
    edit(world,'rate',FAST)
    for(let i=0;i<60;i++)step(world)
    edit(world,'island',defaultIsland(world.map))
  }
  let reached=false
  for(let i=0;i<275;i++){
    run(s,1);step(reference)
    if(s.flight&&parts.feet[0].position.y>.35)reached=true
  }
  assert.ok(reached)
  assert.deepEqual(s,reference)
  assert.equal(s.active,null)
  assert.ok(Math.sin(base.rotation.y+parts.head.rotation.y)<-.85)
})

test('losing the bridge triggers flailing and a reset clears the pose',()=>{
  const {base,parts,run,pose}=rig(),s=createWorld()
  edit(s,'rate',SLOW);run(s,180)
  edit(s,'pen',{...s.map.pen,z:3});run(s,6)
  assert.ok(parts.feet[1].rotation.z>.4)
  assert.equal(parts.feet[1].rotation.z,-parts.feet[0].rotation.z)
  assert.ok(base.rotation.z>0)
  pose(createWorld(),false,100)
  assert.equal(base.rotation.z,0)
  assert.equal(parts.beacon.material.color.getHex(),0xffce39)
})

test('both telescopic legs stay connected through crouch, flight and landing',()=>{
  const {base,parts,run}=rig(),s=createWorld()
  assert.equal(parts.arms,undefined)
  assert.equal(parts.legs.length,2)
  edit(s,'rate',FAST)
  edit(s,'island',defaultIsland(s.map))
  let maxSpread=0
  for(let frame=0;frame<240;frame++){
    run(s,1)
    base.updateMatrixWorld(true)
    if(s.flight)maxSpread=Math.max(maxSpread,parts.feet[1].position.z-parts.feet[0].position.z)
    for(const [i,leg] of parts.legs.entries()){
      const ankle=parts.feet[i].localToWorld(new Vector3(0,.048,0))
      const hip=parts.head.localToWorld(new Vector3(i?.245:-.245,-.345,0))
      assert.ok(leg.localToWorld(new Vector3(0,.5,0)).distanceTo(hip)<1e-6)
      assert.ok(leg.localToWorld(new Vector3(0,-.5,0)).distanceTo(ankle)<1e-6)
    }
  }
  assert.ok(maxSpread>.5)
})

test('a preview can go from falling to walking without a stale tilt',()=>{
  const ghost=biped(new Group(),true)
  ghost.move(1,0,1,false,true)
  ghost.move(2,1,0,false,false)
  const fresh=biped(new Group(),true)
  fresh.move(2,1,0,false,false)
  const matrices=bot=>{
    bot.base.updateMatrixWorld(true)
    const values=[]
    bot.base.traverse(o=>values.push(...o.matrixWorld.elements))
    return values
  }
  assert.deepEqual(matrices(ghost),matrices(fresh))
})
