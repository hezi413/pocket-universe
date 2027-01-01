import * as T from 'three'
import {paintSky} from '../art.js'
import {paintVariant,paintHorizon} from './art-sky.js'
import {photoTilt} from './projection.js'
import {gapToSegment} from './footprint.js'

// Use the same orthographic camera as the scene, including its vertical UI
// offset. The photo spans the ground plane, not the bounding box of the sea.
function registration(camera){
  const $=id=>document.getElementById(id)
  const root=$('registration'),button=$('trace'),photo=$('underlay'),pins=$('pins')
  let active=false,frame,labels,timer
  const opacity=()=>{photo.style.opacity=$('blend').value/100}
  $('blend').oninput=opacity
  function close(){
    clearTimeout(timer)
    active=false
    button.setAttribute('aria-pressed','false')
    root.hidden=$('blendRow').hidden=photo.hidden=true
  }
  function load(projection,jpeg){
    close()
    pins.replaceChildren()
    photo.removeAttribute('src')
    button.hidden=!projection
    if(!projection)return
    frame=projection.frame
    labels=projection.sources.slice().sort((a,b)=>b.size-a.size).map(o=>{
      const el=document.createElement('span')
      el.textContent=o.sourceName
      pins.append(el)
      return {o,el}
    })
    if(jpeg){
      photo.src='data:image/jpeg;base64,'+jpeg
      root.hidden=false
      timer=setTimeout(close,6500)
    }
  }
  function open(){
    clearTimeout(timer)
    active=true
    button.setAttribute('aria-pressed','true')
    root.hidden=false
    photo.hidden=$('blendRow').hidden=!photo.hasAttribute('src')
    opacity()
  }
  const point=new T.Vector3()
  function draw(w,h){
    if(root.hidden)return
    const project=(x,z)=>{
      point.set(x,0,z).project(camera)
      return [(point.x+1)*w/2,(1-point.y)*h/2]
    }
    if(!photo.hidden){
      const [l,t]=project(frame.x-frame.w/2,frame.z-frame.d/2)
      const [r,b]=project(frame.x+frame.w/2,frame.z+frame.d/2)
      Object.assign(photo.style,{left:l+'px',top:t+'px',width:r-l+'px',height:b-t+'px'})
    }
    const occupied=[]
    for(const {o,el} of labels){
      const [x,y]=project(o.x,o.z)
      const half=o.sourceName.length*(w<980?5:6)+10
      el.hidden=(!active&&occupied.length>=5)||occupied.some(p=>Math.abs(p.y-y)<31&&Math.abs(p.x-x)<p.half+half+4)
      if(el.hidden)continue
      el.style.left=x+'px'
      el.style.top=y+'px'
      occupied.push({x,y,half})
    }
  }
  return {load,open,close,draw,get active(){return active}}
}

export function viewport(canvas,sky,onPick,onHover){
  const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance'})
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFSoftShadowMap
  const camera=new T.OrthographicCamera(-10,10,10,-10,.1,140)
  const overlay=registration(camera)
  const pointer=new T.Vector2(),ray=new T.Raycaster()
  const ground=new T.Plane(new T.Vector3(0,1,0),0)
  const focus=new T.Vector3(),aim=new T.Vector3()
  let rt,angle,tilt,zoom,follow,drag,sun,light,rim,path,dots,span,last=0,foreground=[]
  function reset(){
    overlay.close()
    angle=rt?.spec.projection||rt?.spec.room?.plant ? 0 : .11
    tilt=rt?.spec.room ? .76 : rt?.spec.projection ? photoTilt : .55
    zoom=1;follow=false
  }
  function backdrop(w,h){
    if(w>0&&h>0&&!(rt&&paintHorizon(sky,w,h,rt.spec))&&!paintVariant(sky,w,h,rt?.spec.theme,rt?.spec.seed))paintSky(sky,w,h)
  }
  function resize(){
    const {width:w,height:h}=canvas.getBoundingClientRect()
    renderer.setPixelRatio(Math.min(devicePixelRatio,1.8,2240/w))
    renderer.setSize(w,h,false)
    backdrop(Math.ceil(w),Math.ceil(h))
  }
  new ResizeObserver(resize).observe(canvas)
  function refresh(){
    for(const prop of foreground){
      if(prop.alpha>=1)continue
      prop.node.userData.faded=false
      for(const mat of prop.materials){
        mat.opacity=1;mat.transparent=false;mat.depthWrite=true;mat.needsUpdate=true
      }
    }
    foreground=rt.records.filter(o=>o.item.type==='prop').map(({item,node})=>{
      const materials=new Set()
      node.traverse(o=>{if(o.isMesh&&!o.material.transparent)materials.add(o.material)})
      return {item,node,materials,height:item.h||new T.Box3().setFromObject(node).max.y,alpha:1}
    })
    backdrop(canvas.clientWidth,canvas.clientHeight)
    const {theme,palette}=rt.spec
    light.color.set(theme==='ash'?0xe1e0ff:0xfff4ee)
    light.groundColor.set(palette?.[3]||0xb7bdfe)
    sun.color.set(theme==='ash'?0xffd698:theme==='abyss'?0x80eeff:0xffe6c6)
    rim.color.set(palette?.[1]||0x93bfff)
    rim.intensity=theme==='ash'?1.26:palette?1.91:.86
  }
  function load(runtime,jpeg,restore){
    if(rt){
      path.geometry.dispose();path.material.dispose();sun.shadow.dispose()
      rt.scene.remove(light,sun,rim,path)
      rt.ctx.three.camera=null
      rt.ctx.three.renderer=null
    }
    rt=runtime
    reset()
    if(restore)({angle,tilt,zoom,follow}=restore)
    overlay.load(rt.spec.projection,jpeg)
    const {scene,extents:b}=rt
    rt.ctx.three.renderer=renderer
    rt.ctx.three.camera=camera
    light=new T.HemisphereLight()
    sun=new T.DirectionalLight()
    sun.position.set(-10,16,8)
    sun.castShadow=true
    Object.assign(sun.shadow.camera,{near:.1,far:50,left:-18,right:18,top:17,bottom:-17})
    sun.shadow.camera.updateProjectionMatrix()
    sun.shadow.mapSize.set(1536,1536)
    sun.shadow.normalBias=.024
    sun.shadow.bias=-.00018
    rim=new T.DirectionalLight()
    rim.position.set(3,2,-7)
    scene.add(light,sun,rim)
    refresh()
    dots=new T.BufferAttribute(new Float32Array(256*3),3)
    const geometry=new T.BufferGeometry()
    geometry.setAttribute('position',dots)
    path=new T.Points(geometry,new T.PointsMaterial({color:0xfff6ab,size:4,sizeAttenuation:false,depthTest:true}))
    path.frustumCulled=false
    scene.add(path)
    if(follow)focus.set(rt.sim.actor.x,rt.sim.actor.y+.55,rt.sim.actor.z)
    else focus.set(b.x,rt.spec.room ? 1.08 : rt.spec.projection ? .52 : .2,b.z)
    span=null
    draw(0)
  }
  // Orthographic cameras have parallel sight lines. Fade any landmark that
  // falls between the camera and the rider, including the moving cab and nose.
  function reveal(s,sa,ca,slope,dt){
    const targets=[s.actor]
    if(s.actor.seated){
      const v=s.vehicle
      targets.push({...v,y:.64},{x:v.x+Math.cos(v.yaw),z:v.z-Math.sin(v.yaw),y:.64})
    }
    for(const prop of foreground){
      const {item:p}=prop
      // Trace the sight line from the actor up to the top of the actual
      // footprint. A long, thin city shouldn't fade several metres away.
      const blocks=(follow||p.sourceKind&&p.h>4)&&targets.some(t=>{
        const run=(prop.height-t.y-.18)/slope
        if(run<=0||(p.x-t.x)*sa+(p.z-t.z)*ca<=0)return false
        return gapToSegment(p,{a:t,b:{x:t.x+run*sa,z:t.z+run*ca}})<.18
      })
      const desired=blocks ? (follow ? .10 : .32) : 1
      if(prop.alpha===desired)continue
      const delta=dt*6
      prop.alpha+=T.MathUtils.clamp(desired-prop.alpha,-delta,delta)
      prop.node.userData.faded=prop.alpha<.48
      for(const mat of prop.materials){
        const transparent=prop.alpha<1
        if(mat.transparent!==transparent){
          mat.transparent=transparent;mat.depthWrite=!transparent;mat.needsUpdate=true
        }
        mat.opacity=prop.alpha
      }
    }
  }
  function trail(s){
    let n=0,p=s.actor
    for(const dest of s.path){
      const len=Math.hypot(dest.x-p.x,dest.z-p.z)
      for(let d=.06;d<len&&n<dots.count;d+=.21){
        const u=d/len
        dots.setXYZ(n++,p.x+u*(dest.x-p.x),Math.max(.08,s.water+.04),p.z+u*(dest.z-p.z))
      }
      p=dest
    }
    dots.needsUpdate=true
    path.geometry.setDrawRange(0,n)
  }
  function draw(t){
    if(!rt)return
    const {scene,extents:b,sim:s}=rt
    const dt=Math.max(0,Math.min(.1,t-last));last=t
    const w=canvas.clientWidth,h=canvas.clientHeight,ar=w/h,small=w<690
    const ca=Math.cos(angle),sa=Math.sin(angle)
    const elev=tilt
    const spanOf=Math.hypot
    const side=spanOf(b.w*ca,b.d*sa),depth=spanOf(b.d*ca,b.w*sa)
    const usable=1-Math.min(.52,(small?271:222)/h)
    const desired=(follow?Math.max(5.7,9/ar):
      Math.max((side*2.2)/ar,(depth*2.03*Math.sin(elev)+3.65*Math.cos(elev))/usable))/zoom
    const ease=1-Math.exp(-6*dt)
    span=span==null?desired:span+(desired-span)*ease
    if(follow)aim.set(s.actor.x,s.actor.y+.55,s.actor.z)
    else{
      aim.set(b.x,rt.spec.room ? 1.08 : rt.spec.projection ? .52 : .10,b.z)
      // Zoom into the item being edited, even on the far edge of the desk.
      // Keep the original photo registration at overview scale.
      if(zoom>1&&s.selected&&!rt.spec.room){
        const prop=foreground.find(p=>p.item.id===s.selected)
        if(prop){
          const weight=T.MathUtils.smoothstep(zoom,1,2.1)
          aim.x+=(prop.item.x-aim.x)*weight
          aim.z+=(prop.item.z-aim.z)*weight
          aim.y+=(prop.height*.47-aim.y)*weight
        }
      }
    }
    focus.lerp(aim,ease)
    camera.position.set(sa*Math.cos(elev),Math.sin(elev),ca*Math.cos(elev)).multiplyScalar(55).add(focus)
    camera.lookAt(focus)
    const ratio=.5-Math.min(.095,(small?49:35)/h)
    Object.assign(camera,{left:-span*ar/2,right:span*ar/2,top:span*ratio,bottom:span*(ratio-1)})
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    sun.intensity=s.rain?1.03:2.12
    light.intensity=(s.rain?1.22:1.85)*(rt.spec.palette ? .74 : 1)
    sky.style.filter=s.rain?'saturate(.65) brightness(.72)':''
    reveal(s,sa,ca,Math.tan(elev),dt)
    trail(s)
    renderer.render(scene,camera)
    overlay.draw(w,h)
  }
  function pick(e){
    const b=canvas.getBoundingClientRect()
    pointer.set(2*(e.clientX-b.x)/b.width-1,1-2*(e.clientY-b.y)/b.height)
    ray.setFromCamera(pointer,camera)
    const hit=ray.intersectObjects(rt.records.filter(({node,item})=>node.visible&&!node.userData.faded&&!['rock','atmosphere'].includes(item.type)).map(r=>r.node))[0]
    let target=hit?.object
    let part
    while(target&&!target.userData.item){
      part??=target.userData.part||target.userData.pickPart
      target=target.parent
    }
    const p=ray.ray.intersectPlane(ground,new T.Vector3())
    return [target?.userData.item,p&&{x:p.x,z:p.z},part]
  }
  canvas.onpointerdown=e=>{
    if(!rt)return
    canvas.setPointerCapture(e.pointerId)
    drag={x:e.clientX,y:e.clientY,angle,tilt,moved:false}
  }
  canvas.onpointermove=e=>{
    if(!rt)return
    if(drag){
      const x=e.clientX-drag.x,y=e.clientY-drag.y
      if(Math.hypot(x,y)>4)drag.moved=true
      if(drag.moved){
        overlay.close()
        angle=drag.angle-x*.008
        tilt=T.MathUtils.clamp(drag.tilt+y*.005,.27,1.42)
        onHover(null)
      }
    }else if(e.pointerType==='mouse')onHover(pick(e)[0],e.clientX,e.clientY)
  }
  canvas.onpointerup=e=>{
    if(drag&&!drag.moved)onPick(...pick(e))
    drag=null
  }
  canvas.onpointercancel=()=>drag=null
  canvas.onpointerleave=()=>onHover(null)
  function magnify(k){overlay.close();zoom=T.MathUtils.clamp(zoom*k,.73,3.8)}
  function compare(){
    if(overlay.active)return overlay.close()
    reset()
    span=null
    focus.set(rt.extents.x,.52,rt.extents.z)
    overlay.open()
  }
  canvas.onwheel=e=>{e.preventDefault();magnify(Math.exp(-e.deltaY*.001))}
  resize()
  function direction(x,z){
    return [x*Math.cos(angle)+z*Math.sin(angle),z*Math.cos(angle)-x*Math.sin(angle)]
  }
  return {load,draw,reset,magnify,compare,refresh,direction,snapshot:()=>({angle,tilt,zoom,follow}),get follow(){return follow},track(){overlay.close();follow=!follow;zoom=1}}
}
