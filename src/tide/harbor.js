import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import {batch,box,group,put,tube} from '../art.js'
import {clamp,dist,local,mix} from './map.js'
import {district,paving} from './district.js'
import {wildlife} from './wildlife.js'
import cafe from './harbor/01_CoralCafe.glb'
import mint from './harbor/02_MintHouse.glb'
import saffron from './harbor/03_SaffronHouse.glb'
import tower from './harbor/04_Lighthouse.glb'
import quay from './harbor/05_Quay.glb'
import arch from './harbor/06_ArchBridge.glb'
import steps from './harbor/07_Steps.glb'
import jetty from './harbor/08_Jetty.glb'
import lamp from './harbor/09_StreetLamp.glb'
import tree from './harbor/10_Cypress.glb'
import pot from './harbor/11_FlowerPot.glb'
import boat from './harbor/12_Daysailer.glb'
import bollard from './harbor/13_Bollard.glb'
import ring from './harbor/14_LifeRing.glb'
import buoy from './harbor/15_Buoy.glb'

// Local, texture-free GLBs. Bake each prop once, then share the baked geometry.
export async function loadHarbor(){
  const loader=new GLTFLoader()
  const models={cafe,mint,saffron,tower,quay,arch,steps,jetty,lamp,tree,pot,boat,bollard,ring,buoy}
  await Promise.all(Object.entries(models).map(async ([key,data])=>{
    const {scene}=await loader.parseAsync(data.buffer,'')
    batch(scene)
    models[key]=scene.children.find(o=>o.isMesh)
  }))
  // Reuse the authored façades, recolouring only stucco and roof vertices.
  function repaint(key,source,colors){
    const mesh=models[source].clone()
    mesh.geometry=mesh.geometry.clone()
    const rgb=mesh.geometry.attributes.color,c=new T.Color()
    for(let i=0;i<rgb.count;i++){
      const next=colors[c.fromBufferAttribute(rgb,i).getHexString()]
      if(next){c.set(next);rgb.setXYZ(i,c.r,c.g,c.b)}
    }
    models[key]=mesh
  }
  repaint('rose','mint',{'6ab9af':'#eb8068','376175':'#903e39'})
  repaint('blue','saffron',{'f6b243':'#6998bc','b5452c':'#385770'})
  return (root,key,x,y,z,size=1,yaw=0)=>{
    const mesh=put(root,models[key].clone(),x,y,z)
    mesh.scale.setScalar(size)
    mesh.rotation.y=yaw
    return mesh
  }
}

function waterfront(root,side,prop){
  const island=group(root),town=group(island)
  const cover=side<0?'#146b72':'#31577b'
  const binding=group(island)
  const depth=side<0?.84:1.19
  // The book's top face is the actual walking plane, with a stone quay below.
  box(binding,0,-depth/2,0,4.93,depth-.12,3.91,'#f2dbb0',.06)
  for(let i=1;i<9;i++)
    box(binding,0,-depth*i/9,0,4.95,.015,3.93,i%3?'#dbbb90':'#fff4d1')
  for(const y of [-.107,-depth+.05])box(binding,0,y,0,5.08,.135,4.07,cover,.05)
  box(binding,side*2.43,-depth/2,0,.26,depth,4.04,cover,.12)
  box(binding,0,-.037,0,5,.074,4,'#efdbb9',.036)
  // Graduations run down the bookmark so rising water remains legible.
  const ribbonX=side*1.46
  box(binding,ribbonX,-.79,2.048,.32,1.56,.038,'#d94732')
  for(let i=1;i<=14;i++)
    box(binding,ribbonX,-i*.1,2.072,i%5?.095:.225,.03,.012,'#fff4d5')
  batch(binding)
  paving(town,side)
  const base=prop(island,'quay',0,-depth-1.35,0)
  base.scale.set(1.22,1,.965)
  const add=(key,x,z,size,yaw)=>prop(town,key,x,0,z,size,yaw)
  if(side<0){
    add('mint',-1.61,-1.12,.695)
    add('cafe',-.198,-1.11,.682)
    add('tree',-2.12,.017,.78)
    add('tree',-1.76,.362,.48)
    add('pot',-.965,-.145,.91)
    add('pot',.553,-.14,.8)
    add('pot',.412,1.646,.72)
    add('lamp',-2.081,1.485,.79)
    prop(island,'steps',-.59,-1.35,2.89).scale.z=.74
    prop(island,'jetty',-.59,-1.35,4.20,.746)
  }else{
    add('tower',-.264,-1.102,.798)
    add('saffron',1.272,-1.099,.793,-.06)
    add('tree',2.127,.19,.903)
    add('tree',1.763,.605,.596)
    add('pot',.601,-.284,.872)
    add('pot',1.127,1.498,.82)
    add('lamp',2.09,1.48,.79)
  }
  for(const x of [-1.96,1.95])add('bollard',x,1.827,.93)
  prop(island,'ring',side*.559,-depth+.098,2.085,.87)
  // Start at the inner edge and work out towards the waterfront.
  const buildings=town.children.map(mesh=>({
    mesh,size:mesh.scale.x,start:.83+(side>0?.06:0)+.085*Math.abs(mesh.position.x)+.05*mesh.position.z
  }))
  return {island,buildings}
}

// Adapt the arch to both slopes of the simulated ridge, including custom photos.
// The original Blender mesh spans x = ±1.62 with its deck at y = 1.35.
function stoneArch(parent,path,prop){
  const arch=prop(parent,'arch',0,0,0)
  // The long deck and handrails have vertices only at their ends. Split each
  // crossing triangle at the crest before bending, so the posts stay attached.
  const source=arch.geometry.attributes
  const pos=[],colors=[]
  for(let i=0;i<source.position.count;i+=3){
    const tri=[0,1,2].map(k=>new T.Vector3().fromBufferAttribute(source.position,i+k))
    const emit=points=>{
      for(let k=1;k<points.length-1;k++){
        for(const v of [points[0],points[k],points[k+1]]){
          pos.push(v.x,v.y,v.z)
          colors.push(source.color.getX(i),source.color.getY(i),source.color.getZ(i))
        }
      }
    }
    if(tri.every(v=>v.x>=0)||tri.every(v=>v.x<=0)){emit(tri);continue}
    for(const sign of [-1,1]){
      const half=[]
      tri.forEach((v,k)=>{
        const w=tri[(k+1)%3]
        if(v.x*sign>=0)half.push(v)
        if(v.x*w.x<0)half.push(v.clone().lerp(w,v.x/(v.x-w.x)))
      })
      emit(half)
    }
  }
  arch.geometry=new T.BufferGeometry()
  arch.geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  arch.geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  arch.userData.ridgePart=true
  const vertices=arch.geometry.attributes.position
  for(let i=0;i<vertices.count;i++){
    const u=vertices.getX(i)/1.62,y=vertices.getY(i),z=vertices.getZ(i)
    const p=mix(path[2],path[u<0?1:3],Math.abs(u))
    vertices.setXYZ(i,p.x,p.y+(y-1.35)*(y<1.35?2.42:.88),p.z+z*.84)
  }
  arch.geometry.computeVertexNormals()
  arch.geometry.computeBoundingSphere()
}

export function ridge(parent,path,prop){
  const g=group(parent)
  for(const [a,b] of [[path[0],path[1]],[path[4],path[3]]]){
    const len=dist(a,b),slope=Math.atan2(b.y-a.y,len)
    const n=Math.ceil(len/.245)
    for(let i=0;i<n;i++){
      const p=mix(a,b,(i+.5)/n)
      const plank=box(g,p.x,p.y-.071,p.z,.88,.138,Math.hypot(len,b.y-a.y)/n+.004,
        ['#e5b279','#db9e66','#ebbe8b'][i%3])
      plank.rotation.x=slope
      if(i%3===0){
        for(const sign of [-1,1]){
          const x=p.x+.398*sign
          tube(g,x,p.y-1.01,p.z,.049,.075,2.61,'#735543',8)
          tube(g,x,p.y+.288,p.z,.062,.061,.061,'#f5ead3',8)
        }
      }
    }
    // Terraced basalt outcrops sit outside the path, below the deck.
    const side=Math.sign(b.x)
    for(const [dx,dz,r,top] of [[.14,0,.89,-.1],[.87,-.27,.754,-.35],[1.27,.23,.6,-.79],[.46,.667,.633,-.7]]){
      const x=b.x+side*dx,z=b.z+dz,h=b.y+top
      const cliff=tube(g,x,(h-1.72)/2,z,r,1.23*r,h+1.72,'#809698',7)
      cliff.rotation.y=dx
      tube(g,x,h-.053,z,r*1.014,r*1.065,.16,'#90b572',7).rotation.y=dx
    }
  }
  batch(g)
  const rockwork=g.children.find(o=>o.isMesh)
  rockwork.userData.ridgePart=true
  stoneArch(g,path,prop)
  for(const p of [path[1],path[3]]){
    prop(g,'tree',p.x+Math.sign(p.x)*.91,p.y-.35,p.z-.31,.605)
    prop(g,'lamp',p.x,p.y,p.z-.486,.654)
  }
  return g
}

export function harbor(world,prop){
  const banks=[waterfront(world,-1,prop),waterfront(world,1,prop)]
  const districts=[district(world,-1,prop),district(world,1,prop)]
  const harborLife=wildlife(world,prop)
  const sail=prop(world,'boat',0,0,0,1.02,.31)
  const markers=[[-2.1,3.79],[2.01,4.18],[2.36,4.63],[-2.46,3.32]].map(([x,z])=>
    prop(world,'buoy',x,0,z,.84))
  let bridge,last
  function layout(m,t){
    if(last===m.L)return
    last=m.L
    banks.forEach(({island},i)=>{
      const b=i?m.R:m.L
      island.position.copy(b);island.rotation.y=-b.a
    })
    if(bridge){
      // Only the merged rockwork and deformed arch are private geometries.
      for(const o of bridge.children)if(o.userData.ridgePart){
        o.geometry.dispose()
        if(o===bridge.children[0])o.material.dispose()
      }
      bridge.removeFromParent()
    }
    bridge=ridge(world,t.ridge,prop)
    const p=local(m.R,-.3,4.21)
    sail.position.set(p.x,0,p.z)
  }
  let forming=false
  function update(m,water,time,stage,elapsed){
    harborLife(m,water,time,elapsed)
    banks.forEach(({island,buildings},i)=>{
      districts[i](i?m.R:m.L,time,stage,elapsed)
      island.position.y=(i?m.R:m.L).y+stage.books[i].lift
      if(forming||Number.isFinite(elapsed))for(const {mesh,size,start} of buildings){
        const u=clamp((elapsed-start)/.43,0,1)
        mesh.visible=u>0
        mesh.scale.setScalar(size*(1-(1-u)**3+.095*Math.sin(Math.PI*u)**2))
      }
    })
    forming=Number.isFinite(elapsed)
    // Lift the deck and its railings together from the waterline.
    bridge.position.y=water*(1-stage.bridge)
    bridge.scale.y=stage.bridge
    bridge.visible=stage.bridge>0
    sail.visible=stage.bridge>0
    sail.scale.setScalar(1.02*stage.bridge)
    sail.position.y=water+.025*Math.sin(1.9*time)
    sail.rotation.z=.038*Math.sin(1.65*time)
    sail.rotation.x=.048*Math.sin(1.25*time)
    markers.forEach((o,i)=>{
      o.visible=stage.bridge>0
      o.scale.setScalar(.84*stage.bridge)
      o.position.y=water+.028*Math.sin(2.1*time+2*i)
      o.rotation.z=.107*Math.sin(time*1.71+i)
    })
  }
  return {layout,update}
}
