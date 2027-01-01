import test from 'node:test'
import assert from 'node:assert/strict'
import {Box3} from 'three'
import {tableAtmosphere,tableGround} from '../src/workshop/art-table.js'

const spec={desk:{surface:'wood',color:'#bc804d'},theme:'forest',seed:82}

test('each desk finish has a distinct surface on the same solid, level tabletop',()=>{
  const samples=[]
  for(const surface of ['wood','paper','glass','mat']){
    const root=tableGround({...spec,desk:{...spec.desk,surface}})
    const {min,max}=new Box3().setFromObject(root)
    assert.deepEqual([min.x,max.x,min.z,max.z],[-11.5,11.5,-7.5,7.5])
    assert.ok(min.y<-.5&&Math.abs(max.y)<1e-6)
    const table=root.children.find(n=>n.material?.map)
    assert.ok(table.receiveShadow)
    const {data}=table.material.map.image
    const sample=Array.from({length:100},(_,i)=>data[4*i*1103])
    assert.ok(new Set(sample).size>1)
    for(const earlier of samples)assert.notDeepEqual(sample,earlier)
    samples.push(sample)
  }
})

test('the sky effects and shallow film follow the simulation clock and water level',()=>{
  const g=tableAtmosphere(spec)
  assert.deepEqual(g.userData.extents,{x:0,z:0,w:11.5,d:7.5})
  const film=g.children.find(o=>o.isMesh),rain=g.children.find(o=>o.isLineSegments)
  const dry={t:0,water:-1.35,rain:false}
  g.userData.update(dry)
  assert.ok(!film.visible&&!rain.visible)
  const wet={t:1,water:.25,rain:true}
  g.userData.update(wet)
  assert.ok(film.visible&&rain.visible)
  assert.equal(new Box3().setFromObject(film).max.y,wet.water)
  const drops=rain.geometry.attributes.position.array,frame=drops.slice()
  assert.ok(drops.every(Number.isFinite))
  g.userData.update({...wet,t:2})
  assert.notDeepEqual(drops,frame)
  g.userData.update(wet)
  assert.deepEqual(drops,frame)
  g.userData.update(dry)
  assert.ok(!film.visible&&!rain.visible)
})
