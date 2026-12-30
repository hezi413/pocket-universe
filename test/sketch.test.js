import test from 'node:test'
import assert from 'node:assert/strict'
import {createWorld, edit, step, FAST, EBB, DT} from '../src/tide/sim.js'
import {creation, interpret} from '../src/tide/sketch.js'
import {forecastAt} from '../src/tide/forecast.js'
import {deckHeight} from '../src/tide/ferry.js'

function draw(s, description) {
  const sketch = [[[30,35],[90,39],[68,70],[30,35]]]
  const {key,value} = creation(s.map,s.pos,sketch,description)
  assert.deepEqual(value.strokes,sketch)
  edit(s,key,value)
}

test('descriptions define capabilities, not just the shape of the object',()=>{
  assert.equal(interpret('小人能坐船').key,'boat')
  assert.equal(interpret('红色纸船，不能载人').key,'sculpture')
  assert.equal(interpret('可以踩在上面的绿色荷叶').key,'island')
  assert.equal(interpret('一座红色雕像').key,'sculpture')
})

test('the planner compares actual crossing times and can reject a slow ferry',()=>{
  const s=createWorld()
  draw(s,'这是船，小人可以坐船过河')
  assert.equal(s.plan.chosen.kind,'boat')
  const bridge=s.plan.options.find(r=>r.kind==='bridge')
  assert.ok(bridge.ok && s.plan.chosen.cost<bridge.cost)
  draw(s,'一条很慢的小船')
  assert.equal(s.plan.chosen.kind,'bridge')
  edit(s,'rate',FAST)
  assert.equal(s.plan.chosen.kind,'ridge')
  draw(s,'快艇')
  assert.equal(s.plan.chosen.kind,'boat')
  edit(s,'boat',null)
  assert.equal(s.plan.chosen.kind,'ridge')
  assert.ok(!s.plan.options.some(r=>r.kind==='boat'))
})

test('predicted positions match the passenger across a rising tide',()=>{
  const s=createWorld()
  draw(s,'一艘帆船')
  edit(s,'rate',FAST)
  const route=s.plan.chosen
  let sailed=false
  for(let i=1;i<=Math.ceil(route.cost/DT);i++){
    step(s)
    const {point}=forecastAt(route,i*DT)
    for(const axis of ['x','y','z'])assert.ok(Math.abs(point[axis]-s.pos[axis])<.0001)
    if(s.aboard && route.legs[s.active.i].kind==='sail'){
      assert.ok(Math.abs(s.pos.y-s.water-deckHeight)<.001)
      sailed=true
    }
  }
  assert.ok(sailed)
  assert.equal(s.map.boat.bank,'R')
  assert.equal(s.pos.bank,'R')
  assert.equal(s.active,null)
})

test('tide edits during a ride wait until landing to reroute',()=>{
  const s=createWorld()
  draw(s,'渡船')
  for(let i=0;i<150;i++)step(s)
  assert.ok(s.aboard)
  edit(s,'rate',FAST)
  edit(s,'boat',null)
  assert.ok(s.map.boat)
  for(let i=0;i<240;i++)step(s)
  assert.equal(s.job,'safe')
  assert.equal(s.pos.bank,'R')
  assert.ok(!s.fall&&!s.pending&&!s.aboard)
  edit(s,'rate',EBB)
  for(let i=0;i<1500;i++) step(s)
  assert.ok(!s.log.some(l=>l.event.includes('救起')))
})
