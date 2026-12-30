import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import R from '@dimforge/rapier3d-compat/rapier.es.js'
import {compile} from '../src/workshop/program.js'
import {forms,remix,photoTilt} from '../src/workshop/projection.js'
import {simulate,distanceToProp} from '../src/workshop/simulation.js'

const load=name=>JSON.parse(readFileSync(new URL('../examples/workshop/'+name+'.json',import.meta.url),'utf8'))
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
const inside=(p,l)=>l.outline.every(([x,z],i,points)=>{
  const [u,v]=points[(i+1)%points.length]
  return (u-x)*(p.z-z)-(v-z)*(p.x-x)>=-1e-6
})

// A landmark can have an invented name, and two clips can share a source
// name. The original row number and the physical entity id must stay unique.
function checkSources(spec,objects){
  const sources=spec.projection.sources
  const entities=[...spec.lands,...spec.links,...spec.props]
  const byId=new Map(entities.map(o=>[o.id,o]))
  assert.equal(byId.size,entities.length)
  assert.equal(sources.length,objects.length)
  assert.equal(new Set(sources.map(o=>o.id)).size,objects.length)
  assert.ok(!spec.desk && spec.props.every(o=>o.kind!=='desk'))
  assert.ok(spec.lands.some(o=>inside(spec.spawn,o)))
  for(const land of spec.lands){
    assert.ok(land.outline.length>=3 && land.rx>0 && land.rz>0)
    assert.ok(inside(land,land))
  }
  for(const [i,row] of objects.entries()){
    const src=sources[i],item=byId.get(src.id)
    assert.equal(src.i,i)
    assert.deepEqual(src.bbox,row.slice(2,6))
    assert.equal(src.sourceName,row[1])
    if(row[0]!=='custom')assert.equal(src.object,row[0])
    assert.ok(Object.hasOwn(forms,src.form),src.form)
    assert.ok([src.x,src.z,src.yaw,src.w,src.d].every(Number.isFinite))
    assert.ok(src.w>0 && src.d>0)
    assert.equal(item.sourceName,src.sourceName)
    assert.equal(item.name,src.name)
    assert.equal(item.type,src.type)
    if(item.type==='land'){
      assert.equal(item.motif,src.form)
      assert.ok(inside(src,item))
    }else if(item.type==='link'){
      assert.equal(src.form,'bridge')
      assert.equal(item.id,spec.projection.bridgeId)
      assert.ok(item.pencil && item.width>.48 && distance(item.a,item.b)>0)
      for(const p of [item.a,item.b])assert.ok(spec.lands.some(l=>inside(p,l)))
    }else{
      assert.equal(item.form,src.form)
      assert.ok(item.r>0 && distance(item,src)<1e-6)
      assert.ok(inside(item,byId.get(item.land)))
      if(item.kind==='sculpt')assert.ok(item.parts.length>0)
    }
  }
}

for(const name of ['api-photo','local-photo','api-devices','local-devices','studio']){
  test(name+' preserves photo relationships as walkable terrain, landmarks and links',()=>{
    const {program,seed}=load(name)
    const spec=compile(program,seed)
    assert.equal(spec.rail,null)
    checkSources(spec,program.objects)
    const item=kind=>spec.projection.sources.find(o=>o.object===kind)
    if(name.endsWith('-photo')){
      assert.ok(item('book').x<item('pen').x && item('pen').x<item('mug').x)
      assert.ok(item('clip').z<item('pen').z && item('pen').z<item('eraser').z)
    }else if(name.endsWith('-devices')){
      assert.ok(item('plant').z<item('keyboard').z)
      assert.ok(item('keyboard').x<item('mouse').x && item('mug').z<item('mouse').z)
    }else{
      assert.ok(item('bottle').x<item('calculator').x && item('calculator').x<item('keyboard').x)
      assert.ok(item('monitor').z<item('keyboard').z && item('keyboard').z<item('jar').z)
    }
  })
}

test('one photo supports different playable routes without changing the measurements',()=>{
  const {program,seed}=load('api-photo')
  const measured=rows=>rows.map(row=>row.slice(0,9))
  const original=measured(program.objects)
  let variant=program
  const worlds=[]
  for(let i=0;i<4;i++){
    const current=compile(variant,seed).projection.geography
    variant=remix(variant,seed,current)
    assert.deepEqual(measured(variant.objects),original)
    const scene=compile(variant,seed)
    checkSources(scene,variant.objects)
    assert.equal(scene.rail,null)
    worlds.push(scene)
  }
  assert.ok(worlds.some(s=>s.projection.bridgeId))
  assert.ok(worlds.some(s=>s.projection.portals.length && !s.projection.bridgeId))
  assert.ok(worlds.some(s=>!s.links.length && !s.projection.portals.length))
  const roles=worlds.map(s=>s.projection.sources.find(o=>o.object==='pen').form)
  assert.ok(new Set(roles).size>=3)
  assert.deepEqual(measured(program.objects),original)
})

test('archived photo supports a physical pencil crossing and two-way gate travel',async t=>{
  await R.init()
  const {program,seed}=load('api-photo')
  const spec=compile(program,seed)
  const {bridgeId,goalId,startId,sources,portals}=spec.projection
  const role=kind=>sources.find(o=>o.object===kind).form
  assert.equal(role('book'),'book')
  assert.equal(role('pen'),'bridge')
  assert.equal(role('mug'),'spire')
  const land=id=>spec.lands.find(o=>o.id===id)
  const gate=id=>spec.props.find(o=>o.id===id)
  const world=new R.World({x:0,y:-9.81,z:0}),sim=simulate(world,spec)
  t.after(()=>{sim.dispose();world.free()})
  const until=done=>{
    for(let n=0;n<1800;n++){
      if(done())return
      sim.step()
      assert.ok(!sim.actor.hit && !sim.log.some(m=>m.includes('救回')))
    }
    assert.fail(sim.log.join(' / '))
  }
  assert.ok(sim.removed.has(bridgeId))
  until(()=>sim.crossing.state==='waiting')
  assert.ok(inside(sim.actor,land(startId)))
  sim.action('bridge',bridgeId)
  until(()=>!sim.actor.airborne && !spec.lands.some(l=>inside(sim.actor,l)))
  until(()=>sim.crossing.reached)
  assert.ok(inside(sim.actor,land(goalId)) && !sim.actor.airborne)
  const [a,b]=portals
  for(const [from,to] of [[a,b],[b,a]]){
    sim.action('activate',from)
    assert.equal(sim.portal?.to,to)
    until(()=>distanceToProp(sim.actor,gate(from))<.7)
    until(()=>!sim.portal)
    assert.ok(distanceToProp(sim.actor,gate(to))<1)
    assert.ok(inside(sim.actor,land(gate(to).land)))
    until(()=>!sim.active.has(to))
    assert.equal(sim.actor.airborne,false)
  }
})

test('a route drawn from another object is not a pencil quest, hints follow installed rules',()=>{
  const {program,seed}=load('api-photo')
  const row=program.objects.find(o=>o[9]==='bridge')
  row[0]='keyboard';row[1]='键盘'
  program.story='收集钥匙打开隐藏路线'
  program.geography='sky'
  const s=compile(program,seed)
  assert.equal(s.projection.bridgeId,null)
  assert.equal(s.projection.geography,'sky')
  assert.ok(s.links.length && s.links.every(l=>l.open&&!l.pencil))
  assert.doesNotMatch(s.story,/笔桥|钥匙|隐藏/)
  assert.match(s.story,/星门/)
})

test('nearby sources can be grouped by the generator, with no manual template coordinates',()=>{
  const {program,seed}=load('api-devices')
  program.geography='sky'
  const separate=compile(program,seed)
  program.regions=program.objects.map(o=>['plant','keyboard'].includes(o[0])?1:2)
  const paired=compile(program,seed)
  assert.ok(paired.lands.length<separate.lands.length)
  checkSources(paired,program.objects)
})

test('the original photo frame survives changes to terrain and clustering',()=>{
  const {program,seed}=load('studio')
  const variants=['isles','sky','rift','valley'].map(geography=>
    compile({...program,geography},seed).projection)
  const {frame}=variants[0]
  const range=a=>Math.max(...a)-Math.min(...a)
  for(const v of variants){
    assert.deepEqual(v.frame,frame)
    const get=k=>v.sources.find(o=>o.object===k)
    assert.ok(get('bottle').z>get('keyboard').z)
    assert.ok(get('monitor').z<get('calculator').z)
    assert.ok(get('calculator').z<get('tissue').z)
    assert.ok(get('jar').z>get('keyboard').z)
    for(const o of v.sources){
      const [l,t,r,b]=o.bbox
      const u=500+1000*(o.x-frame.x)/frame.w,v=500+1000*(o.z-frame.z)/frame.d
      assert.ok(u>=l&&u<=r&&v>=t&&v<=b,o.sourceName+' outside its original box')
      assert.ok(Math.abs(u-o.u)<30&&Math.abs(v-o.v)<30,o.sourceName)
    }
  }
  for(const {i,sourceName} of variants[0].sources){
    assert.ok(range(variants.map(v=>v.sources[i].x))/frame.w<.03,sourceName)
    assert.ok(range(variants.map(v=>v.sources[i].z))/frame.d<.03,sourceName)
  }
})

test('a sparse off-centre photo keeps its negative space and camera aspect after remix',()=>{
  for(const photoAspect of [9/16,1,4/3,1.6,2]){
    const program={title:'角落',photoAspect,objects:[['jar','小罐',775,804,979,976,0,'#aaaaaa','#ffdd33','garden','花田']]}
    const original=compile(program,1234)
    const variant=compile(remix(program,61,original.projection.geography),61)
    for(const {projection:{frame,sources:[o]}} of [original,variant]){
      assert.ok(Math.abs(frame.w/(frame.d*Math.sin(photoTilt))-photoAspect)<1e-7)
      assert.ok(Math.abs((o.x-frame.x)/frame.w-.377)<.001)
      assert.ok(Math.abs((o.z-frame.z)/frame.d-.39)<.001)
    }
  }
})

test('the navigation grid reaches a photographed object near the far edge of a portrait',async t=>{
  await R.init()
  const spec=compile({title:'南苑',photoAspect:9/16,geography:'valley',objects:[
    ['clock','钟',150,55,375,145,0,'#898790','#ffffff','beacon','东塔'],
    ['jar','罐',620,865,810,985,0,'#ee66aa','#ffffff','garden','南苑']
  ]},18)
  const target=spec.props.find(p=>p.sourceKind==='jar')
  assert.ok(target.z>10.5)
  const world=new R.World({x:0,y:-9.81,z:0}),sim=simulate(world,spec)
  t.after(()=>{sim.dispose();world.free()})
  sim.action('go',target.id)
  for(let i=0;i<900&&distanceToProp(sim.actor,target)>.65;i++)sim.step()
  assert.ok(distanceToProp(sim.actor,target)<=.65)
  assert.ok(!sim.actor.airborne)
})
