import test from 'node:test'
import assert from 'node:assert/strict'
import {Box3,Vector3} from 'three'
import {cliff,crossing,ghostCrossing} from '../src/workshop/art-cliffs.js'
import {atmosphere} from '../src/workshop/art-sea.js'

const land={x:-3,z:2,yaw:.32,color:'#8f794b',outline:[[-6,.2],[-2,-.7],[.6,2],[-1,4.3],[-5,4.6]]}
const link={a:{x:-.25,z:2},b:{x:4,z:4.5},width:1.42,color:'#eaa057'}
const world={theme:'forest',seed:243,lands:[land],links:[link],water:-1.35}
const sky={...world,projection:{geography:'sky'}}
function finite(root){
  root.updateMatrixWorld(true)
  root.traverse(o=>{
    assert.ok(o.matrixWorld.elements.every(Number.isFinite))
    if(o.isMesh)for(const a of Object.values(o.geometry.attributes))assert.ok(a.array.every(Number.isFinite))
  })
}

test('tilted cliffs retain the exact hull at walking height, with a tapered sky underside',()=>{
  for(const motif of ['ridge','atoll','mesa','book']){
    const root=cliff({...land,motif},sky)
    finite(root)
    const p=root.children.find(n=>n.isMesh).geometry.attributes.position
    let tip=0
    const rim=[]
    for(let i=0;i<p.count;i++){
      if(!p.getY(i))rim.push([land.x+p.getX(i),land.z+p.getZ(i)])
      if(p.getY(i)<-2.46&&Math.hypot(p.getX(i),p.getZ(i))<.001)tip++
    }
    for(const [x,z] of land.outline)assert.ok(rim.some(([u,v])=>Math.hypot(x-u,z-v)<.0001))
    assert.ok(tip>=land.outline.length)
  }
})

test('pencil and star crossings follow the simulated span and width, including very short bridges',()=>{
  for(const pencil of [true,false])for(const b of [link.b,{x:-.54,z:2.21}]){
    const root=crossing({...link,b,pencil},sky)
    finite(root)
    const len=Math.hypot(link.a.x-b.x,link.a.z-b.z)
    for(const [sign,end] of [[-1,link.a],[1,b]]){
      const point=root.localToWorld(new Vector3(sign*len/2,0,0))
      assert.ok(Math.hypot(point.x-end.x,point.z-end.z)<1e-6)
    }
    root.position.set(0,0,0)
    root.rotation.set(0,0,0)
    const bounds=new Box3().setFromObject(root,true)
    assert.ok(bounds.max.z>=link.width*.499&&bounds.min.z<=-link.width*.499)
    assert.ok(Math.abs(bounds.max.x-len/2)<.06&&Math.abs(bounds.min.x+len/2)<.06)
  }
})

test('ghost bridge light guides move without moving the construction anchors',()=>{
  const preview=ghostCrossing(link)
  const pose=t=>{
    preview.userData.update({t})
    finite(preview)
    return preview.children.map(o=>o.position.toArray())
  }
  const start=pose(0),next=pose(.81)
  assert.deepEqual(next[0],start[0])
  assert.notDeepEqual(next,start)
  assert.deepEqual(pose(.81),next)
})

test('sky water appears only during the rising tide and vanishes when it recedes',()=>{
  const sea=atmosphere(world),aerial=atmosphere(sky)
  assert.deepEqual(sea.userData.extents,aerial.userData.extents)
  const render=(scene,t,water,rain)=>{
    scene.userData.update({t,water,rain})
    finite(scene)
    const boundary=[]
    scene.traverseVisible(o=>{
      if(o.material?.uniforms?.veil)boundary.push(o)
    })
    return boundary
  }
  assert.equal(render(sea,0,-1.35,false).length,2)
  assert.equal(render(aerial,0,-1.35,false).length,0)
  const ramp=render(aerial,1,-1,true)
  assert.equal(ramp.length,2)
  assert.ok(Math.abs(ramp[0].material.uniforms.veil.value-.5)<.001)
  const high=render(aerial,3,.25,true)
  assert.equal(high[0].position.y,.25)
  assert.ok(high[0].material.uniforms.veil.value<1&&high[0].material.uniforms.veil.value>.5)
  assert.equal(high[0].material.uniforms.rain.value,1)
  assert.equal(render(aerial,7,-1.35,false).length,0)
})

test('the compass follows the measured source beside the center of a shared plateau',()=>{
  const item={...land,id:'shore',sourceName:'侧放的书',motif:'book'}
  const source={id:item.id,x:item.x+.56,z:item.z-.81,sourceYaw:-.16}
  const spec={...world,projection:{geography:'rift',sources:[source]}}
  const root=cliff(item,spec)
  let center=false
  root.traverse(o=>{
    if(!o.isMesh)return
    const p=o.geometry.attributes.position
    for(let i=0;i<p.count;i++){
      if(Math.hypot(item.x+p.getX(i)-source.x,item.z+p.getZ(i)-source.z)<.0001)center=true
    }
  })
  assert.ok(center)
})

test('the rune court rotates with the observed keyboard and stays walkable',()=>{
  const item={...land,id:'court',motif:'ridge'}
  const source={id:'court',object:'keyboard',color:'#333344',size:260,x:item.x,z:item.z}
  function tiles(sourceYaw){
    const spec={...world,projection:{sources:[{...source,sourceYaw}]}}
    const root=cliff(item,spec),points=[]
    finite(root)
    root.traverse(o=>{
      if(!o.isMesh)return
      const pos=o.geometry.attributes.position
      for(let i=0;i<pos.count;i++)if(Math.abs(pos.getY(i)-.0415)<1e-6){
        const x=pos.getX(i),z=pos.getZ(i)
        points.push([x,z])
      }
    })
    assert.ok(points.length>50)
    const span=k=>Math.max(...points.map(p=>p[k]))-Math.min(...points.map(p=>p[k]))
    return span(0)/span(1)
  }
  assert.ok(tiles(0)>1.5)
  assert.ok(tiles(Math.PI/2)<.75)
})

test('walkable relief follows the oriented photograph, including across shared land',()=>{
  const item={...land,id:'table',x:3,z:-2,outline:[[-5,-9],[11,-9],[11,5],[-5,5]]}
  const o={type:'land',id:'table',x:4,z:-1,yaw:-.63,sourceYaw:.27,w:6.7,d:2.1,color:'#e4c699'}
  const counts=new Set()
  for(const object of ['keyboard','tissue','book','box','monitor','jar']){
    const source={...o,object,round:object==='jar'}
    const spec={...world,links:[],projection:{sources:[source]}}
    const node=cliff(item,spec).getObjectByName('inlay')
    finite(node)
    const a=node.geometry.attributes.position
    const xs=[],zs=[]
    for(let i=0;i<a.count;i++){
      const x=a.getX(i)+item.x-o.x,z=a.getZ(i)+item.z-o.z
      const c=Math.cos(o.yaw),s=Math.sin(o.yaw)
      xs.push(x*c-z*s)
      zs.push(x*s+z*c)
      assert.ok(a.getY(i)>0&&a.getY(i)<.08)
    }
    assert.ok(Math.abs(Math.max(...xs)-Math.min(...xs)-o.w)<1e-5)
    assert.ok(Math.abs(Math.max(...zs)-Math.min(...zs)-o.d)<1e-5)
    counts.add(a.count)
  }
  assert.ok(counts.size>=5)
})

test('the relief stops at the shoreline and skirts oriented buildings and round towers',()=>{
  const item={...land,id:'shore',x:0,z:0,outline:[[-4,-3],[4,-3],[4,3],[-4,3]]}
  const source={type:'land',id:'shore',x:.2,z:0,object:'tissue',w:12,d:5,yaw:.37}
  const box={id:'tower',land:'shore',x:1.3,z:-.2,box:true,w:2,d:.73,yaw:.69,r:.31}
  const tower={land:'shore',x:-1.4,z:.1,r:.87}
  const spec={...world,links:[],props:[box,tower],projection:{sources:[source]}}
  const node=cliff(item,spec).getObjectByName('inlay')
  finite(node)
  const a=node.geometry.attributes.position
  assert.ok(a.count>54)
  for(let i=0;i<a.count;i+=3){
    const point=j=>new Vector3().fromBufferAttribute(a,i+j)
    const vertices=[point(0),point(1),point(2)]
    for(const {x,z} of vertices.concat(point(0).add(point(1)).add(point(2)).multiplyScalar(1/3))){
      assert.ok(Math.abs(x)<3.85&&Math.abs(z)<2.85)
      assert.ok(Math.hypot(x-tower.x,z-tower.z)>tower.r+.08)
      const u=x-box.x,v=z-box.z,c=Math.cos(box.yaw),s=Math.sin(box.yaw)
      assert.ok(Math.abs(u*c-v*s)>box.w/2+.08||Math.abs(u*s+v*c)>box.d/2+.08)
    }
  }
})
