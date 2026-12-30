import * as T from 'three'
import {group,put,box} from '../art.js'
import {biped,ROBOT_SCALE} from './biped.js'
import {clamp} from './map.js'
import {endTime,forecastAt,forecastClock} from './forecast.js'

function waterLens(parent){
  const mat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    uniforms:{opacity:{value:1}},
    vertexShader:`
      varying vec2 v;
      void main(){
        v=position.xy;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 v;
      uniform float opacity;
      void main(){
        float r=length(v);
        float edge=smoothstep(.983,.992,r)*step(.26,fract(atan(v.y,v.x)*9.55));
        float band=1.-smoothstep(.012,.055,abs(fract(v.y*10.+.5)-.5));
        vec3 c=mix(vec3(.085,.55,.87),vec3(.87,1.,1.),edge);
        gl_FragColor=vec4(c,opacity*(.28+.13*band+.56*edge));
      }`
  })
  const plane=put(parent,new T.Mesh(new T.CircleGeometry(1,120),mat))
  plane.rotation.x=-Math.PI/2
  plane.renderOrder=1
  // A small world-space tag keeps the projected plane distinct from the sea.
  const canvas=document.createElement('canvas')
  canvas.width=384;canvas.height=72
  const ctx=canvas.getContext('2d'),texture=new T.CanvasTexture(canvas)
  texture.colorSpace=T.SRGBColorSpace
  const tag=put(parent,new T.Sprite(new T.SpriteMaterial({map:texture,transparent:true,depthWrite:false,depthTest:false})))
  const footer=document.querySelector('footer')
  tag.renderOrder=5
  let last=''
  return (s,land,frame,cam)=>{
    const opacity=frame?frame.alpha*clamp((frame.level-s.water)/.22,0,1):0
    tag.visible=plane.visible=opacity>.01
    if(!plane.visible)return
    const center=land.mid
    plane.position.set(center.x,frame.level,center.z)
    plane.scale.set(Math.min(5.2,(s.map.R.x-s.map.L.x)*.52),2.12,1)
    mat.uniforms.opacity.value=opacity
    const pixels=Math.min(167,innerWidth*.4)
    const size=(cam.top-cam.bottom)/innerHeight*pixels
    tag.scale.set(size,size*72/384,1)
    tag.position.set(center.x,frame.level+.02,center.z+2.16+size*.17)
    // Keep the tide readout above the controls when the camera tilts or zooms.
    const edge=footer.getBoundingClientRect().top-8-pixels*36/384
    tag.position.project(cam)
    const xLimit=1-(pixels+16)/innerWidth
    tag.position.x=clamp(tag.position.x,-xLimit,xLimit)
    tag.position.y=Math.max(tag.position.y,1-2*edge/innerHeight)
    tag.position.unproject(cam)
    tag.material.opacity=opacity
    const text='预测 +'+frame.ahead.toFixed(1)+'s  ·  水位 '+frame.level.toFixed(2)
    if(last===text)return
    last=text
    ctx.clearRect(0,0,384,72)
    ctx.fillStyle='#123e59';ctx.strokeStyle='#9af5ff';ctx.lineWidth=3
    ctx.beginPath();ctx.roundRect(3,3,378,66,32);ctx.fill();ctx.stroke()
    ctx.fillStyle='white';ctx.font='bold 26px "Microsoft YaHei", sans-serif'
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(text,192,37)
    texture.needsUpdate=true
  }
}

function trace(parent){
  const root=group(parent)
  const mat=new T.MeshBasicMaterial({transparent:true,depthWrite:false})
  const pts=put(root,new T.InstancedMesh(new T.IcosahedronGeometry(1,1),mat,280))
  pts.frustumCulled=false;pts.renderOrder=2
  const bot=biped(root,true)
  const shade=new T.MeshBasicMaterial({transparent:true,depthWrite:false})
  bot.base.traverse(o=>{
    if(!o.isMesh)return
    o.castShadow=o.receiveShadow=false
    o.material=shade;o.renderOrder=3
  })
  const marker=group(root)
  for(const sign of [-1,1]){
    const bar=box(marker,0,0,0,.37,.075,.072,mat,0,true)
    bar.rotation.z=sign*.785;bar.renderOrder=4
  }
  const wave=put(root,new T.Mesh(new T.RingGeometry(.88,1,36),mat))
  wave.rotation.x=-Math.PI/2;wave.renderOrder=4
  const dot=new T.Object3D()
  let cached
  return (route,primary,frame,focus,hideGhost)=>{
    root.visible=!!route
    if(!route)return
    if(cached!==route){
      cached=route
      mat.color.set(primary?'#37f6ec':route.ok?'#ffcb3d':'#ff534b')
      shade.color.copy(mat.color)
      pts.count=0
      const end=endTime(route),n=Math.ceil(end*40)
      for(let j=0;j<=n&&pts.count<280;j++){
        const {point}=forecastAt(route,end*j/Math.max(1,n))
        if(pts.count&&j<n&&dot.position.distanceTo(point)<.165)continue
        dot.position.copy(point)
        dot.scale.setScalar(primary?.062:.043)
        dot.updateMatrix();dot.matrix.elements[13]+=.17
        pts.setMatrixAt(pts.count++,dot.matrix)
      }
      pts.instanceMatrix.needsUpdate=true
    }
    const {point,leg,done,failed}=forecastAt(route,frame.time)
    const elapsed=(frame.time-endTime(route))/frame.speed+frame.hold
    mat.opacity=(focus||primary?.98:.73)*(failed?1-.65*clamp(elapsed,0,1):1)
    marker.visible=failed
    wave.visible=failed&&elapsed<.65
    if(failed){
      marker.position.copy(point);marker.position.y+=.26
      marker.scale.setScalar(1+.4*Math.sin(Math.PI*clamp(elapsed/.48,0,1)))
      wave.position.copy(point);wave.position.y+=.085
      wave.scale.setScalar(.19+.9*elapsed)
    }
    const fade=failed?clamp(1-elapsed/.54,0,1):1
    bot.base.visible=!hideGhost&&fade>.01
    if(!bot.base.visible)return
    bot.base.position.copy(point);bot.base.position.y+=.155
    const ghostScale = ROBOT_SCALE * (focus ? 1 : .8)
    bot.base.scale.setScalar(ghostScale * (.55 + .45 * fade))
    shade.opacity=(primary||focus?.56:.4)*frame.alpha*fade
    const jump=leg.kind==='jump'&&!done
    bot.move(frame.time,done||jump||leg.kind==='sail'?0:1,Math.atan2(leg.b.x-leg.a.x,leg.b.z-leg.a.z),jump,failed)
  }
}

export function traces(parent){
  const lens=waterLens(parent),pool=[]
  let plan,filter,start
  return (s,ui,t,land,cam)=>{
    const visible=!ui.home&&!ui.birth&&ui.preview&&!ui.draft&&!ui.draw&&
      !s.pending&&s.plan&&(s.active||ui.filter||!s.plan.chosen)
    const routes=visible?s.plan.options.filter(r=>r.legs.length&&(r.ok||r.risk)&&
      (!ui.filter||r.kind===ui.filter)):[]
    if(plan!==s.plan||filter!==ui.filter){
      plan=s.plan;filter=ui.filter;start=t
    }
    const frame=routes.length?forecastClock(s,routes,t-start):null
    const compare=ui.paused||filter||s.clock<ui.slowUntil||!plan?.chosen
    lens(s,land,compare&&s.rate>0?frame:null,cam)
    while(pool.length<routes.length)pool.push(trace(parent))
    // Merge coincident ghosts on a shared approach. Never hide the chosen one.
    const occupied=[]
    pool.forEach((paint,i)=>{
      const r=routes[i],primary=r&&r===plan.chosen
      let hide=!primary&&!compare
      if(r&&!hide){
        const {point}=forecastAt(r,frame.time)
        hide=occupied.some(p=>p.distanceTo(point)<.39)
        if(!hide)occupied.push(new T.Vector3().copy(point))
      }
      paint(r,primary,frame,!!filter,hide)
    })
  }
}
