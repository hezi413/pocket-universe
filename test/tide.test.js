import test from 'node:test'
import assert from 'node:assert/strict'
import {createWorld,edit,step,command,FAST,SLOW} from '../src/tide/sim.js'
import {defaultIsland,photoLayout,terrain} from '../src/tide/map.js'
function run(s,seconds){
  for(let i=0;i<Math.round(seconds*60);i++)step(s)
  return s
}
function flood(rate=FAST){
  const s=createWorld();edit(s,'rate',rate);return s
}
test('exploration, low charge and recharge without player input',()=>{
  const s=createWorld()
  run(s,13);assert.equal(s.job,'charge')
  run(s,8);assert.ok(s.charging)
  run(s,4);assert.equal(s.job,'explore');assert.ok(s.visited.length>1)
})
test('a faster future tide rejects the bridge before the first move',()=>{
  for(const [rate,chosen] of [[SLOW,'bridge'],[FAST,'ridge']]){
    const s=flood(rate),p=s.plan.chosen
    assert.equal(p.kind,chosen)
    run(s,p.cost+.03);assert.equal(s.active,null);assert.equal(s.pos.bank,'R')
    assert.ok(s.log[0].event.includes('实际'))
    edit(s,'rate',-.42);run(s,3);assert.notEqual(s.job,'safe')
  }
})
test('identical drawn island at two different moments',()=>{
  for(const [time,choice] of [[1,'island'],[8,'ridge']]){
    const s=run(flood(),time),pos={...s.pos}
    edit(s,'island',defaultIsland(s.map))
    assert.deepEqual(s.pos,pos)
    assert.equal(s.plan.chosen.kind,choice)
    run(s,11);assert.equal(s.pos.bank,'R')
    assert.ok(!s.log.some(r=>r.event.includes('救起')))
  }
})
test('bad landing, moving it into reach, undo and lower gravity',()=>{
  const s=flood(),p=defaultIsland(s.map)
  edit(s,'island',{...p,z:3.2})
  assert.equal(s.plan.chosen.kind,'ridge')
  edit(s,'island',p)
  assert.equal(s.plan.chosen.kind,'island')
  edit(s,'island',null);assert.equal(s.plan.chosen.kind,'ridge')
  edit(s,'g',6);assert.equal(s.plan.chosen.kind,'jump')
})
test('removing a bridge mid-crossing actually removes support',()=>{
  const s=run(flood(.13),3)
  edit(s,'pen',{...s.map.pen,z:3})
  assert.ok(s.fall)
  run(s,2);assert.equal(s.fall,null)
})
test('recognises explicit tide phrases and rejects unrelated speech',()=>{
  assert.equal(command('让水位上涨'),FAST);assert.equal(command('让水退下去'),-.42)
  assert.equal(command('不要涨水'),null)
  assert.equal(command('晚上好'),null)
})

test('photo marks change the layout and feed support, simulation and rendering',()=>{
  const book1={x:.25,z:.32},book2={x:.75,z:.32},pen={x:.50,z:.34,a:0,len:.31}
  const one=photoLayout([book2,book1,pen])
  const two=photoLayout([book1,{x:.85,z:.4},{...pen,z:.03}])
  assert.ok(one.R.x<two.R.x&&one.R.z<two.R.z)
  assert.ok(terrain(one).supports.every(Boolean))
  assert.equal(terrain(two).supports.every(Boolean),false)
  assert.throws(()=>photoLayout([book1,book1,pen]))
  assert.throws(()=>photoLayout([]))
  const s=createWorld(one)
  edit(s,'rate',SLOW)
  assert.equal(s.plan.chosen.kind,'bridge')
  run(s,15);assert.equal(s.pos.bank,'R')
})

test('flood during each part of the opening patrol can be survived without drawing',()=>{
  for(let i=0;i<=40;i++){
    const s=run(createWorld(),i*.25)
    edit(s,'rate',FAST)
    assert.ok(s.plan.chosen,'stranded at '+i*.25)
    run(s,17)
    assert.equal(s.pos.bank,'R')
    assert.equal(s.log.some(l=>l.event.includes('救起')),false)
    edit(s,'rate',-.42);run(s,4)
    assert.ok(s.job==='explore'||s.job==='charge')
  }
})

test('edits in flight preserve the ongoing jump, then check support on landing',()=>{
  const s=flood()
  edit(s,'island',defaultIsland(s.map))
  run(s,1.45)
  assert.ok(s.flight)
  const p={...s.pos}
  edit(s,'island',null)
  assert.deepEqual(s.pos,p)
  run(s,.8)
  assert.ok(s.fall)
  run(s,2)
  assert.equal(s.pos.bank,'R')
})
