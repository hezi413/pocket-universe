import test from 'node:test'
import assert from 'node:assert/strict'
import {Mesh} from 'three'
import {animateRobot} from '../src/tide/robot.js'
import {createWorld,edit,step,SLOW,FAST} from '../src/tide/sim.js'
import {defaultIsland} from '../src/tide/map.js'

function rig(){
  const pair=()=>[new Mesh(),new Mesh()]
  const parts={head:new Mesh(),body:new Mesh(),mouth:new Mesh(),cell:new Mesh(),
    beacon:new Mesh(),arms:pair(),eyes:pair(),feet:pair()}
  const base=new Mesh(),pose=animateRobot({base,parts})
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
  assert.ok(parts.arms[1].rotation.z>1.5)
  assert.ok(base.rotation.z>0)
  pose(createWorld(),false,100)
  assert.equal(base.rotation.z,0)
  assert.equal(parts.beacon.material.color.getHex(),0xffce39)
})
