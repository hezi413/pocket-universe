import test from 'node:test'
import assert from 'node:assert/strict'
import {Box3} from 'three'
import {compile} from '../src/workshop/program.js'
import {example} from '../src/workshop/example.js'
import {model} from '../src/workshop/art.js'

const spec=compile(example)
const frame=(t,ride=false)=>({
  t,water:ride?.25:-1.35,rain:ride,
  actor:{x:ride?0:3,z:0,walking:!ride,seated:ride},
  vehicle:{x:0,z:0,distance:t*3,speed:ride?3:0},
  eruptions:Object.fromEntries(spec.props.map(p=>[p.id,0]))
})
function snapshot(root) {
  root.updateMatrixWorld(true)
  const state=[]
  root.traverse(node=>{
    state.push(...node.matrixWorld.elements,Number(node.visible))
    if(node.isInstancedMesh) state.push(...node.instanceMatrix.array)
  })
  assert.ok(state.every(Number.isFinite))
  return state
}
function check(item,world=spec) {
  const root=model(item,world)
  root.userData.update?.(frame(0))
  const initial=snapshot(root)
  root.traverse(node=>{
    if(!node.geometry)return
    for(const attribute of Object.values(node.geometry.attributes)){
      assert.ok(attribute.array.every(Number.isFinite),item.kind||item.type)
    }
  })
  const box=new Box3().setFromObject(root)
  assert.ok(!box.isEmpty())
  if(root.userData.update) {
    root.userData.update(frame(1.25,true))
    const riding=snapshot(root)
    assert.notDeepEqual(initial,riding,item.kind||item.type)
    // Rendering a second time at the same simulation instant must not drift.
    root.userData.update(frame(1.25,true))
    assert.deepEqual(snapshot(root),riding)
  }
  return root
}

test('workshop artwork builds without a browser in every biome',()=>{
  for(const theme of ['forest','snow','sakura','desert','night']){
    const world={...spec,theme}
    check(spec.lands[0],world)
    check(spec.props.find(p=>p.kind==='tree'),world)
    const sea=check({type:'atmosphere'},world)
    const {x,z,w,d}=sea.userData.extents
    for(const island of world.lands)for(const [u,v] of island.outline){
      assert.ok(((u-x)/w)**4+((v-z)/d)**4<1)
    }
  }
  // Generated sculpture meshes use the Gizmo module registry, not this builder.
  const landmarks=spec.props.filter(p=>!['sculpt','tree'].includes(p.kind))
  for(const item of [...spec.lands.slice(1),...spec.links,...landmarks,spec.rail,
    {type:'prop',kind:'tower',r:1},{type:'prop',kind:'rock',r:1},{type:'rock'}])check(item)
})

test('passengers and rolling stock switch consistently from walking to riding',()=>{
  for(const kind of ['robot','cat','fox','rabbit'])check({type:'actor',kind})
  for(const kind of ['steam','tram','boat','custom']){
    const root=check({type:'vehicle',kind})
    if(kind==='boat')continue
    // The moving parts follow signed distance. A reverse trip must return the
    // wheels to their initial pose even though the simulation clock advanced.
    const wheels=root.getObjectByProperty('isInstancedMesh',true)
    const transform=d=>{
      root.userData.update({...frame(2),vehicle:{x:0,z:0,speed:0,distance:d}})
      return wheels.instanceMatrix.array.slice()
    }
    const start=transform(0)
    assert.notDeepEqual(transform(.4),start)
    assert.deepEqual(transform(0),start)
  }
})
