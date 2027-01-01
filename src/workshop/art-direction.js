import * as T from 'three'
import {random,tint,gem,place,box,beam} from './art-forms.js'

export function soil(spec,fallback) {
  if(!spec.palette)return fallback
  const [sky,,stone,,glow]=spec.palette
  return [stone,tint(stone,sky,.45),tint(stone,sky,.74),glow]
}

// Only modify the private vertex buffers of baked geometry. Gizmo primitives
// can share their geometry across landmarks and even across running worlds.
export function grade(node,item,spec){
  const {theme,palette}=spec
  if(!palette||!['link','rail','land','prop','vehicle'].includes(item.type))return
  const [night,,soil,,glow]=palette
  const dark=new T.Color(night),metal=new T.Color(soil),light=new T.Color(glow)
  const c=new T.Color(),grey=new T.Color()
  const ash=theme==='ash',neon=theme==='neon'
  const land=item.type==='land'
  const warm=new T.Color('#ffc390')
  const amount=land ? .12 : ash ? .27 : neon ? .52 : .32
  const painted=new Set()
  node.traverse(o=>{
    if(!o.isMesh||o.material.transparent)return
    const lit=o.material.isMeshBasicMaterial
    const paint=()=>{
      const value=.23*c.r+.67*c.g+.1*c.b
      if(lit){
        c.lerp(light,ash ? .36 : .58).multiplyScalar(.84+.27*value)
      }else if(!land){
        grey.setRGB(value,value,value)
        c.lerp(grey,ash ? .21 : .22).lerp(metal,amount*.56)
        c.lerp(dark,amount*.46)
        if(ash&&value>.63)c.lerp(warm,.17)
        if(neon&&value>.48)c.lerp(light,.18)
      }else c.lerp(metal,amount)
    }
    const attr=o.material.vertexColors&&o.geometry.attributes.color
    if(!attr){
      if(painted.has(o.material))return
      painted.add(o.material)
      c.copy(o.material.color);paint();o.material.color.copy(c)
      return
    }
    for(let i=0;i<attr.count;i++){
      c.fromBufferAttribute(attr,i)
      paint()
      attr.setXYZ(i,c.r,c.g,c.b)
    }
    attr.needsUpdate=true
  })
}

export function flecks(g,size,{theme,palette,seed}){
  if(!palette)return
  const ash=theme==='ash',neon=theme==='neon',rand=random(seed^718),count=ash?240:146
  const geo=ash?new T.TetrahedronGeometry(.038):new T.OctahedronGeometry(.029)
  const mat=new T.MeshBasicMaterial({color:palette[4],transparent:true,opacity:.88,depthWrite:false})
  const field=place(g,new T.InstancedMesh(geo,mat,count)),pose=new T.Object3D()
  field.frustumCulled=false
  const points=Array.from({length:count},()=>[rand()*2-1,rand()*2-1,rand(),rand()])
  return s=>{
    for(let i=0;i<count;i++){
      const [a,b,j,v]=points[i],u=(s.t*(.097+.14*j)+v)%1
      const angle=s.t*2.03+i
      const scale=(.42+v)*Math.min(1,8*u,6*(1-u))
      pose.position.set(a*size.w+Math.sin(angle)*.38+u*(ash?1.43:.2),(neon?1-u:u)*7.5,b*size.d+Math.cos(angle)*.19)
      pose.rotation.set(angle*.15,angle,ash?-.62:0)
      pose.scale.set(scale,scale*(ash?2:neon?3:1),scale)
      pose.updateMatrix()
      field.setMatrixAt(i,pose.matrix)
    }
    field.instanceMatrix.needsUpdate=true
  }
}

// Scorched fault lines and buried service lights stay below the walker's feet.
export function surfaceDetail(group,spec,rand,margin,targets,dist,area,edges){
  if(!spec.palette)return
  const [dark,,base,,glow]=spec.palette
  const ash=spec.theme==='ash',neon=spec.theme==='neon'
  if(!ash&&!neon)return
  for(let i=0;i<Math.min(60,area*.16);i++){
    const e=edges[Math.floor(rand()*edges.length)]
    const m=.2+rand()*.73,t=(rand()-.5)*e.length
    let x=(e.x+t*e.u)*m,z=(e.z+t*e.v)*m
    const yaw=rand()*Math.PI
    for(let j=0;j<3+rand()*5;j++){
      const u=neon?(j%3?0:Math.PI/2):yaw+rand()*1.53-.78
      const step=.22+rand()*.37
      const nx=x+step*Math.cos(u),nz=z+step*Math.sin(u)
      if(margin({x:nx,z:nz})<.27||targets.some(o=>dist({x:nx,z:nz},o)<.3))break
      const scratch=box(group,(x+nx)/2,.011,(z+nz)/2,step+.03,.007,.064,dark)
      scratch.rotation.y=-u
      if(neon||rand()<.7){
        const glowLine=box(group,(x+nx)/2,.016,(z+nz)/2,step,.004,.026,neon?glow:'#ff6939',0,true)
        glowLine.rotation.y=-u
      }
      x=nx;z=nz
    }
  }
  if(!ash)return
  for(const e of edges){
    if(e.length<.32||rand()>.32)continue
    const x=e.x+e.v*.07,z=e.z-e.u*.07
    const ht=.15+rand()*.4
    gem(group,x,.02,z,.18,tint(base,dark,.43)).scale.y=.6
    for(const k of [-1,1]){
      const a=x+.081*k*e.u,b=z+.081*k*e.v
      beam(group,[a,0,b],[a+.064,ht,b],.021,dark,4)
    }
  }
}
