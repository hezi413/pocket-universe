import * as T from 'three'
import {paintSky,shape,box,put,group,book,makePencil,makeBot,goal,aura} from './art.js'
import {Journey,clamp,half,supports} from './bridge.js'
import {cameraControl} from './sensor.js'

const $=id=>document.getElementById(id)
const view=$('view'),pi=Math.PI
const mix=(a,b,t)=>a+(b-a)*t,smooth=x=>clamp(x)**2*(3-2*clamp(x))
let renderer
try{renderer=new T.WebGLRenderer({canvas:view,antialias:true,alpha:true})}
catch(e){$('fail').hidden=false;$('fail').textContent='请用开启图形加速的 Chrome 或 Edge 打开此演示。';throw e}
renderer.shadowMap.enabled=true
renderer.shadowMap.type=T.PCFSoftShadowMap
const scene=new T.Scene(),cam=new T.OrthographicCamera(-8,8,5,-5,.1,100)
const tilt=.435
let width,height,restZ,offsetY=0,cameraView=false
function resize(){
  width=innerWidth;height=innerHeight
  offsetY=0
  if(cameraView){
    if(width>900||width>height) width-=Math.min(390,width*.36)
    else{offsetY=Math.min(360,height*.43);height-=offsetY}
  }
  view.style.top=offsetY+'px'
  renderer.setPixelRatio(Math.min(2,devicePixelRatio,2200/width))
  renderer.setSize(width,height,true)
  paintSky($('sky'),innerWidth,innerHeight)
  const h=Math.max(10.45,15.6*height/width),w=width*h/height
  restZ=(h*(width<650&&height>width?.18:.237)+.17)/Math.sin(tilt)
  cam.position.set(0,40*Math.sin(tilt),40*Math.cos(tilt))
  cam.lookAt(0,0,0)
  Object.assign(cam,{top:h*.5,bottom:-h*.5,left:-w*.5,right:w*.5})
  cam.updateProjectionMatrix();cam.updateMatrixWorld()
}
resize()
put(scene,new T.HemisphereLight(0xfff8eb,0xa4a3ff,1.84))
const sun=put(scene,new T.DirectionalLight(0xffead1,2.05),-6,11,5)
sun.castShadow=true;sun.shadow.mapSize.set(2048,1024)
Object.assign(sun.shadow.camera,{top:6,bottom:-6,left:-9,right:9,near:1,far:30})
sun.shadow.normalBias=.014;sun.shadow.bias=-.00035
put(scene,new T.DirectionalLight('#83ceff',1.52),5,5,-6)
book(scene,-1);book(scene,1)
const robot=makeBot(scene),star=goal(scene),pen=makePencil(scene)
const cursorGlow=aura(pen,0,0,-.08,1,'#ffc450',.44)
cursorGlow.scale.set(7,1.85,1)
const hints=group(scene),deck=group(scene)
for(const s of [-1,1]){
  shape(hints,new T.TorusGeometry(.285,.036,6,40),'#96fff3',s*2.22,.109,0,true).rotation.x=pi/2
  aura(hints,s*2.22,.17,0,1.32,'#5fffe8',.64)
}
for(let i=-6;i<=6;i++)box(hints,i*.286,.148,0,.153,.038,.038,'#acfff4',.015,true)
const tiles=[]
for(let j=0;j<=14;j++){
  const tile=group(deck,(j-7)*.31,.207,0)
  box(tile,0,0,0,.285,.095,.84,'#ffca60',.032)
  for(let d of [-1,1])box(tile,0,.048,.385*d,.283,.022,.066,'#fff7a7',.008,true)
  tiles.push(tile)
}
for(let i of [-1,1])aura(deck,0,.13,.19*i,1,'#ffd047',.55).scale.set(6.6,1.52,1)
const spark=put(scene,new T.PointLight('#ffd569',0,3))
const gem=new T.OctahedronGeometry(1)
const particles=Array.from({length:70},(_,i)=>{
  const o=shape(scene,gem,i%3?'#ffeda0':'#88ffed',0,0,0,true)
  return {o,x:(Math.random()-.5)*14,z:Math.random()*5-2,t:Math.random()*5}
})
const confetti=Array.from({length:64},(_,i)=>{
  const a=i*2.4
  const o=shape(scene,gem,['#fff8b2','#69ffcd','#ff9d7d','#ffde5d'][i%4],0,0,0,true)
  return {o,x:Math.cos(a)*(1+Math.random()*3.3),y:2+Math.random()*5,z:Math.sin(a)*2}
})
let audio,on=false
function unlock(){
  if(!on)return
  if(!audio)audio=new AudioContext()
  if(audio.state==='suspended')audio.resume()
}
function note(f,d=0,vol=.064){
  if(!audio||!on)return
  const s=audio.createOscillator(),v=audio.createGain(),t=audio.currentTime+d
  s.frequency.value=f;s.type='sine'
  v.gain.setValueAtTime(.0001,t);v.gain.exponentialRampToValueAtTime(vol,t+.014)
  v.gain.exponentialRampToValueAtTime(.0001,t+.62)
  s.connect(v).connect(audio.destination);s.start(t);s.stop(t+.65)
}
$('audio').onclick=()=>{
  on=!on;unlock();note(650)
  $('audio').querySelector('use').setAttribute('href',on?'#sound':'#mute')
  $('audio').title=on?'关闭声音':'开启声音';$('audio').setAttribute('aria-label',$('audio').title)
}
const journey=new Journey()
let time=0,px=0,pz=0,angle=0,drag=null,anim=null,home=true
let seen=false,remote=false,measured=null,built=null,backFrom=null,tryHint=''
function world(e){
  return {x:(e.clientX/width-.5)*2*cam.right,z:((e.clientY/height-.5)*2*cam.top+.255*Math.cos(tilt))/Math.sin(tilt)}
}
function move(x,z,a){px=x;pz=z;angle=a}
function moveTo(x,z,a,seconds,auto=false){
  anim={x,z,a,seconds,t:0,x0:px,z0:pz,a0:angle,auto}
}
function homePen(){
  moveTo(0,restZ,-.19,.42)
  home=true
}
function reset(){
  journey.reset();drag=anim=null;built=null;home=true;seen=false;tryHint='';backFrom=null
  move(0,restZ,-.19)
}
reset()
addEventListener('resize',()=>{resize();if(home){anim=null;move(0,restZ,-.19)}})
function canGrab(){return !remote && !['return','won','celebrate'].includes(journey.state)}
function hit(e){
  const v=world(e),x=v.x-px,z=v.z-pz
  const d=clamp(x*Math.cos(angle)+z*Math.sin(angle),-2.73,2.73)
  return Math.hypot(x-d*Math.cos(angle),(z-d*Math.sin(angle))*Math.sin(tilt))<Math.max(.44,cam.right*37/width)
}
view.onpointerdown=e=>{
  if(!canGrab()||drag||!hit(e))return
  e.preventDefault();unlock()
  const v=world(e)
  drag={id:e.pointerId,x:px-v.x,z:pz-v.z}
  home=false;anim=null;tryHint=''
  view.setPointerCapture(e.pointerId);view.style.cursor='grabbing';note(440)
}
function dragAt(e){
  const v=world(e)
  px=clamp(v.x+drag.x,-cam.right+2.8,cam.right-2.8);pz=clamp(v.z+drag.z,-4,restZ+.9)
  if(Math.abs(pz)<2.5 && Math.abs(angle)<.24)angle=0
}
view.onpointermove=e=>{
  if(drag?.id===e.pointerId)dragAt(e)
  else if(!drag)view.style.cursor=canGrab()&&hit(e)?'grab':'default'
}
function drop(e){
  if(drag?.id!==e.pointerId)return
  dragAt(e);drag=null;view.style.cursor='default'
  let pads=supports(px,pz,angle)
  if(pads.every(Boolean)){
    moveTo(0,0,0,.19)
  }else{
    tryHint=pads.some(Boolean)?'还差一端，把笔放在两书正中':'对准发光的两个圆环，再试一次'
    note(255);homePen()
  }
}
view.onpointerup=drop
view.onpointercancel=()=>{if(drag){drag=null;homePen()}}
view.onwheel=e=>{
  if(!canGrab()||anim||(!drag&&!hit(e))||journey.state==="crossing"||journey.state==="lighting")return
  e.preventDefault();home=false;angle=clamp(angle+Math.sign(e.deltaY)*.095,-.95,.95)
}
function action(){
  if(drag)return
  unlock()
  if(['celebrate','won'].includes(journey.state)){reset();return}
  if(remote||journey.state==='return')return
  if(seen||anim?.auto){homePen();return}
  home=false;tryHint='';moveTo(0,0,0,.84,true);note(494)
}
$('auto').onclick=action
$('reset').onclick=()=>{reset();note(392)}
function full(){
  if(document.fullscreenElement)document.exitFullscreen().catch(()=>{})
  else document.documentElement.requestFullscreen?.().catch(()=>{})
}
$('fullscreen').onclick=full
if(!document.fullscreenEnabled)$('fullscreen').hidden=true
addEventListener('keydown',e=>{
  if(e.repeat||e.ctrlKey||e.metaKey||e.altKey)return
  if(e.code==='KeyR')reset()
  if(e.code==='KeyF')full()
  if(e.code==='Space' && (!e.target.closest('button')||e.target===$('auto'))){e.preventDefault();action()}
})
cameraControl((active,data)=>{
  if(active!==remote){cameraView=remote=active;document.body.classList.toggle('live',active);resize();reset()}
  measured=data
})
function position(el,x,y,z){
  const v=new T.Vector3(x,y,z).project(cam)
  el.style.left=(v.x+1)*width*.5+'px';el.style.top=offsetY+(1-v.y)*height*.5+'px'
}
function message(el,s){if(el.textContent!==s)el.textContent=s}
function tick(dt){
  time+=dt
  if(anim){
    anim.t+=dt
    let a=anim,u=smooth(a.t/a.seconds)
    move(mix(a.x0,a.x,u),mix(a.z0,a.z,u),mix(a.a0,a.a,u))
    if(u>=1)anim=null
  }
  if(remote){
    anim=null
    seen=measured&&performance.now()-measured.at<420?measured.seen:null
    if(seen===true){
      home=false;move(0,0,0)
    }else if(seen===false){home=true;move(0,restZ,-.19)}
  }else seen=!drag&&!anim&&!home&&supports(px,pz,angle).every(Boolean)
  let prev=journey.state
  journey.update(dt,seen)
  const {state:s,t}=journey
  if(s!==prev){
    if(s==='lighting'){built={x:px,z:pz,a:angle};[523,659,784,1047].forEach((f,i)=>note(f,i*.135))}
    if(s==='celebrate')[523,659,784,988,1047,1319].forEach((f,i)=>note(f,i*.107))
    if(s==='waiting')note(660)
    if(s==='return'){backFrom=robot.base.position.clone();note(294)}
  }
  const done=s==='celebrate'||s==='won'
  const active=s==='lighting'||s==='crossing'
  const hovering=home&&!anim
  pen.position.set(px,.255+(hovering?.072*Math.sin(time*2.2):0),pz)
  pen.rotation.y=-angle
  cursorGlow.visible=!active&&!done
  pen.visible=!remote||!home
  const pads=supports(px,pz,angle)
  hints.visible=!active&&!done
  hints.position.y=.028*Math.sin(time*3)
  deck.visible=active||done
  if(built){
    deck.position.set(built.x,.255,built.z);deck.rotation.y=-built.a
  }
  tiles.forEach((tile,i)=>{
    const a=s==='lighting'?smooth((t-i*.04)*3):1
    tile.scale.setScalar(Math.max(a,.001));tile.position.y=.207+.18*Math.sin(pi*a)
  })
  spark.position.set(4.5*clamp(t/.8)-2.25,.87,0);spark.intensity=s==='lighting'?3:0
  let x=-3.23,y=.06,z=.15,walk=0,turn=.54,wave=false
  if(s==='approach'){
    walk=1;turn=1.11;x=mix(-4.75,-3.23,smooth(t/1.65))
  }else if(s==='waiting')wave=true
  else if(s==='lighting')turn=.8+t*.56
  else if(s==='crossing'){
    const r=clamp(t/4.4)
    walk=journey.cover?0:1;turn=1.29
    x=mix(-3.23,4.26,r)
    const lead=smooth((r-.035)/.11),tail=smooth((r-.71)/.11)
    z=mix(.15,built.z+(x-built.x)*Math.tan(built.a),lead)
    z=mix(z,.1,tail)
    y+=.455*(lead-tail)+.21*smooth((r-.82)/.13)+.21*Math.sin(pi*lead)+.19*Math.sin(pi*tail)
  }else if(s==='return'){
    const r=smooth(t/.86)
    x=mix(backFrom.x,-3.23,r);z=mix(backFrom.z,.15,r)
    y=mix(backFrom.y,.06,r)+Math.sin(pi*r)*1.13
  }else if(done){
    x=4.26;z=.1;y=.27+(s==='celebrate'?.79*Math.abs(Math.sin(pi*t/.625)):0)
    turn=s==='celebrate'?1.29*(1-smooth(t/.48)):0;wave=true
  }
  robot.base.position.set(x,y,z);robot.move(time,walk,turn,wave)
  star.rotation.y=.53*Math.sin(time*1.75);star.rotation.x=-.19
  star.position.y=1.39+.125*Math.sin(time*2.7)+(done?1.15:0)
  star.scale.setScalar(done?.51:1)
  confetti.forEach(({o,x,y,z},i)=>{
    o.visible=s==='celebrate'
    if(o.visible){o.position.set(4.26+x*t,1.55+y*t-5*t*t,z*t);o.scale.set(.048,.117,.049).multiplyScalar(1-t/1.25);o.rotation.z=i+t*8}
  })
  particles.forEach(({o,x,z,t:offset},i)=>{
    const u=(time*.23+offset)%1
    o.visible=Math.abs(x)>1.65||active||done
    o.scale.set(.029,.055,.029).multiplyScalar(Math.sin(u*pi))
    o.position.set(x+.18*Math.sin(time*2+offset),u*(i%2?2.44:1.55)+.08,z)
  })
  const bubble=$('bubble'),chev=$('chev')
  position(bubble,x+.12,y+(done?2.96:2.03)+.05*Math.sin(time*2.7),z)
  bubble.style.transform=done?'translate(-71%,-100%)':'translate(-12%,-100%)'
  bubble.style.opacity=((s==='waiting'&&!seen&&!drag&&!anim)||s==='won')?'1':'0'
  message(bubble,s==='won'?'谢谢你！拿到星星啦！':'帮我搭座桥吧！')
  chev.hidden=!hovering||remote||done||s==='return'
  position(chev,0,1.06,pz)
  let tip=remote?'在两本书间放好实物笔':tryHint||'拖动铅笔，连接两本书'
  if(drag)tip=pads.every(Boolean)?'对准啦！松手搭桥':pads.some(Boolean)?'一端就位，继续向中间移动':'把笔拖到两个光圈上'
  if(seen)tip='两端已就位，正在确认…'
  if(s==='lighting')tip='星桥已点亮！'
  if(s==='crossing')tip='小心走，别移开笔哦'
  if(journey.cover)tip='桥面不稳，暂停通行'
  if(s==='return')tip='桥断了，先回到岸边'
  if(done)tip='挑战成功 · 获得一颗星星'
  message($('status'),tip)
  $('auto').hidden=(remote&&!done)||s==='return'
  message($('auto'),done?'再玩一次':seen||anim?.auto?'撤走铅笔':'自动搭桥')
  renderer.render(scene,cam)
}
let last=performance.now()
function frame(now){
  const dt=clamp((now-last)/1000,0,.10);last=now
  tick(dt);requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
