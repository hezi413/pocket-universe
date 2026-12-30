import * as T from 'three'
import {group,gem,orb,tube,box,ring,bake,random,halo,light,brass,pi,tau} from './art-forms.js'
import {distanceToProp} from './footprint.js'

// The little trails follow the measured objects rather than a fixed set of
// roads. They live in the atmosphere and have no collision or picking surface.
export function traces(spec){
  const root=group(),still=group(root),items=spec.props.filter(o=>o.kind==='desk')
  const rand=random(spec.seed),plants=['forest','sakura'].includes(spec.theme)
  const snowy=spec.theme==='snow'
  const colors=plants?['#f1a8c9','#ffcb60','#e8ffac']:snowy?['#91def7','#61b0eb',light]:[brass,'#72ffea','#fff1c9']
  // A tiny local habitat around each object. Leave the middle of paths open.
  for(const item of items){
    const n=Math.round((item.w+item.d)*1.9)
    const origin=rand()*tau
    for(let j=0;j<n;j++){
      const angle=origin+Math.floor(j/4)*2.39+rand()*.92
      const u=Math.cos(angle),v=Math.sin(angle)
      const half=item.round?item.r:Math.min(item.w/Math.abs(u),item.d/Math.abs(v))*.5
      const offset=half+.18+rand()*.32
      const x=item.x+offset*Math.cos(angle-item.yaw),z=item.z+offset*Math.sin(angle-item.yaw)
      if(Math.abs(x)>11||Math.abs(z)>7||spec.rail&&z>4.24||spec.props.some(p=>p!==item&&distanceToProp({x,z},p)<.28))continue
      const c=colors[j%3],p=group(still,x,.015,z)
      const r=.046+rand()*.086
      if(plants){
        tube(p,0,r,0,.017,.022,r*2,'#51af74',6)
        for(let k=0;k<3;k++){
          const a=k*tau/3+j
          gem(p,.072*Math.cos(a),.06,.072*Math.sin(a),r,'#7ac664').scale.y=.6
        }
        if(j%2===0)orb(p,0,r*2,0,r*.8,c)
      }else if(snowy){
        tube(p,0,r,0,.006,r,r*3,c,5).rotation.z=(rand()-.5)*.63
      }else if(spec.theme==='desert'){
        gem(p,0,r*.27,0,r,c).scale.set(1.5,.64,1)
      }else{
        const arm=box(p,0,.007,0,r*2,.016,r*.52,c,.008,true)
        arm.rotation.y=angle
        box(p,0,.008,0,r*.52,.016,r*2,c,.008,true).rotation.y=angle
        if(j%5===0)ring(p,0,.01,0,r*1.48,.014,brass).rotation.x=pi/2
      }
    }
  }
  if(still.children.length)bake(still)
  const lookup=new Map(items.map(o=>[o.id,o]))
  const beads=35, attr=new T.BufferAttribute(new Float32Array(3*beads*items.length),3)
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',attr)
  const path=new T.Points(geometry,new T.PointsMaterial({color:light,size:2.6,transparent:true,opacity:.78,sizeAttenuation:false,depthWrite:false}))
  path.frustumCulled=false
  root.add(path)
  const couriers=items.map(()=>{
    const p=group(root)
    gem(p,0,0,0,.105,'#fffda5',true)
    halo(p,0,0,0,.85,brass,.75)
    return p
  })
  root.userData.update=s=>{
    const chain=[...s.active].map(id=>lookup.get(id)).filter(Boolean)
    if(chain.length===items.length&&chain.length>2)chain.push(chain[0])
    let count=0
    for(const [i,p] of couriers.entries()){
      const a=chain[i],b=chain[i+1]
      p.visible=!!b
      if(!b)continue
      const arc=Math.min(2.35,Math.hypot(a.x-b.x,a.z-b.z)*.21)
      const at=(u,fn)=>fn(a.x+(b.x-a.x)*u,.24+a.h+(b.h-a.h)*u+4*u*(1-u)*arc,a.z+(b.z-a.z)*u)
      at((s.t*.33+i*.19)%1,(x,y,z)=>p.position.set(x,y,z))
      for(let j=0;j<beads;j++)at(j/beads,(x,y,z)=>attr.setXYZ(count++,x,y,z))
    }
    geometry.setDrawRange(0,count)
    attr.needsUpdate=true
  }
  return root
}
