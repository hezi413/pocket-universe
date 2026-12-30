import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {landmark} from '../src/workshop/art-projection.js'

const forms=['spire','citadel','observatory','grove','shrine','mill','forge','beacon','garden','crystal','guardian','arch']
const spec={seed:77,theme:'forest'}
const item={id:'source',r:1.22,color:'#ffa034',accent:'#403754',x:2,z:-3}

function inspect(node){
  const pt=new Vector3()
  let low=Infinity,high=-Infinity,reach=0,draws=0,triangles=0
  node.updateMatrixWorld(true)
  node.traverse(m=>{
    if(!m.isMesh||m.material.transparent)return
    const pos=m.geometry.attributes.position
    draws++
    triangles+=pos.count/3
    for(let i=0;i<pos.count;i++){
      pt.fromBufferAttribute(pos,i).applyMatrix4(m.matrixWorld)
      low=Math.min(low,pt.y)
      high=Math.max(high,pt.y)
      if(pt.y<=1)reach=Math.max(reach,Math.hypot(pt.x,pt.z))
    }
  })
  return {low,high,reach,triangles,draws}
}
test('fantasy landmarks sit on the terrain, leave room for walkers and have distinct meshes',()=>{
  const totals=new Set()
  for(const form of forms){
    const node=landmark({...item,form},spec)
    for(const t of [0,.25,.7,1.8,2.3]){
      node.userData.update({t,active:new Set([item.id])})
      const {low,high,reach,triangles,draws}=inspect(node)
      assert.ok(Math.abs(low)<.01,form+' base '+low)
      assert.ok(high>1&&high<5.6,form+' height '+high)
      assert.ok(reach<=item.r+.003,form+' radius '+reach)
      assert.ok(draws<=16&&triangles<12000,form)
      totals.add(triangles)
    }
  }
  assert.equal(totals.size,forms.length)
})

test('each landmark has a moving part with a visible activation response',()=>{
  function pose(form,id){
    const node=landmark({...item,form},spec)
    node.userData.update({t:1.141,active:new Set([id])})
    node.updateMatrixWorld(true)
    const matrices=[]
    node.traverse(m=>{
      if(m.isMesh&&!m.material.transparent)matrices.push(...m.matrixWorld.elements)
    })
    assert.ok(matrices.every(Number.isFinite))
    return matrices
  }
  for(const form of forms){
    const lit=pose(form,item.id)
    assert.notDeepEqual(lit,pose(form,'another'),form)
    assert.deepEqual(lit,pose(form,item.id),form)
  }
})
