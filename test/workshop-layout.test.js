import test from 'node:test'
import assert from 'node:assert/strict'
import studio from '../examples/workshop/studio.json' with {type:'json'}
import {layoutDesk} from '../src/workshop/desk.js'

// Baseline tests for the previous flat table placement and miniature art.
const baseline=(p,seed=1)=>({...layoutDesk(p,seed),seed,theme:p.theme})
import {command,execute} from '../src/workshop/commands.js'
import {distanceToProp} from '../src/workshop/footprint.js'
import {traces} from '../src/workshop/art-traces.js'
import {enchant} from '../src/workshop/art-magic.js'
import {deskObject} from '../src/workshop/art-objects.js'

test('tabletop image coordinates, rotations and pigments survive placement',()=>{
  const s=baseline(studio.program,studio.seed)
  const [bottle,monitor,keyboard,calc,tissue,tube,jar]=s.props
  assert.equal(s.rail,null)
  assert.equal(s.links.length,0)
  assert.equal(s.desk.surface,'wood')
  assert.ok(bottle.x<calc.x && calc.x<tube.x && tube.x<keyboard.x)
  assert.ok(monitor.z<calc.z && calc.z<tissue.z && keyboard.z<jar.z)
  assert.ok(tube.yaw>0)
  assert.equal(bottle.color,'#df2a37')
  assert.equal(jar.color,'#ff7199')
  assert.deepEqual(s.warnings,[])
  for(const p of s.props){
    assert.ok(distanceToProp(s.spawn,p)>.65)
    if(p.kind==='desk')assert.deepEqual(p.bbox,studio.program.objects[Number(p.id.slice(4))].slice(2,6))
  }
  assert.deepEqual(s,baseline(structuredClone(studio.program),studio.seed))
})

test('independent sculptures and measured objects respect geometry bounds',()=>{
  const extras=['cone','ball'].map((shape,i)=>['sculpt','小物件'+i,200+600*i,450,1,'#ffeedd',[[shape,0,1,0,1,1,1,'#ffbb88']]])
  const source={title:'桌子',objects:[['mug','杯子',420,230,620,540]],extras}
  const s=baseline(source)
  assert.deepEqual(s.props.map(o=>o.parts[0]?.kind),[undefined,'cone','ball'])
  for(const objects of [[],Array(17).fill(source.objects[0]),[[]],[['mug','杯',40,60,0,2]],[['mug','杯',0,0,Infinity,800]]]){
    assert.throws(()=>baseline({...source,objects}))
  }
})

test('short commands can use unambiguous partial item names and light a single item',()=>{
  const spec=baseline(studio.program)
  const calls=[]
  const runtime={spec,sim:{active:new Set(),actor:spec.spawn,action:(op,id)=>calls.push([op,id])},sync(){}}
  for(const q of ['去计算器','点亮水瓶','唤醒键盘'])execute(runtime,command(q,spec.props))
  assert.deepEqual(calls,[['go','prop3'],['activate','prop0'],['activate','prop2']])
  assert.equal(command('去机甲',spec.props),null)
  runtime.sim.active.add('prop0')
  execute(runtime,command('点亮水瓶',spec.props))
  assert.equal(calls.length,3)
})

test('mechanisms and the chain of light animate in place in activation order',()=>{
  const s=baseline(studio.program,studio.seed)
  const items=s.props.filter(p=>p.kind==='desk')
  const active=new Set()
  const path=traces(s)
  const dots=path.children.find(p=>p.isPoints)
  const models=items.map(p=>enchant(deskObject(p,s),p,s))
  const step=t=>{
    for(const node of [path,...models]){
      node.userData.update({t,active})
      node.updateMatrixWorld(true)
      node.traverse(m=>assert.ok(m.matrixWorld.elements.every(Number.isFinite)))
    }
  }
  step(0)
  assert.equal(dots.geometry.drawRange.count,0)
  active.add(items[2].id);active.add(items[0].id)
  step(.1)
  assert.ok(dots.geometry.drawRange.count>0)
  assert.ok(Math.abs(dots.geometry.attributes.position.getX(0)-items[2].x)<1e-4)
  active.clear()
  step(.2)
  assert.equal(dots.geometry.drawRange.count,0)
})

test('a city changes its skyline for a box, a calculator and a keyboard',()=>{
  const s=baseline(studio.program)
  const counts=['box','calculator','keyboard'].map(kind=>{
    const item={...s.props.find(o=>o.object===kind),spell:'city'}
    const model=enchant(deskObject(item,s),item,s)
    model.userData.update({t:.8,active:new Set([item.id])})
    const city=model.children.at(-2)
    return city.children.length
  })
  assert.equal(new Set(counts).size,3)
})
