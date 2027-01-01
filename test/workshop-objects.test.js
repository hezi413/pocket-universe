import test from 'node:test'
import assert from 'node:assert/strict'
import {Box3,Vector3} from 'three'
import {deskObject} from '../src/workshop/art-objects.js'
import {layoutDesk,objectTypes} from '../src/workshop/desk.js'

function make(object){
  const spec=layoutDesk({objects:[[object,object,250,200,725,750,32]]},7)
  const item=spec.props[0]
  return {item,root:deskObject(item,spec)}
}

test('desk miniatures match the tabletop footprints before rotation and rest at y=0',()=>{
  for(const kind of objectTypes){
    if(kind==='custom')continue // Gizmo assembles this one from the scene program.
    const {item,root}=make(kind)
    assert.equal(root.rotation.y,item.yaw,kind)
    root.rotation.y=0
    const box=new Box3().setFromObject(root,true)
    const expected=new Vector3(item.w,item.h,item.d)
    assert.ok(box.getSize(new Vector3()).distanceTo(expected)<1e-5,kind)
    assert.ok(box.getCenter(new Vector3()).distanceTo(new Vector3(0,item.h/2,0))<1e-5,kind)
    let meshes=0
    root.traverse(node=>{
      if(!node.isMesh)return
      meshes++
      for(const attribute of Object.values(node.geometry.attributes)){
        assert.ok(attribute.array.every(Number.isFinite),kind)
      }
    })
    assert.ok(meshes>0&&meshes<=4,kind)
  }
})

test('desk animations are deterministic and react to their own object id',()=>{
  for(const kind of ['tissue','lamp','figure','clock']){
    const {item,root}=make(kind)
    function at(t,id){
      root.userData.update({t,active:new Set([id])})
      root.updateMatrixWorld(true)
      const data=[]
      root.traverse(node=>{
        data.push(...node.matrixWorld.elements)
        if(node.material)data.push(...node.material.color.toArray())
      })
      assert.ok(data.every(Number.isFinite),kind)
      return data
    }
    const initial=at(.8,'other')
    const animated=at(kind==='clock'?3:.8,item.id)
    assert.notDeepEqual(animated,initial,kind)
    assert.deepEqual(at(.8,'other'),initial,kind)
  }
})

test('custom rows without valid parts use their names, then the measured aspect ratio',()=>{
  const cases=[
    ['白色钢笔','pen'],['红色小机器人','figure'],['橙色小猫咪','figure','kitten'],
    ['彩色笔筒','mug','pencils'],['猫咪马克杯','mug'],['铅笔盒','box'],
    ['笔记本电脑','laptop'],['笔记本','book']
  ]
  const objects=cases.map(([name],i)=>['custom',name,60+i%4*226,111+Math.floor(i/4)*444,
    160+i%4*226,221+Math.floor(i/4)*444,0,'#ef8533','#ffe7ce','orbit',i===1?[['invalid']]:[]])
  const world=layoutDesk({objects},2)
  const silhouettes=new Set()
  for(const [i,item] of world.props.entries()){
    const [name,object,variant]=cases[i]
    assert.deepEqual([item.name,item.object,item.variant],[name,object,variant])
    assert.equal(item.color,'#ef8533')
    if(i>=4)continue
    const root=deskObject(item,world)
    const size=new Box3().setFromObject(root,true).getSize(new Vector3())
    assert.ok(size.distanceTo(new Vector3(item.w,item.h,item.d))<1e-5)
    let vertices=0
    root.traverse(o=>{if(o.isMesh)vertices+=o.geometry.attributes.position.count})
    silhouettes.add(vertices)
  }
  assert.equal(silhouettes.size,4)
  const shapes=[[250,36],[110,390],[150,160]].map(([w,h])=>
    layoutDesk({objects:[['custom','未知零件',260,217,260+w,217+h]]},2).props[0].object)
  assert.equal(new Set(shapes).size,3)
})

test('explicit types and valid custom parts override the fallback, including flat parts',()=>{
  const part=['ball',0,.5,0,1,1,1,'#aa5533']
  const objects=[
    ['custom','蓝色咖啡杯',50,50,150,190,0,null,null,'pulse',[part]],
    ['custom','橙色小猫咪',450,50,640,170,0,null,null,'orbit',part],
    ['box','红色钢笔',785,620,915,780]
  ]
  const {props}=layoutDesk({objects},3)
  assert.deepEqual(props.map(o=>o.geometryKind),['custom','custom','box'])
  assert.deepEqual(props.map(o=>o.object),['mug','figure','box'])
  assert.equal(props[0].round,true)
  for(const item of props.slice(0,2)){
    assert.equal(item.parts[0].kind,'ball')
    assert.equal(item.parts[0].color,'#aa5533')
    assert.equal(item.variant,undefined)
  }
})

test('animal figures and tissue boxes have distinctive silhouettes without changing model categories',()=>{
  const spec=layoutDesk({objects:[
    ['figure','小狐狸玩偶',100,50,200,200],
    ['figure','猫咪玩偶',300,50,400,200],
    ['box','米黄纸巾盒',500,50,600,200]
  ]},8)
  assert.deepEqual(spec.props.map(o=>o.variant),['fox','kitten','tissue'])
  for(const item of spec.props){
    const size=new Box3().setFromObject(deskObject(item,spec),true).getSize(new Vector3())
    assert.ok(size.distanceTo(new Vector3(item.w,item.h,item.d))<1e-5)
  }
})
