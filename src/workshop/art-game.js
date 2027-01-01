// World scripts control fitted parts, lights and beams, never renderer objects.
import * as T from 'three'
import {group,halo,ring,beam,gem,light} from './art-forms.js'

// Preserve the landmark's local animation, user edits, and interaction rewards.
// This extra pivot is reconstructed from the same session after a live edit.
export function scriptParts(root,item,recolor){
  const nodes=[]
  root.traverse(n=>{if(n!==root&&n.userData.part)nodes.push(n)})
  const drives=nodes.map(o=>{
    const part=o.userData.part,key=item.id+'/'+part
    const base=o.position.clone(),p=group(o.parent,base.x,base.y,base.z)
    const stem=part==='flower'&&o.parent.getObjectByName('main-stem')
    const length=stem?.scale?.y
    p.name='script-'+part
    group(p,-base.x,-base.y,-base.z).add(o)
    let paint,h=1
    return (s,dt,blend)=>{
      const v=s.game?.looks.get(key)
      if(!v)return
      if(v.paint&&v.paint!==paint){
        paint=v.paint
        recolor(o,paint)
      }
      const factor=v.size??1
      const x=T.MathUtils.lerp(p.scale.x,factor,blend)
      h=T.MathUtils.lerp(h,v.height??1,blend)
      if(stem)stem.scale.y=h*length
      p.scale.set(x,stem?x:x*h,x)
      p.position.y=T.MathUtils.lerp(p.position.y,base.y*(stem?(v.height??1):1)+(v.lift||0),blend)
      p.rotation.y=(p.rotation.y+dt*(v.spin||0))%(2*Math.PI)
    }
  })
  const update=root.userData.update
  let last
  root.userData.update=s=>{
    const dt=last===undefined?0:Math.min(.2,Math.max(0,s.t-last)),blend=last===undefined?1:1-Math.exp(-dt*5.3)
    last=s.t
    if(s.game?.looks.size)for(const drive of drives)drive(s,dt,blend)
    update?.(s)
  }
}

// Arcs and beacons are purely visual. They follow the real objects in world
// coordinates, and do not add ray targets or navigable surfaces.
export function gameLights(parent,spec){
  const lights=group(parent),props=new Map(spec.props.map(p=>[p.id,p]))
  const badges=new Map(),lines=new Map()
  let previous
  function badge(o){
    const g=group(lights,o.x,0,o.z)
    const rim=ring(g,0,.08,0,1,.024,'#ffffff',true)
    rim.rotation.x=Math.PI/2
    rim.scale.set(o.box?o.w*.61:o.r*1.24,o.box?o.d*.61:o.r*1.24,1)
    rim.rotation.order='YXZ';rim.rotation.y=o.yaw||0
    const top=(o.h||o.r*2.2)+.45
    const orb=gem(g,0,top,0,.124,light,true)
    const lamp=halo(g,0,top,0,2.8,light,.82)
    return {g,show(hex,t){
      g.visible=true
      orb.material.color.set(hex);rim.material.color.set(hex);lamp.material.color.set(hex)
      lamp.position.y=orb.position.y=top+.104*Math.sin(t*3)
      orb.rotation.y=t;orb.scale.y=1.5;lamp.material.opacity=.67+.21*Math.sin(t*3)
    }}
  }
  function arc(a,b){
    const g=group(lights)
    const pts=[]
    const start=new T.Vector3(a.x,(a.h||a.r*2)+.42,a.z),end=new T.Vector3(b.x,(b.h||b.r*2)+.42,b.z)
    const height=Math.min(2,start.distanceTo(end)*.24)
    for(let i=0;i<=9;i++){
      const v=start.clone().lerp(end,i/9)
      v.y+=Math.sin(i*Math.PI/9)*height
      pts.push(v)
    }
    const segments=[]
    for(let i=1;i<pts.length;i++)segments.push(beam(g,pts[i-1].toArray(),pts[i].toArray(),.021,light,5,true))
    const path=new T.CatmullRomCurve3(pts),spark=gem(g,0,0,0,.115,light,true)
    const glow=halo(g,0,0,0,1.15,light,.91)
    return {g,show(hex,t){
      g.visible=true
      for(const m of segments)m.material.color.set(hex)
      path.getPointAt((t*.52)%1,spark.position)
      spark.rotation.y=t*2
      glow.material.color.set(hex);glow.position.copy(spark.position)
    }}
  }
  return s=>{
    const session=s.game
    if(session!==previous){
      for(const obj of [...badges.values(),...lines.values()])obj.g.visible=false
      previous=session
    }
    if(!session)return
    for(const [key,obj] of badges)if(!session.marks.has(key))obj.g.visible=false
    for(const [key,hex] of session.marks){
      if(!props.has(key))continue
      if(!badges.has(key))badges.set(key,badge(props.get(key)))
      badges.get(key).show(hex,s.t)
    }
    for(const [key,obj] of lines)if(!session.beams.has(key))obj.g.visible=false
    for(const [key,{a,b,color}] of session.beams){
      if(!props.has(a)||!props.has(b))continue
      if(!lines.has(key))lines.set(key,arc(props.get(a),props.get(b)))
      lines.get(key).show(color,s.t)
    }
  }
}
