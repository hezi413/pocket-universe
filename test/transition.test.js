import test from 'node:test'
import assert from 'node:assert/strict'
import {birthFrame,bookFace,settled} from '../src/tide/transition.js'
import {local,photoLayout} from '../src/tide/map.js'

test('book covers start at the editor selection and meet the rising, rotated deck',()=>{
  const mark={x:.73,z:.61,a:.26}
  const map=photoLayout([mark,{x:.23,z:.49},{x:.5,z:.5,len:.37,a:.12}])
  const rect={left:51,top:117,width:382,height:559}
  const project=p=>[187+24*p.x,380+18*p.z-13*p.y]
  const before=structuredClone(map)
  for(const t of [0,.68,1.8]){
    const state=birthFrame(t).books[1]
    const [a,b,c,d,e,f]=bookFace(mark,rect,map.R,state,project)
    for(const i of [0,1])for(const j of [0,1]){
      const x=2*i-1,z=2*j-1
      const point=local(map.R,2.5*x,2*z)
      point.y+=state.lift
      const [u,v]=t===0?[rect.left+(mark.x+.128*x)*rect.width,
        rect.top+(mark.z+.169*z)*rect.height]:project(point)
      assert.ok(Math.hypot(a*i+c*j+e-u,b*i+d*j+f-v)<1e-8)
    }
  }
  assert.deepEqual(map,before)
})

test('both books settle before the pencil lands and skipping gives the same final frame',()=>{
  const early=birthFrame(.62)
  assert.ok(early.books[0].lift>early.books[1].lift)
  assert.equal(early.penWidth,0)
  assert.equal(early.binding,1)
  const landing=birthFrame(.96)
  assert.ok(landing.books.every(book=>book.lift===0&&book.cover===0))
  assert.equal(landing.penHeight,0)
  assert.equal(landing.penWidth,1)
  assert.equal(landing.robot,0)
  assert.deepEqual(birthFrame(1.8),settled)
  assert.ok(Math.abs(settled.tilt-.59)<1e-9)
  assert.equal(settled.robot,1)
  assert.equal(settled.bridge,1)
  assert.equal(settled.station,1)
  assert.equal(settled.ink,0)
})
