import {animateRobot} from './robot.js'
import * as T from 'three'
import {put,shape,box,group,tube,aura,makePencil} from '../art.js'
import {biped,ROBOT_SCALE} from './biped.js'
import {harbor,loadHarbor} from './harbor.js'
import {sea} from './sea.js'
import {framing,easeFrame} from './framing.js'
import {transition,birthFrame,settled} from './transition.js'
import {terrain,mix} from './map.js'
import {traces} from './traces.js'
import {creations} from './creations.js'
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
export function graphics(view,sky){
  const renderer=new T.WebGLRenderer({canvas:view,alpha:true,antialias:true})
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFSoftShadowMap
  const scene=new T.Scene(),cam=new T.OrthographicCamera(-9,9,6,-6,.1,100)
  const ray=new T.Raycaster()
  const light=put(scene,new T.DirectionalLight('#ffe3bb',2.24),-6,10,5)
  light.castShadow=true
  light.shadow.mapSize.set(1536,1024)
  Object.assign(light.shadow.camera,{left:-10,right:10,top:8,bottom:-8,near:1,far:32})
  light.shadow.normalBias=.018
  put(scene,new T.HemisphereLight('#fffcf5','#b4dce1',1.87))
  put(scene,new T.DirectionalLight('#c6ebff',.92),5,4,-6)
  const world=group(scene)
  const artwork=creations(world)
  const station=energyStation(world),drawPhoto=transition(sky)
  let town
  loadHarbor().then(prop=>{town=harbor(world,prop)}).catch(error=>{
    document.getElementById('error').hidden=false
    console.error('Harbor models failed to load',error)
  })
  const bot=biped(world),pen=makePencil(world),water=sea(world),showRoutes=traces(world)
  const pose=animateRobot(bot)
  const isle=group(world)
  tube(isle,0,-1.28,0,.933,.75,2.42,'#918e83',16)
  tube(isle,0,-.127,0,.954,.938,.176,'#df9a61',20)
  tube(isle,0,-.034,0,1,.99,.093,'#f9e3b3',24)
  for(let i=0;i<8;i++)box(isle,Math.cos(i*PI/4)*.816,.017,Math.sin(i*PI/4)*.816,.142,.015,.07,'#dd6745').rotation.y=-i*PI/4
  const target=group(world)
  shape(target,new T.TorusGeometry(.68,.032,7,68),'#fdffbb',0,0,0,true).rotation.x=PI/2
  for(const d of [-1,1])box(target,0,0,0,.5,.045,.056,'#ffffce',0,true).rotation.y=d*PI/4
  const halo=aura(world,0,0,0,2,'#ffdf77',.68)
  let lastTime=0,cameraFrame,cameraWorld
  function layout(m){
    const t=terrain(m)
    town.layout(m,t)
    station.g.position.copy(t.station)
    const {pl,pr}=t,dir=new T.Vector3().subVectors(pr,pl)
    pen.position.copy(mix(pl,pr,.5));pen.position.y+=.015
    pen.scale.set(dir.length()/4.97,.69,.69)
    pen.quaternion.setFromUnitVectors(new T.Vector3(1,0,0),dir.normalize())
    isle.visible=!!m.island&&!m.island.strokes
    if(m.island){isle.position.copy(m.island);isle.scale.set(m.island.r,1,m.island.r)}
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
    artwork.update(s,obj)
    const d=Math.min(.1,t-lastTime);lastTime=t
    const isHome=ui.home,clock=isHome?t:s.clock
    const elapsed=ui.birth?t-ui.birth:Infinity
    const stage=ui.birth?birthFrame(elapsed):settled
    town.update(obj,s.water,clock,stage,elapsed)
    water(obj,land,s.water,clock,stage)
    station.g.scale.setScalar(Math.max(.001,stage.station))
    pen.visible=stage.penWidth>0
    pen.position.y+=stage.penHeight
    pen.scale.y=pen.scale.z=.69*stage.penWidth
    const frame=framing(s,ui,innerWidth,innerHeight)
    // Keep the screen-to-world mapping fixed while placing or dragging objects.
    if(!cameraFrame||cameraWorld!==s||ui.draw)cameraFrame=frame
    else if(!ui.draft)cameraFrame=easeFrame(cameraFrame,frame,d)
    cameraWorld=s
    const {x,y,z,h,off}=cameraFrame,ar=innerWidth/innerHeight
    cam.position.set(x,y+40*Math.sin(stage.tilt),z+40*Math.cos(stage.tilt))
    cam.lookAt(x,y,z)
    Object.assign(cam,{top:h*off,bottom:h*(off-1),left:-h*ar*.5,right:h*ar*.5})
    cam.updateProjectionMatrix();cam.updateMatrixWorld()
    drawPhoto(ui.transition,stage,obj,land,cam)
    target.visible=ui.draw&&!isHome
    target.scale.setScalar(1+.07*Math.sin(t*5))
    const shown=isHome?mix(land.pl,land.pr,.49):p
    const size = ROBOT_SCALE * (isHome ? 1 : Math.max(.001, stage.robot))
    bot.base.position.set(shown.x,shown.y+(isHome?.157:p.road?.kind==='bridge'?.137:.069),shown.z)
    if(s.aboard){
      const leg=s.plan.chosen.legs[s.active.i]
      const progress=s.active.t/leg.duration
      const seated=leg.kind==='board'?progress:leg.kind==='land'?1-progress:1
      bot.base.position.x+=.2*seated
      bot.base.position.z+=.055*seated
    }
    bot.base.scale.setScalar(s.fall?size*Math.max(0,1-s.fall.t*1.1):size)
    pose(s,isHome,t)
    halo.position.copy(bot.base.position);halo.visible=s.charging
    station.ring.scale.setScalar(1+(s.charging?.17:.045)*Math.sin(clock*5))
    showRoutes(s,ui,t,land,cam)
    renderer.render(scene,cam)
  }
  function mouse(e,y){
    ray.setFromCamera({x:2*e.clientX/innerWidth-1,y:1-2*e.clientY/innerHeight},cam)
    const q=ray.ray.intersectPlane(new T.Plane(new T.Vector3(0,1,0),-y),new T.Vector3())
    return {x:q.x,z:q.z}
  }
  function hit(e){
    mouse(e,0)
    ray.params.Line.threshold=.2
    const platform=artwork.platform.visible?artwork.platform:isle
    if(platform.visible&&ray.intersectObject(platform,true).length)return 'island'
    if(ray.intersectObject(pen,true).length)return 'pen'
    return null
  }
  return {render,mouse,hit}
}
