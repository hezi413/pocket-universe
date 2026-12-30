import test from 'node:test'
import assert from 'node:assert/strict'
import {compile,decode,validateCommand} from '../src/workshop/program.js'
import {bindClick,command,execute} from '../src/workshop/commands.js'
import {example} from '../src/workshop/example.js'

const base={
  title:'两岸',
  lands:[['松林',-5,0,3.5,3.5,'page'],['海湾',5,0,3.5,3.5,'oval']],
  props:[['tree','红杉',0,0,0,.6]]
}

test('the complete example round-trips through the model format without losing interactions',()=>{
  const source=decode('```json\n'+JSON.stringify(example)+'\n```')
  const s=compile(source,73)
  assert.deepEqual(source,example)
  assert.deepEqual(s,compile(example,73))
  assert.deepEqual(s.warnings,[])
  assert.equal(s.seed,73)
  assert.deepEqual(s.avatar,{kind:'fox',color:'#ee8842'})
  assert.equal(s.rail.kind,'steam')
  assert.equal(s.links.length,2)
  assert.equal(s.lands.length,3)
  assert.equal(s.props.length,example.props.length)
  const ids=[...s.lands,...s.links,...s.props,s.rail].map(o=>o.id)
  assert.equal(new Set(ids).size,ids.length)
  const actions=s.props.filter(p=>s.when[p.id]).map(p=>[p.name,s.when[p.id]])
  assert.deepEqual(Object.fromEntries(actions),Object.fromEntries(example.when))
  const dial=s.props.find(p=>p.kind==='sculpt')
  assert.ok(dial.parts.some(p=>p.motion==='bob'))
  assert.ok(dial.parts.some(p=>p.motion==='spin'&&p.repeat===6))
})

test('decode only reads bounded JSON and the compiler ignores executable-looking fields',()=>{
  for(const text of [null,{},'not json','{"lands":[','{title:"x"}','{"x":2+2}','{"x":1}{"y":2}',' '.repeat(32001)+'{}']){
    assert.throws(()=>decode(text))
  }
  const code="throw new Error('must not run')"
  const data={...base,script:code,tick:code,when:[['红杉',code]],route:[0,1,'custom'],body:[[code,0,1,0,1,1,1]]}
  const s=compile(decode(JSON.stringify(data)))
  assert.deepEqual(s.when,{})
  assert.deepEqual(s.rail.body,[])
  assert.ok(!JSON.stringify(s).includes(code))
  assert.throws(()=>validateCommand({op:code},s.props))
})

test('invalid topology, coordinates and unsupported or empty landmarks fail compilation',()=>{
  for(const patch of [
    {title:42},{lands:[]},{lands:Array(7).fill(base.lands[0])},
    {lands:[base.lands[0],['乙',Infinity,0,2,2]]},
    {lands:[base.lands[0],['乙',-4,0,2,2]]},
    {route:[0,0]},{route:[0,2]},{route:['0',1]},
    {props:[]},{props:[null]},{props:[['tree','杉木',-1]]},{props:[['unknown','未知',0]]},
    {props:[['sculpt','空雕塑',0]],sculpt:[['ball',0,0,0,1,1,NaN]]}
  ])assert.throws(()=>compile({...base,...patch}),Error,JSON.stringify(patch))
})

test('custom vehicles keep valid animated parts within geometry and repetition limits',()=>{
  const part=['ring',.45,.9,0,.2,.5,.2,'#7ceaff','spin',6]
  const body=[null,['box',0,NaN,0,1,1,1],part,...Array(30).fill(['tube',50,-50,50,0,90,3,'red','unknown',100])]
  const s=compile({...base,route:[0,1,'custom',999],body})
  assert.equal(s.rail.kind,'custom')
  assert.equal(s.rail.speed,5)
  const [ring,tube]=s.rail.body
  assert.deepEqual(ring,{kind:'ring',x:.45,y:.9,z:0,size:[.2,.5,.2],color:'#7ceaff',motion:'spin',repeat:6})
  assert.deepEqual([tube.x,tube.y,tube.z],[2,0,2])
  assert.deepEqual(tube.size,[.035,3,3])
  assert.match(tube.color,/^#[a-f0-9]{6}$/i)
  assert.equal(tube.motion,'still')
  assert.equal(tube.repeat,10)
  assert.ok(s.rail.body.reduce((n,p)=>n+p.repeat,0)<=72)
  const fallback=compile({...base,route:[0,1,'custom'],body:[]})
  assert.equal(fallback.rail.kind,'steam')
  assert.ok(fallback.warnings.length)
})

test('rail can be the sole connection, and a parallel bridge stays clear of the track',()=>{
  const railOnly=compile({...base,route:[0,1,'tram']})
  assert.equal(railOnly.links.length,0)
  const tree=railOnly.props[0]
  assert.ok(Math.abs(tree.z)>tree.r+.66)
  assert.ok(Math.hypot(tree.x-railOnly.spawn.x,tree.z-railOnly.spawn.z)>tree.r+.65)
  const s=compile({...base,route:[0,1,'tram'],links:[[1,0,1],[0,1,1],[0,0],[2,1]]})
  assert.equal(s.links.length,1)
  const bridge=s.links[0]
  assert.ok(Math.abs(bridge.a.z)>.66+bridge.width/2)
  assert.equal(bridge.a.z,bridge.b.z)
  const repaired=compile({...base,lands:[...base.lands,['小岛',-5,2,3,3]],route:[0,2,'boat']})
  assert.deepEqual(repaired.rail.b,{x:5,z:0})
  assert.equal(repaired.links.length,1)
  assert.ok(repaired.warnings.length)
})

test('click rules reference placed props and available actions only',()=>{
  const when=[['红杉','toggle Rain'],['红杉','ride'],['红杉','erupt'],['不存在','flood']]
  const s=compile({...base,links:[[0,1]],when})
  assert.deepEqual(s.when,{[s.props[0].id]:'rain'})
  assert.equal(s.warnings.length,3)
})

test('changing a click rule leaves the source intact and survives export and reset',()=>{
  const spec=compile(example)
  const windmill=spec.props.find(o=>o.name==='风车')
  const change=command('点击风车时让火山喷发',spec.props)
  assert.deepEqual(change,{op:'bind',target:windmill.id,event:'erupt'})
  assert.equal(validateCommand(change,spec.props),change)
  const saved=bindClick(spec,example,change)
  assert.equal(spec.when[windmill.id],'erupt')
  assert.deepEqual(compile(saved).when,spec.when)
  assert.equal(compile(example).when[windmill.id],undefined)
  const reset=bindClick(spec,saved,{...change,event:'clear'})
  assert.deepEqual(compile(reset).when,compile(example).when)
  assert.throws(()=>validateCommand({...change,event:'fly'},spec.props))
  assert.throws(()=>bindClick(compile(base),base,{...change,target:'prop0'}))
  assert.equal(command('点击风车时不要喷发',spec.props).op,'none')
})

test('shortcuts respect negation, prefer the longest matching destination and defer unknown requests',()=>{
  const items=[{id:'a',name:'灯塔'},{id:'b',name:'月牙灯塔'}]
  for(const q of ['不要涨水','别下雨','禁止撤桥','不下雨','别动桥','停止喷发','停止乘车']){
    assert.deepEqual(command(q,items),{op:'none'},q)
  }
  for(const [q,op,enabled] of [
    ['降雨','rain',true],['停止下雨','rain',false],['涨水','flood',true],['退潮','flood',false],
    ['停止涨水','flood',false],['取消涨水','flood',false],
    ['撤桥','bridge',false],['把桥搭回来','bridge',true],['自由活动','auto',true]
  ]){
    const c=command(q,items)
    assert.equal(c.op,op,q)
    assert.equal(c.enabled,enabled,q)
  }
  assert.deepEqual(command('坐船',items),{op:'ride'})
  assert.deepEqual(command('别动！',items),{op:'stop'})
  const go=command(' 去月牙灯塔。',items)
  assert.deepEqual(go,{op:'go',target:'b'})
  assert.deepEqual(validateCommand(go,items),go)
  assert.throws(()=>validateCommand({op:'go',target:'missing'},items))
  assert.throws(()=>validateCommand({op:'go',target:{x:1,z:2}},items))
  assert.throws(()=>validateCommand({op:'rain',enabled:'false'},items))
  assert.deepEqual(validateCommand({op:'rain',enabled:false},items),{op:'rain',enabled:false})
  assert.equal(command('给我讲个故事',items),null)
})

test('execute dispatches only necessary toggles and syncs once per action',()=>{
  const calls=[],spec=compile(example)
  const [a,b]=spec.links
  const runtime={
    spec,sim:{rain:true,removed:new Set([a.id]),action:(op,target)=>calls.push([op,target])},
    sync:()=>calls.push('sync')
  }
  for(const c of [{op:'none'},{op:'unknown'},{op:'rain',enabled:true},{op:'bridge',target:a.id,enabled:false}]){
    execute(runtime,c)
  }
  assert.deepEqual(calls,[])
  for(const q of ['撤桥','修桥','让赤霞火山喷发'])execute(runtime,command(q,spec.props))
  const volcano=spec.props.find(p=>p.kind==='volcano')
  assert.deepEqual(calls,[['bridge',b.id],'sync',['bridge',a.id],'sync',['erupt',volcano.id],'sync'])
})
