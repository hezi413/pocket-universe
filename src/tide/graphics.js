import * as T from 'three'
import {paintSky,put,shape,box,group,tube,ball,aura,makePencil,makeBot,book,batch} from '../art.js'
import {terrain,dist,lerp,clamp,mix,local} from './map.js'
import {position} from './sim.js'
const PI=Math.PI
function cabin(root){
  const g=group(root)
  box(g,0,.34,0,1.1,.68,.86,'#ffc071',.04)
  box(g,0,.33,.441,.29,.6,.04,'#833d3e',.02)
  for(const s of [-1,1]){
    box(g,.351*s,.41,.442,.207,.255,.045,'#fffdba',0,true)
    box(g,s*.33,.86,0,.85,.144,1.17,'#ad3d45',.04).rotation.z=-s*.57
    box(g,s*.33,.912,0,.86,.108,1.19,'#ff7257',.03).rotation.z=-s*.57
  }
  box(g,0,.73,0,.54,.54,.843,'#ffd490').rotation.z=PI/4
  box(g,.34,1.02,-.21,.162,.56,.192,'#7f515b')
  box(g,.34,1.32,-.21,.24,.1,.26,'#fff2d2')
  batch(g);aura(g,0,.45,.61,1.42,'#ffb236',.59)
  return g
}
function pool(root){
  const g=group(root),h=group(root)
  const top=new T.ShaderMaterial({
    uniforms:{u:{value:0},flood:{value:0}},
    vertexShader:`varying vec2 at;
    void main(){at=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 at; uniform float u;uniform float flood;
    void main(){
      float r=length(at);vec2 p=at*vec2(11.,9.);
      float wake=sin(p.y*5.+sin(p.x*1.6+u)*.75+u*1.6)+sin(p.x*2.2+p.y*5.4-u);
      vec3 c=mix(vec3(.028,.24,.53),vec3(.11,.79,.85),smoothstep(.1,1.,r));
      c=mix(c,vec3(.03,.5,.69),flood*.31);
      c+=.05*step(.3,wake)+.14*step(1.45,wake)+.25*step(1.91,wake);
      c+=.17*smoothstep(.978,.99,r);
      c+=.20*step(.9,sin(110.*r+sin(p.x*4.)*.56+u*1.7))*smoothstep(.8,1.,r);
      gl_FragColor=vec4(c,1.);
    }`
  })
  const water=shape(g,new T.CircleGeometry(1,100),top,0,0,0,true)
  water.rotation.x=-PI/2;water.scale.set(9.1,5.75,1)
  const wall=new T.ShaderMaterial({
    uniforms:top.uniforms,
    vertexShader:`varying vec2 st;
    void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 st;uniform float u;
    void main(){
      float a=st.x*6.2831853;
      float light=sin(27.*a+st.y+u*.4)+sin(59.*a-st.y*2.+u*.9)+sin(93.*a+st.y*2.);
      float depth=pow(st.y,1.6);
      vec3 c=mix(vec3(.065,.105,.33),vec3(.04,.66,.76),depth);
      c+=vec3(.025,.052,.065)*light*depth;
      c+=.07*step(.93,sin(17.*st.y+sin(a*11.+u*.65)));
      gl_FragColor=vec4(c,1.);
    }`
  })
  const side=shape(h,new T.CylinderGeometry(1,.88,1,100,1,true),wall,0,0,0)
  side.scale.set(9.1,1,5.75)
  for(const [y,w,c] of [[-2.18,8.08,'#15446c'],[-2.36,7.81,'#48abb9'],[-2.46,7.59,'#142c59']]){
    const ring=tube(root,0,y,0,w,w-.36,.20,c,90)
    ring.scale.z=.632
  }
  const edge=shape(g,new T.TorusGeometry(1,.005,5,128),'#afffff',0,.006,0,true)
  edge.rotation.x=PI/2;edge.scale.set(9.1,5.75,8)
  return (t,level)=>{
    g.position.y=level;side.position.y=(level-2.14)/2;side.scale.y=level+2.14
    top.uniforms.u.value=t;top.uniforms.flood.value=(level+1.36)/1.95
  }
}
function ridgeline(parent,path){
  const g=group(parent)
  for(let j=1;j<path.length;j++){
    const a=path[j-1],b=path[j],n=Math.ceil(dist(a,b)/.26),angle=Math.atan2(b.z-a.z,b.x-a.x)
    for(let i=0;i<n;i++){
      const p=mix(a,b,(i+.5)/n)
      const plank=box(g,p.x,p.y-.075,p.z,dist(a,b)/n+.005,.153,.74,i%3?'#a35b3b':'#ce8150',.014)
      plank.rotation.set(0,-angle,Math.atan2(b.y-a.y,dist(a,b)),'YXZ')
      if(i%4===0){
        for(const sign of [-1,1]){
          const x=p.x+Math.sin(angle)*.34*sign,z=p.z-Math.cos(angle)*.34*sign
          tube(g,x,(p.y-2)/2,z,.075,.095,p.y+2.53,'#67495a',6)
          ball(g,x,p.y+.29,z,.082,'#ffe79a',true)
        }
      }
    }
  }
  batch(g)
  return g
}
function energyStation(scene){
  const g=group(scene)
  tube(g,0,.11,0,.51,.62,.2,'#665573',16)
  tube(g,0,.22,0,.48,.51,.08,'#7affdb',24,true)
  tube(g,0,.27,0,.38,.45,.06,'#1f5b75',16)
  const stone=shape(g,new T.OctahedronGeometry(.33),'#9fffea',0,.87,0,true)
  stone.scale.y=1.5
  aura(stone,0,0,0,2.32,'#38fcec',.76)
  return {g,stone}
}
const xyz=p=>new T.Vector3(p.x,p.y,p.z)
function traces(scene){
  const list=Array.from({length:5},()=>{
    const root=group(scene),mat=new T.MeshBasicMaterial({transparent:true,opacity:.95})
    const pts=new T.InstancedMesh(new T.IcosahedronGeometry(1,1),mat,240);root.add(pts);pts.frustumCulled=false
    const bot=makeBot(root)
    const shade=new T.MeshBasicMaterial({transparent:true,opacity:.55,depthWrite:false})
    bot.base.traverse(o=>{if(o.isMesh){o.castShadow=o.receiveShadow=false;o.material=shade}})
    bot.base.scale.setScalar(.48)
    const marker=group(root)
    for(const sign of [-1,1])box(marker,0,0,0,.33,.075,.07,mat,0,true).rotation.z=sign*.78
    return {root,bot,marker,pts,mat,shade}
  })
  let last
  const point=new T.Object3D()
  return (plan,time,visible,filter)=>{
    const update=plan!==last;last=plan
    list.forEach(({root,pts,marker,bot,shade,mat},i)=>{
      const line=plan?.options[i],primary=line===plan?.chosen
      root.visible=!!(visible&&line&&line.legs.length&&line.reason!=='待画岛'&&line.reason!=='未搭稳'&&(!filter||filter===line.kind))
      if(!root.visible&&!update)return
      if(!line||!line.legs.length)return
      if(update){
        const col=primary?'#72fff2':line.ok?'#ffe16f':'#ff7771'
        mat.color.set(col);shade.color.set(col)
        pts.count=0;marker.visible=false
        let prev,finished=false
        for(const e of line.legs){
          const n=Math.ceil(e.duration*40)
          for(let j=0;j<=n;j++){
            const p=position(e,e.duration*j/n)
            if(prev&&Math.hypot(prev.x-p.x,prev.y-p.y,prev.z-p.z)<.165&&j!==n)continue
            point.position.copy(xyz(p));point.position.y+=.172
            point.scale.setScalar(primary?.054:.038);point.updateMatrix()
            if(pts.count<240)pts.setMatrixAt(pts.count++,point.matrix)
            prev=p
            if(line.risk&&dist(p,line.risk)<.048&&Math.abs(p.y-line.risk.y)<.05){finished=true;break}
          }
          if(finished)break
        }
        pts.instanceMatrix.needsUpdate=true
        if(line.risk){marker.position.copy(xyz(line.risk));marker.position.y+=.25;marker.visible=true}
      }
      bot.base.visible=!!(filter||primary)
      if(!root.visible||!bot.base.visible)return
      let t=(time*.28%1)*line.cost
      for(const e of line.legs){
        if(t<=e.duration){
          const b=position(e,t);bot.base.position.set(b.x,b.y+.18,b.z)
          bot.move(time,1,Math.atan2(e.b.x-e.a.x,e.b.z-e.a.z),false);break
        }
        t-=e.duration
      }
    })
  }
}
export function graphics(view,sky){
  const renderer=new T.WebGLRenderer({canvas:view,alpha:true,antialias:true})
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFSoftShadowMap
  const scene=new T.Scene(),cam=new T.OrthographicCamera(-9,9,6,-6,.1,100)
  const tilt=.56,ray=new T.Raycaster()
  const light=put(scene,new T.DirectionalLight('#ffe3bd',2.45),-4,10,5)
  light.castShadow=true
  light.shadow.mapSize.set(1536,1024)
  Object.assign(light.shadow.camera,{left:-10,right:10,top:8,bottom:-8,near:1,far:32})
  light.shadow.normalBias=.018
  put(scene,new T.HemisphereLight('#fffdfa','#a2b7ff',1.91))
  put(scene,new T.DirectionalLight('#86ddff',1.8),5,4,-6)
  const world=group(scene)
  const books=[book(world,-1),book(world,1)],house=cabin(world),station=energyStation(world)
  const bot=makeBot(world),pen=makePencil(world),sea=pool(world),showRoutes=traces(world)
  const isle=group(world)
  tube(isle,0,-.84,0,.94,.31,1.56,'#655772',9)
  tube(isle,0,-.16,0,1,.93,.23,'#bd8950',10)
  tube(isle,0,-.048,0,1.025,1,.13,'#93db6a',10)
  for(let i=0;i<4;i++)ball(isle,Math.cos(i*2)*.83,.067,Math.sin(i*2)*.84,.088,i%2?'#fff888':'#ffaa84')
  const target=group(world)
  shape(target,new T.TorusGeometry(.68,.032,7,68),'#fdffbb',0,0,0,true).rotation.x=PI/2
  for(const d of [-1,1])box(target,0,0,0,.5,.045,.056,'#ffffce',0,true).rotation.y=d*PI/4
  const halo=aura(world,0,0,0,2,'#ffdf77',.68)
  const sparks=Array.from({length:70},(_,i)=>{
    const o=shape(world,new T.OctahedronGeometry(.04),i%2?'#ffe391':'#97ffed',0,0,0,true)
    return {o,x:Math.sin(i*68.1)*7,z:Math.cos(i*1.972)*3.55}
  })
  let prev,bridge,trail=null,lastTime=0,zoom=1,cx=0,cz=0
  function layout(m){
    const t=terrain(m)
    if(prev?.L!==m.L){
      books.forEach((o,i)=>{
        const b=i?m.R:m.L
        o.position.copy(xyz(b));o.rotation.y=-b.a
      })
      house.position.copy(xyz(t.base));house.position.y+=.058;house.rotation.y=.19
      station.g.position.copy(xyz(t.station));station.g.position.y+=.048
      if(bridge){bridge.traverse(o=>o.geometry?.dispose());bridge.removeFromParent()}
      bridge=ridgeline(world,t.ridge);prev=m
    }
    const {pl,pr}=t,dir=xyz(pr).sub(xyz(pl))
    pen.position.copy(xyz(mix(pl,pr,.5)));pen.position.y+=.015
    pen.scale.set(dir.length()/4.97,.69,.69)
    pen.quaternion.setFromUnitVectors(new T.Vector3(1,0,0),dir.normalize())
    isle.visible=!!m.island
    if(m.island){isle.position.copy(xyz(m.island));isle.scale.set(m.island.r,1,m.island.r)}
    target.position.set(t.mid.x,.86,t.mid.z)
    return t
  }
  function resize(){
    renderer.setPixelRatio(Math.min(devicePixelRatio,1.8,2200/innerWidth))
    renderer.setSize(innerWidth,innerHeight)
    paintSky(sky,innerWidth,innerHeight)
  }
  resize();addEventListener('resize',resize)
  function render(s,ui,t){
    const obj=ui.draft?{...s.map,...ui.draft}:s.map
    const land=layout(obj),p=s.pos
    const d=Math.min(.1,t-lastTime);lastTime=t
    const isHome=ui.home,following=ui.follow&&!isHome
    const grow=offset=>1-(1-clamp((t-ui.birth-offset)/.85,0,1))**3
    for(const [i,book] of books.entries()){
      const f=ui.birth?grow(.16*i):1
      book.position.y=[obj.L,obj.R][i].y-2.8*(1-f)
      book.scale.y=Math.max(.001,f)
    }
    for(const [i,o] of [house,station.g,bridge,pen].entries()){
      const f=ui.birth?grow(.45+i*.12):1
      if(o===pen)o.position.y+=3.5*(1-f)
      else o.scale.setScalar(Math.max(.001,f))
      o.visible=f>.01
    }
    const ease=1-Math.exp(-5*d)
    zoom=lerp(zoom,following?1.78:1,ease)
    cx=lerp(cx,following?p.x*.82:0,ease);cz=lerp(cz,following?p.z*.83:0,ease)
    const ar=innerWidth/innerHeight,h=Math.max(isHome?15.4:14.9,(isHome?19.7:18.9)/ar)/zoom
    const off=isHome?.505:ar<.9?.478:.483
    cam.position.set(cx,40*Math.sin(tilt)+.38,cz+40*Math.cos(tilt))
    cam.lookAt(cx,.38,cz);Object.assign(cam,{top:h*off,bottom:h*(off-1),left:-h*ar*.5,right:h*ar*.5})
    cam.updateProjectionMatrix();cam.updateMatrixWorld()
    world.position.y=isHome?.065*Math.sin(t*1.6):0
    sea(t,s.water)
    target.visible=ui.draw&&!isHome
    target.scale.setScalar(1+.07*Math.sin(t*5))
    const shown=isHome?mix(land.pl,land.pr,.49):p
    const size=isHome?1.33:ui.birth?Math.max(.001,grow(.95))*.86:.86
    bot.base.position.set(shown.x,shown.y+(isHome?.157:p.road?.kind==='bridge'?.137:.069),shown.z)
    bot.base.scale.setScalar(s.fall?size*Math.max(0,1-s.fall.t*1.1):size)
    bot.base.rotation.z=s.fall?s.fall.t*1.88:0
    bot.move(isHome?t:s.clock,isHome||!s.walking?0:1,isHome?.32*Math.sin(t*1.54):s.active?s.dir:.35,!s.active||isHome)
    halo.position.copy(bot.base.position);halo.visible=isHome||s.charging
    station.stone.position.y=.88+.126*Math.sin(t*2.54);station.stone.rotation.y=t
    sparks.forEach(({o,x,z},i)=>{
      const u=(i*.62+t*.148)%1
      o.scale.setScalar(Math.sin(PI*u));o.position.set(x+.16*Math.sin(t+i),.4+u*2.6,z)
    })
    showRoutes(s.plan,t,!isHome&&!ui.birth&&ui.preview&&!ui.draft&&(s.active||ui.filter||!s.plan?.chosen),ui.filter)
    if(trail)trail.removeFromParent()
    if(trail)trail.geometry.dispose()
    trail=null
    if(ui.stroke?.length>1){
      const points=ui.stroke.map(o=>new T.Vector3(o.x,.84,o.z))
      const geo=new T.BufferGeometry().setFromPoints(points)
      trail=new T.Line(geo,ink);world.add(trail)
    }
    renderer.render(scene,cam)
  }
  const ink=new T.LineBasicMaterial({color:'#fff99e',depthTest:false})
  function mouse(e,y){
    ray.setFromCamera({x:2*e.clientX/innerWidth-1,y:1-2*e.clientY/innerHeight},cam)
    const q=ray.ray.intersectPlane(new T.Plane(new T.Vector3(0,1,0),-y),new T.Vector3())
    return {x:q.x,z:q.z}
  }
  function hit(e){
    mouse(e,0)
    ray.params.Line.threshold=.2
    if(isle.visible&&ray.intersectObject(isle,true).length)return 'island'
    if(ray.intersectObject(pen,true).length)return 'pen'
    return null
  }
  return {render,mouse,hit}
}
