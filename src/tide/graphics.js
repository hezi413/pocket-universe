import * as T from 'three'
import {put,shape,box,group,tube,aura,makePencil,makeBot} from '../art.js'
import {harbor,loadHarbor} from './harbor.js'
import {sea} from './sea.js'
import {framing} from './framing.js'
import {transition} from './transition.js'
import {terrain,dist,lerp,clamp,mix} from './map.js'
import {position} from './sim.js'
const PI=Math.PI
function energyStation(scene){
  const g=group(scene)
  tube(g,0,.015,0,.48,.5,.049,'#406477',32)
  const ring=shape(g,new T.TorusGeometry(.403,.037,6,40),'#6dffdc',0,.05,0,true)
  ring.rotation.x=PI/2
  // A flush charging pad leaves the robot's feet on the simulation plane.
  const bolt=group(g,0,.055,0)
  for(const sign of [-1,1])
    box(bolt,.042*sign,0,-.098*sign,.077,.02,.244,'#ffe48e',0,true).rotation.y=-.64
  box(bolt,0,0,0,.21,.024,.068,'#ffe48e',0,true)
  return {g,ring}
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
  const tilt=.59,ray=new T.Raycaster()
  const light=put(scene,new T.DirectionalLight('#ffe3bb',2.24),-6,10,5)
  light.castShadow=true
  light.shadow.mapSize.set(1536,1024)
  Object.assign(light.shadow.camera,{left:-10,right:10,top:8,bottom:-8,near:1,far:32})
  light.shadow.normalBias=.018
  put(scene,new T.HemisphereLight('#fffcf5','#b4dce1',1.87))
  put(scene,new T.DirectionalLight('#c6ebff',.92),5,4,-6)
  const world=group(scene)
  const station=energyStation(world),drawPhoto=transition(sky)
  let town
  loadHarbor().then(prop=>{town=harbor(world,prop)}).catch(error=>{
    document.getElementById('error').hidden=false
    console.error('Harbor models failed to load',error)
  })
  const bot=makeBot(world),pen=makePencil(world),water=sea(world),showRoutes=traces(world)
  const isle=group(world)
  tube(isle,0,-1.28,0,.933,.75,2.42,'#918e83',16)
  tube(isle,0,-.127,0,.954,.938,.176,'#df9a61',20)
  tube(isle,0,-.034,0,1,.99,.093,'#f9e3b3',24)
  for(let i=0;i<8;i++)box(isle,Math.cos(i*PI/4)*.816,.017,Math.sin(i*PI/4)*.816,.142,.015,.07,'#dd6745').rotation.y=-i*PI/4
  const target=group(world)
  shape(target,new T.TorusGeometry(.68,.032,7,68),'#fdffbb',0,0,0,true).rotation.x=PI/2
  for(const d of [-1,1])box(target,0,0,0,.5,.045,.056,'#ffffce',0,true).rotation.y=d*PI/4
  const halo=aura(world,0,0,0,2,'#ffdf77',.68)
  let trail=null,lastTime=0,cameraFrame
  function layout(m){
    const t=terrain(m)
    town.layout(m,t)
    station.g.position.copy(t.station)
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
    cameraFrame=null
  }
  resize();addEventListener('resize',resize)
  function render(s,ui,t){
    if(!town)return
    const obj=ui.draft?{...s.map,...ui.draft}:s.map
    const land=layout(obj),p=s.pos
    const d=Math.min(.1,t-lastTime);lastTime=t
    const isHome=ui.home,clock=isHome?t:s.clock
    const elapsed=ui.birth?t-ui.birth:Infinity
    const grow=offset=>1-(1-clamp((elapsed-offset)/.62,0,1))**3
    town.update(obj,s.water,clock,grow)
    water(obj,land,s.water,clock,grow)
    station.g.scale.setScalar(Math.max(.001,grow(.95)))
    pen.visible=elapsed>.54
    pen.scale.y=pen.scale.z=.69*grow(.54)
    const frame=framing(s,ui,innerWidth,innerHeight)
    if(!cameraFrame||elapsed<.1)cameraFrame=frame
    for(const key of ['x','y','z','h','off']){
      const speed=key==='h'&&frame.h>cameraFrame.h?9:6
      cameraFrame[key]=lerp(cameraFrame[key],frame[key],1-Math.exp(-speed*d))
    }
    const {x,y,z,h,off}=cameraFrame,ar=innerWidth/innerHeight
    cam.position.set(x,y+40*Math.sin(tilt),z+40*Math.cos(tilt))
    cam.lookAt(x,y,z)
    Object.assign(cam,{top:h*off,bottom:h*(off-1),left:-h*ar*.5,right:h*ar*.5})
    cam.updateProjectionMatrix();cam.updateMatrixWorld()
    drawPhoto(ui.transition,elapsed,obj,land,cam)
    target.visible=ui.draw&&!isHome
    target.scale.setScalar(1+.07*Math.sin(t*5))
    const shown=isHome?mix(land.pl,land.pr,.49):p
    const size=isHome?1.13:Math.max(.001,grow(1.11))*.86
    bot.base.position.set(shown.x,shown.y+(isHome?.157:p.road?.kind==='bridge'?.137:.069),shown.z)
    bot.base.scale.setScalar(s.fall?size*Math.max(0,1-s.fall.t*1.1):size)
    bot.base.rotation.z=s.fall?s.fall.t*1.88:0
    bot.move(clock,isHome||!s.walking?0:1,isHome?.32*Math.sin(t*1.54):s.active?s.dir:.35,
      isHome||(!s.active&&s.job==='explore'),isHome?null:s)
    halo.position.copy(bot.base.position);halo.visible=s.charging
    station.ring.scale.setScalar(1+(s.charging?.17:.045)*Math.sin(clock*5))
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
