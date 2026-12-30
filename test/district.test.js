import test from 'node:test'
import assert from 'node:assert/strict'
import {Group} from 'three'
import {group} from '../src/art.js'
import {district} from '../src/tide/district.js'
import {wildlife} from '../src/tide/wildlife.js'
import {birthFrame,settled} from '../src/tide/transition.js'
import {photoLayout,low,high} from '../src/tide/map.js'

test('harbor decorations track the photo and freeze with the simulation clock',()=>{
  const map=photoLayout([{x:.19,z:.42,a:.14},{x:.76,z:.51,a:-.13},{x:.5,z:.5,a:.1,len:.4}])
  const before=structuredClone(map),world=new Group()
  const prop=(parent,key,x,y,z)=>group(parent,x,y,z)
  const left=district(world,-1,prop),right=district(world,1,prop)
  const life=wildlife(world,prop)
  function render(t,water,elapsed=Infinity){
    const stage=Number.isFinite(elapsed)?birthFrame(elapsed):settled
    left(map.L,t,stage,elapsed)
    right(map.R,t,stage,elapsed)
    life(map,water,t,elapsed)
    world.updateMatrixWorld(true)
    const matrices=[]
    world.traverseVisible(o=>matrices.push(...o.matrixWorld.elements))
    assert.ok(matrices.every(Number.isFinite))
    return matrices
  }
  assert.equal(render(0,low,0).length,16)
  const first=render(1,low)
  assert.deepEqual(render(1,low),first)
  assert.notDeepEqual(render(2,low),first)
  assert.notDeepEqual(render(1,high),first)
  assert.deepEqual(render(1,low),first)
  assert.deepEqual(map,before)
})
