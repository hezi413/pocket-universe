import test from 'node:test'
import assert from 'node:assert/strict'
import {Box3,Vector3} from 'three'
import {landmark} from '../src/workshop/art-projection.js'
import {district} from '../src/workshop/art-district.js'
import {model} from '../src/workshop/art.js'

const spec={seed:22,theme:'forest'}
const cases=[
  ['keyboard','citadel',7.4,2.55,1.9],
  ['monitor','observatory',9.2,1.8,3.5],
  ['calculator','forge',3.4,1.4,1.6],
  ['tissue','grove',3.4,2.2,1.8],
  ['book','shrine',2.8,4.5,1.5],
  ['tube','mill',4.9,.64,1.2],
  ['pen','beacon',.48,3.2,1.16],
  ['box','volcano',1.65,1.2,1.36],
  ['phone','garden',.8,1.7,.66]
]

function build([sourceKind,form,w,d,h]){
  const item={type:'prop',id:'a',kind:form==='volcano'?'volcano':'landmark',
    w,d,h,box:true,form,sourceKind,r:Math.min(w,d)*.43,color:'#fca836',accent:'#eee5c8'}
  const core=form==='volcano'?model(item,spec):landmark(item,spec)
  return {core,root:district(item,spec,core)}
}

// Measure transformed vertices instead of oversized axis-aligned local bounds.
function inspect(root){
  const bounds=new Box3(),p=new Vector3()
  root.updateMatrixWorld(true)
  root.traverse(o=>{
    if(!o.isMesh||o.material.transparent||o.isInstancedMesh)return
    const pos=o.geometry.attributes.position
    for(let i=0;i<pos.count;i++){
      p.fromBufferAttribute(pos,i).applyMatrix4(o.matrixWorld)
      bounds.expandByPoint(p)
    }
  })
  return bounds
}

test('compact square keypads still provide a real group of houses for vertical edits',()=>{
  for(const kind of ['keyboard','calculator','phone','laptop']){
    const {root}=build([kind,'garden',1.23,1.2,1.72])
    const houses=root.getObjectByName('district-houses')
    const before=inspect(houses)
    assert.ok(!before.isEmpty())
    houses.scale.y=2
    const after=inspect(houses)
    assert.ok(Math.abs(after.min.y-before.min.y)<1e-6)
    assert.ok(after.max.y>before.max.y)
  }
})
test('district silhouettes conform to their local solid without deforming the original landmark',()=>{
  for(const c of cases){
    const [name,,w,d,h]=c
    const {root,core}=build(c)
    assert.equal(core.scale.x,core.scale.y)
    assert.equal(core.scale.z,core.scale.y)
    const staticParts=root.children[0].children
    assert.ok(staticParts.length<=2)
    assert.ok(staticParts.reduce((n,m)=>n+m.geometry.attributes.position.count/3,0)<10000)
    for(const t of [0,.6,1.7,3.4]){
      root.userData.update({t,active:new Set(['a']),eruptions:{}})
      const {min,max}=inspect(root)
      assert.ok(Math.abs(min.y)<.00001,name+' touches ground')
      assert.ok(min.x>=-w*.5-.00001&&max.x<=w*.5+.00001,name+' width '+[min.x,max.x,w])
      assert.ok(min.z>=-d*.5-.00001&&max.z<=d*.5+.00001,name+' depth '+[min.z,max.z,d])
      assert.ok(max.x-min.x>=.97*w&&max.z-min.z>=.97*d,name+' footprint')
      assert.ok(max.y>=.78*h&&max.y<1.22*h,name+' height '+[max.y,h])
    }
  }
})

test('the surviving moving parts receive the simulation time and activation',()=>{
  const pose=active=>{
    const {root,core}=build(cases[5])
    root.userData.update({t:.7,active})
    root.updateMatrixWorld(true)
    const result=[]
    core.traverse(o=>{if(o.isMesh)result.push(...o.matrixWorld.elements)})
    return result
  }
  const first=pose(new Set())
  assert.deepEqual(first,pose(new Set()))
  assert.notDeepEqual(first,pose(new Set(['a'])))
})
