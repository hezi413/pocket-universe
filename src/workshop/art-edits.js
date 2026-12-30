import * as T from 'three'
import {brass,group,halo,ink,tube} from './art-forms.js'
import {sideSlots} from './values.js'
import {triggered} from './reactions.js'
import {landmark} from './art-projection.js'
import {dimensions} from './art-district.js'
import {scriptParts} from './art-game.js'

// Color the selected assembly in place, keeping its shading and lighter details.
// Gizmo primitive meshes share geometry, but have private materials.
function recolor(root,hex,accentsOnly=false){
  const value=new T.Color(),paint=new T.Color(hex),target=new T.Color()
  const mix=()=>{
    const l=.22*value.r+.69*value.g+.09*value.b
    if(accentsOnly&&(l>.67||l<.035||Math.max(value.r,value.g,value.b)-Math.min(value.r,value.g,value.b)<.07)){
      target.copy(value)
      return
    }
    target.copy(paint).multiplyScalar(.57+.9*l).lerp(value,accentsOnly?.016:.1)
  }
  const seen=new Set()
  root.traverse(o=>{
    if(!o.isMesh||o.material.transparent)return
    const vertices=o.material.vertexColors&&o.geometry.attributes.color
    if(!vertices){
      const m=o.material
      if(!seen.has(m)){
        value.copy(m.color);mix();m.color.copy(target)
        if(m.emissiveIntensity&&m.emissive?.getHex())m.emissive.copy(target)
        seen.add(m)
      }
      return
    }
    if(o.material.isMeshBasicMaterial&&root.userData.part==='flower')return
    for(let i=0;i<vertices.count;i++){
      value.fromBufferAttribute(vertices,i);mix()
      vertices.setXYZ(i,target.r,target.g,target.b)
    }
    vertices.needsUpdate=true
  })
}

export function dress(node,core,item,spec,sculpt){
  core.userData.part='core'
  const {edits,extra}=item
  let mount,side=false
  if(extra){
    // Use a flank of a wide district before stacking another building over
    // the main landmark. A floating sculpture can occupy the air above it.
    const anchor=extra.anchor||(extra.form==='sculpt'?'top':'right')
    side=sideSlots(item)&&anchor!=='top'
    const r=Math.max(.23,Math.min(.84,side?item.w*.105:Infinity,item.box?Math.min(item.w,item.d)*.29:item.r*.59))
    const model=extra.form==='sculpt'?sculpt(extra.parts,r):landmark({...item,...extra,color:extra.color||item.color,r},spec)
    if(extra.form!=='sculpt'&&extra.color)recolor(model,extra.color,true)
    mount=new T.Group()
    mount.userData.part='extra'
    mount.add(model)
    node.add(mount)
    if(side){
      const x=item.w*.335*(anchor==='left'?-1:1)
      const y=item.h*.38
      const stand=group(node,x,0,0)
      stand.userData.pickPart='extra'
      tube(stand,0,y*.5,0,r*.91,r*1.06,y,ink,8)
      tube(stand,0,y,0,r*1.03,r*1.06,.068,brass,8)
      mount.position.set(x,y+.034,0)
    }
    const update=node.userData.update
    node.userData.update=s=>{update?.(s);model.userData.update?.(s)}
    model.userData.speed=edits?.extra?.speed??1
    // Its sub-parts belong to this decoration, not to the original model.
    model.traverse(o=>{
      if(o.userData.part?.startsWith('piece'))o.userData.part='add'+o.userData.part.slice(5)
      else delete o.userData.part
    })
  }
  if(edits)node.traverse(o=>{
    const part=o.userData.part,edit=edits[part]
    if(!edit)return
    if(/^(piece|add)\d+$/.test(part)){
      for(const mesh of o.children)mesh.scale.multiplyScalar(edit.scale)
      o.userData.speed=edit.speed
    }else{
      o.scale.multiplyScalar(edit.scale)
      o.userData.scale=edit.scale
      if(part!=='extra'&&part!=='houses')core.userData.speed=edit.speed
    }
    if(edit.height&&edit.height!==1){
      if(part==='flower'){
        // Lengthen the stem and lift the bloom with it. Do not stretch petals.
        o.parent.getObjectByName('main-stem').scale.y=edit.height
        o.position.y*=edit.height
      }else o.scale.y*=edit.height
    }
    if(edit.color)recolor(o,edit.color)
  })
  // Measure after edits. A newly grown flower should not swallow the new
  // accessory or make all of its parts impossible to pick.
  if(mount&&!side)mount.position.y=Math.max(item.h||0,dimensions(core).height)+(extra.form==='sculpt'?.42:-.016)
  if(spec.game)scriptParts(node,item,recolor)
  if(item.reactions)react(node,core,item)
}

// Insert a pivot at the model's existing attachment. Keep the animated child
// in its own frame so a rule, a saved size edit and a mission reward compose.
function react(node,core,item){
  const pivots=[]
  node.traverse(o=>{
    if(o.userData.part&&item.reactions.some(r=>r.part===o.userData.part))pivots.push(o)
  })
  const drives=pivots.map(o=>{
    const base=o.position.clone(),p=group(o.parent,base.x,base.y,base.z)
    p.name='reaction-'+o.userData.part
    group(p,-base.x,-base.y,-base.z).add(o)
    const rules=item.reactions.filter(r=>r.part===o.userData.part)
    const glow=rules.some(r=>r.mode==='glow')&&halo(p,0,o===core ? .75 : 0,0,2.65,'#ffdd83')
    // Independent primitive rows have their own animation clocks. An effect
    // on one spinning ring must not freeze every other part on the landmark.
    const clock=/^(add|piece)\d+$/.test(o.userData.part)?o:o.userData.part==='extra'?o.children[0]:core
    const baseSpeed=clock.userData.speed??1
    return (s,dt)=>{
      let scale=1,speed=1,float=0,lit=false,spin=false
      for(const r of rules){
        if(!triggered(r,s))continue
        switch(r.mode){
          case 'grow':scale=1.53;break
          case 'shrink':scale=.59;break
          case 'fast':speed=2.68;break
          case 'freeze':speed=0;break
          case 'float':float=.53+Math.sin(2.4*s.t)*.19;break
          case 'spin':spin=true;break
          case 'pulse':scale=1.15+.23*Math.sin(s.t*3.53);break
          case 'glow':lit=true;break
        }
      }
      if(glow){
        glow.visible=lit
        glow.material.opacity=.85+Math.sin(s.t*4)*.149
      }
      const ease=1-Math.exp(-dt*6.5)
      p.scale.setScalar(T.MathUtils.lerp(p.scale.x,scale,ease))
      p.position.y=T.MathUtils.lerp(p.position.y,base.y+float,ease)
      if(spin)p.rotation.y=(p.rotation.y+dt*1.57)%(2*Math.PI)
      else p.rotation.y=T.MathUtils.lerp(p.rotation.y>Math.PI?p.rotation.y-2*Math.PI:p.rotation.y,0,ease)
      if(clock!==core)clock.userData.speed=Math.min(6,baseSpeed*speed)
      return clock===core?speed:1
    }
  })
  const update=node.userData.update,baseSpeed=core.userData.speed??1
  let last=0
  node.userData.update=s=>{
    const dt=Math.min(.2,Math.max(0,s.t-last))
    last=s.t
    let speed=baseSpeed
    for(const drive of drives)speed*=drive(s,dt)
    core.userData.speed=Math.min(6,speed)
    update?.(s)
  }
}
