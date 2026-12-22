import * as T from 'three'
import {group,makeBot,shape} from './art.js'
import {clamp} from './physics.js'

export const kinds=['walk','jump','bridge']
const colors={walk:'#ff776e',jump:'#ffcd53',bridge:'#55faee'}

// Fixed pools keep editing the layout cheap, even with several futures on screen.
function trace(scene,kind){
  const root=group(scene)
  const ghost=makeBot(root)
  const pigment=new T.Color(colors[kind])
  const material=new T.MeshBasicMaterial({color:pigment,transparent:true,opacity:.7,depthWrite:false})
  const visor=material.clone();visor.color.multiplyScalar(.24)
  const eyes=material.clone();eyes.color.set('#fff');eyes.opacity=.95
  ghost.base.traverse(o=>{
    if(!o.isMesh)return
    o.castShadow=o.receiveShadow=false
    o.material=o.material.isMeshBasicMaterial?eyes:o.material.color.g<.15?visor:material
  })
  ghost.base.scale.setScalar(.52)
  const dots=new T.InstancedMesh(new T.SphereGeometry(1,8,6),material,90)
  dots.frustumCulled=false;root.add(dots)
  const point=new T.Object3D()
  const marker=group(root)
  for(let s of [-1,1])shape(marker,new T.BoxGeometry(.29,.065,.06),material,0,0,0,true).rotation.z=s*Math.PI/4
  let samples=[]
  function update(run){
    samples=run?.samples??[]
    dots.count=0;marker.visible=false
    let previous
    for(const p of samples){
      if(p.y< -1.96||dots.count>=90)break
      if(previous && Math.hypot(p.x-previous.x,p.y-previous.y,p.z-previous.z)<.125)continue
      point.position.set(p.x,p.y+.145,p.z)
      point.scale.setScalar(.035)
      point.updateMatrix();dots.setMatrixAt(dots.count++,point.matrix)
      previous=p
    }
    dots.instanceMatrix.needsUpdate=true
    if(previous&&!run.ok){marker.position.copy(point.position);marker.visible=true}
  }
  function draw(clock,enabled,focus,running){
    root.visible=enabled&&samples.length>0&&(!focus||kind===focus)
    if(!root.visible)return
    const u=(clock*.285+{walk:.33,jump:.22,bridge:.24}[kind])%1
    const i=Math.floor(u*(samples.length-1)),p=samples[i],q=samples[i+1]
    const alpha=clamp(Math.min(u,1-u)*10)*clamp((p.y+2)*2)
    ghost.base.visible=!running&&alpha>.1&&Math.hypot(p.x-samples[0].x,p.z-samples[0].z)>.87
    material.opacity=focus?.96:.78
    ghost.base.position.set(p.x,p.y+.13,p.z).lerp(new T.Vector3(q.x,q.y+.13,q.z),u*(samples.length-1)-i)
    ghost.base.rotation.z=p.y<0?-Math.min(1.1,-p.y):0
    ghost.move(clock,p.grounded?1:0,p.direction-.45,false)
  }
  return {update,draw}
}
export function predictions(scene){
  const paths=kinds.map(k=>trace(scene,k))
  return {
    update(plan){paths.forEach((p,i)=>p.update(plan[kinds[i]]))},
    draw(t,enabled,focus,running){paths.forEach(p=>p.draw(t,enabled,focus,running))}
  }
}
