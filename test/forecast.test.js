import test from 'node:test'
import assert from 'node:assert/strict'
import {createWorld,edit,step,FAST,SLOW,waterAt} from '../src/tide/sim.js'
import {defaultIsland} from '../src/tide/map.js'
import {forecastAt,forecastClock,endTime} from '../src/tide/forecast.js'

function flood(rate){
  const s=createWorld()
  edit(s,'rate',rate)
  return s
}

test('fast tide and short jumps stop at the exact risk sample, even on replay',()=>{
  const s=flood(FAST)
  for(const kind of ['bridge','jump']){
    const r=s.plan.options.find(o=>o.kind===kind)
    assert.ok(r.riskTime>0&&r.riskTime<r.cost)
    const before=forecastAt(r,r.riskTime-.001)
    assert.equal(before.failed,false)
    assert.ok(Math.hypot(...['x','y','z'].map(k=>before.point[k]-r.risk[k]))<.01)
    assert.equal(forecastAt(r,r.riskTime).failed,true)
    assert.deepEqual(forecastAt(r,r.cost+10).point,r.risk)
  }
})

test('parallel paths share one clock, and projected water never counts elapsed time twice',()=>{
  const s=flood(SLOW)
  const routes=s.plan.options.filter(o=>o.ok)
  for(let i=0;i<60;i++)step(s)
  const snapshot=structuredClone(s)
  const frame=forecastClock(s,routes,5)
  assert.ok(Math.abs(frame.level-waterAt(s,frame.time-1))<1e-10)
  assert.equal(forecastAt(routes[0],frame.time).done,true)
  assert.equal(forecastAt(routes[1],frame.time).done,false)
  assert.equal(forecastClock(s,routes,0).level,s.water)
  assert.deepEqual(s,snapshot)
})

test('new island prediction starts at the edit position and meets the executed landing',()=>{
  const s=flood(FAST)
  for(let i=0;i<60;i++)step(s)
  edit(s,'island',defaultIsland(s.map))
  const route=s.plan.chosen
  assert.equal(route.kind,'island')
  assert.equal(endTime(route),route.cost)
  assert.equal(forecastAt(route,0).point.x,s.pos.x)
  const last=forecastAt(route,route.cost)
  for(let i=0;i<Math.ceil(route.cost*60);i++)step(s)
  assert.equal(last.point.bank,s.pos.bank)
  for(const axis of ['x','y','z'])assert.ok(Math.abs(last.point[axis]-s.pos[axis])<1e-10)
})
