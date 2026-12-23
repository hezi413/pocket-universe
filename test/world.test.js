import test from 'node:test'
import assert from 'node:assert/strict'
import {sampleLayout,worldFromLayout,initial} from '../src/core/world.js'
import {forecast} from '../src/physics.js'

test('layout order and previous edits do not affect a new session',()=>{
  const layout=sampleLayout()
  layout.objects.reverse()
  const w=worldFromLayout(layout)
  assert.deepEqual(w,initial())
  w.left.x=-3.1
  assert.equal(forecast(w).choice.kind,'jump')
  assert.equal(forecast(worldFromLayout(layout)).choice,null)
})

test('the same planner accepts a detected bridge or waits for support',()=>{
  const layout=sampleLayout()
  layout.objects.push({id:'rod',type:'pencil',x:0,z:.1})
  const w=worldFromLayout(layout)
  assert.equal(forecast(w).choice.kind,'bridge')
  layout.objects.at(-1).x=2
  assert.equal(w.pen.x,0)
  assert.equal(forecast(worldFromLayout(layout)).choice,null)
})

test('incomplete observations and invalid numbers are rejected',()=>{
  const layout=sampleLayout()
  assert.throws(()=>worldFromLayout({...layout,g:0}))
  assert.throws(()=>worldFromLayout({objects:[]}))
  layout.objects[1].z=NaN
  assert.throws(()=>worldFromLayout(layout))
})
