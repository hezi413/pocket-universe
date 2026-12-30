import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {build} from 'esbuild'
import {alias} from '../scripts/workshop-bundle.mjs'
import {compile} from '../src/workshop/program.js'
import {example} from '../src/workshop/example.js'
import {revise,reviseMany,setEdits} from '../src/workshop/edits.js'
import {command} from '../src/workshop/commands.js'
import ember from '../examples/workshop/ember.json' with {type:'json'}

async function loadRuntime(){
  const dir=await mkdtemp(join(tmpdir(),'workshop-runtime-'))
  const outfile=join(dir,'runtime.mjs')
  try{
    // Inspect the same component arrays and registries the actual adapter uses.
    await build({bundle:true,alias,format:'esm',target:'es2022',outfile,stdin:{
      resolveDir:process.cwd(),contents:`
        export {createRuntime} from './src/workshop/gizmo.js'
        export {getResource} from 'gizmo/core/ecs'
        export {Transform} from 'gizmo/core/components/Transform'
        export {getAllEntities} from 'bitecs'
      `
    }})
    return await import(pathToFileURL(outfile))
  }finally{
    await rm(dir,{recursive:true,force:true})
  }
}

const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-5,`${a} differs from ${b}`)

test('raising a keyboard flower leaves its head round and grows the houses above the same deck',async()=>{
  const {createRuntime}=await loadRuntime()
  const program=structuredClone(ember.program)
  program.reactions=[]
  const rt=await createRuntime(compile(program,ember.seed))
  try{
    const {spec}=rt,k=rt.records.find(r=>r.item.sourceKind==='keyboard')
    const part=name=>k.node.getObjectByName(name)
    const body=rt.ctx.rapier.world.bodies.len(),head=part('main-bloom')
    const base=part('district-houses').position.y
    const plan=command('把花变高，房子也变高',spec.props.map(o=>({...o,selected:o===k.item,selectedPart:'flower'})))
    const next=reviseMany(program,spec,plan.steps)
    setEdits(next.program,spec)
    rt.redraw(next.targets)
    rt.step();rt.sync()
    near(part('main-bloom').scale.x,head.scale.x)
    near(part('main-bloom').scale.y,head.scale.y)
    near(part('main-bloom').position.y,head.position.y*1.65)
    near(part('main-stem').scale.y,1.65)
    near(part('district-houses').scale.x,1)
    near(part('district-houses').scale.y,1.65)
    near(part('district-houses').position.y,base)
    assert.equal(body,rt.ctx.rapier.world.bodies.len())
  }finally{rt.dispose()}
})

test('edits swap only the targeted art while Rapier, task, ECS, pivot and other objects stay live',async()=>{
  const {createRuntime,Transform,getResource}=await loadRuntime()
  let program=structuredClone(ember.program)
  const rt=await createRuntime(compile(program,ember.seed))
  const {sim,spec,records,ctx}=rt
  const keyboard=records.find(r=>r.item.sourceKind==='keyboard')
  const actor=records.find(r=>r.item.type==='actor')
  const other=records.find(r=>r.item.sourceKind==='monitor')
  const flower=()=>keyboard.node.getObjectByName('main-bloom')
  const scale=flower().scale.x,base=keyboard.node.scale.x,city=other.node
  const objects=getResource(ctx,'renderObjects')
  const update=c=>{
    const old=keyboard.node,n=ctx.rapier.world.bodies.len(),time=sim.t
    program=revise(program,spec,c).program
    setEdits(program,spec)
    rt.redraw(keyboard.item)
    assert.equal(old.parent,null)
    assert.ok(objects.get(keyboard.id)===keyboard.node)
    assert.ok(city===other.node)
    near(keyboard.node.scale.x,base)
    assert.equal(ctx.rapier.world.bodies.len(),n)
    assert.equal(time,sim.t)
  }
  const tick=n=>{for(let i=0;i<n;i++){rt.step();rt.sync()}}
  try{
    sim.action('interact',spec.missions[0].from)
    for(let i=0;i<1400&&!sim.journey.cargo;i++)rt.step()
    rt.sync()
    assert.equal(sim.journey.cargo,'清泉')
    update(command('白色键盘上那朵花变的更大',spec.props))
    near(flower().scale.x,scale*1.62)
    const rain=keyboard.node.getObjectByName('reaction-flower')
    sim.action('rain');tick(115)
    assert.ok(rain.scale.x>1.52)
    sim.action('rain');tick(115)
    assert.ok(rain.scale.x<1.01)
    near(flower().scale.x,scale*1.62)
    update({op:'decorate',form:'sculpt',target:keyboard.item.id,parts:[
      ['ball',0,.5,0,.6,.6,.6,'#2266cc','still',1,'行星'],
      ['ring',0,.5,0,1.4,.05,1.4,'#5599ff','spin',1,'外环']
    ]})
    let ring
    keyboard.node.traverse(m=>{if(m.userData.part==='add1')ring=m.children[0]})
    ring.geometry.computeBoundingBox()
    const bounds=ring.geometry.boundingBox.clone().applyMatrix4(ring.matrix)
    const size=bounds.getSize(ring.scale.clone())
    assert.ok(size.y<size.x*.3&&size.z>size.x*.76)
    const attach=()=>keyboard.node.children.find(o=>o.userData.part==='extra')
    update(command('在键盘右侧增加一座深蓝色风车',spec.props))
    const right=attach().position.x
    assert.ok(right>keyboard.item.w*.25)
    update(command('把键盘的装饰放在左边',spec.props))
    near(attach().position.x,-right)
    update(command('把键盘的装饰移到顶端',spec.props))
    near(attach().position.x,0)
    assert.ok(attach().position.y>keyboard.item.h-.1)
    sim.journey.rewards.set(keyboard.item.id,'grow')
    tick(3)
    const bloom=keyboard.node.getObjectByName('reward-grow')
    assert.ok(bloom.visible)
    sim.journey.rewards.set(keyboard.item.id,'power')
    tick(3)
    assert.ok(!bloom.visible)
    assert.ok(keyboard.node.getObjectByName('reward-power').visible)
    near(flower().scale.x,scale*1.62)
    sim.resize(.55);rt.sync()
    near(Transform.sx[actor.id],.55)
    near(actor.node.scale.y,.55)
    assert.equal(sim.journey.cargo,'清泉')
  }finally{rt.dispose()}
})

test('the real Gizmo runtime can be rebuilt, stepped, synchronized and freed',async t=>{
  const {createRuntime,Transform,getResource,getAllEntities}=await loadRuntime()
  const custom={...example,route:[0,1,'custom',3.5],body:[
    ['box',0,.35,0,1.3,.68,.8,'#159ad9'],
    ['ring',.55,.9,0,.42,.16,.42,'#ee10ea','spin',4]
  ]}
  for(const program of [example,custom]){
    const runtime=await createRuntime(compile(program))
    const {ctx,sim,spec,records}=runtime
    const {resources,modules,pipeline}=ctx
    const find=id=>records.find(r=>r.item.id===id)
    const enabledBodies=()=>{
      let n=0
      ctx.rapier.world.bodies.forEach(b=>{if(b.isEnabled())n++})
      return n
    }
    function checkPose({id,node},p){
      for(const axis of ['x','y','z']){
        near(Transform[axis][id],p[axis])
        near(node.position[axis],Transform[axis][id])
      }
      near(node.quaternion.y,Math.sin((p.yaw||0)/2))
      near(node.quaternion.w,Math.cos((p.yaw||0)/2))
    }
    let geometryFreed=false,materialFreed=false
    try{
      assert.equal(sim.t,0)
      assert.ok(getResource(ctx,'simulation')===sim)
      const objects=getResource(ctx,'renderObjects')
      assert.equal(getAllEntities(ctx).length,records.length)
      for(const {id,node} of records){
        assert.ok(objects.get(id)===node)
        assert.ok(node.parent===ctx.three.worldRoot)
      }
      const dial=records.find(r=>r.item.kind==='sculpt')
      const parts=dial.node.children[0].children
      assert.deepEqual(parts.map(g=>g.children.length),dial.item.parts.map(p=>p.repeat))
      const spin=parts[dial.item.parts.findIndex(p=>p.motion==='spin')]
      const mesh=spin.children[0]
      assert.ok(spin.children.every(m=>m.isMesh&&m.geometry===mesh.geometry))
      mesh.geometry.addEventListener('dispose',()=>{geometryFreed=true})
      mesh.material.addEventListener('dispose',()=>{materialFreed=true})
      const vehicle=find('vehicle')
      if(program===custom){
        const rings=[]
        vehicle.node.traverse(m=>{if(m.material?.color?.getHexString()==='ee10ea')rings.push(m)})
        assert.equal(rings.length,4)
        assert.ok(rings.every(m=>m.geometry.type==='TorusGeometry'))
      }

      const bridge=find(spec.links[0].id),initial=enabledBodies()
      for(const visible of [false,true]){
        sim.action('bridge',bridge.item.id)
        runtime.sync()
        assert.equal(bridge.node.visible,visible)
        assert.equal(enabledBodies(),visible?initial:initial-1)
      }
      sim.action('ride')
      for(let i=0;i<240;i++)runtime.step()
      runtime.sync()
      near(sim.t,4)
      assert.ok(sim.actor.seated&&sim.vehicle.distance>0)
      checkPose(find('actor'),sim.actor)
      checkPose(vehicle,sim.vehicle)
      const original=vehicle.node
      const seated={...sim.actor},position={...sim.vehicle}
      for(const kind of ['tram','steam',program.route[2]]){
        runtime.changeShell(kind)
        assert.equal(spec.rail.kind,kind)
        assert.equal(objects.get(vehicle.id),vehicle.node)
        assert.deepEqual(sim.actor,seated)
        assert.deepEqual(sim.vehicle,position)
        checkPose(vehicle,position)
        assert.equal(enabledBodies(),initial)
      }
      assert.equal(original.parent,null)
      assert.throws(()=>runtime.changeShell('boat'))
      assert.ok(Math.abs(spin.rotation.y)>.1)

      sim.action('erupt')
      runtime.step()
      runtime.sync()
      assert.ok(sim.rocks.length>0)
      const rock=find('rock0')
      checkPose(rock,sim.rocks[0])
      near(rock.node.scale.x,sim.rocks[0].r)
      for(let i=0;i<310;i++)runtime.step()
      runtime.sync()
      assert.equal(rock.node.visible,false)
      assert.equal(enabledBodies(),initial)
    }finally{
      // Gizmo logs a pair of messages for each module it clears.
      const log=t.mock.method(console,'log',()=>{})
      try{runtime.dispose()}finally{log.mock.restore()}
    }
    assert.ok(geometryFreed&&materialFreed)
    assert.equal(resources.size,0)
    assert.equal(modules.size,0)
    assert.equal(pipeline.length,0)
  }
})
