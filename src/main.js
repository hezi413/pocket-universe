import * as T from 'three'
import {paintSky,shape,box,put,group,book,makePencil,makeBot,goal as buildGoal,aura} from './art.js'
import {initial,spawn,start,goal,clamp,supports,stable,inside,separated,forecast,step,at,HALF,STEP,distance} from './physics.js'
import {predictions} from './predictions.js'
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
let width,height,restZ,offsetY=0,cameraView=false,atHome=true
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)')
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
  const h=atHome?Math.max(11.55,15.7*height/width):Math.max(10.45,16.6*height/width)
  const halfWidth=width*h/(2*height)
  restZ=(h*(width<650&&height>width?.18:.237)+.17)/Math.sin(tilt)
  cam.position.set(0,40*Math.sin(tilt),40*Math.cos(tilt))
  cam.lookAt(0,0,0)
  const center=atHome?.548:.5
  Object.assign(cam,{top:h*center,bottom:h*(center-1),left:-halfWidth,right:halfWidth})
  cam.updateProjectionMatrix();cam.updateMatrixWorld()
}
resize()
put(scene,new T.HemisphereLight(0xfff8eb,0xa4a3ff,1.84))
const sun=put(scene,new T.DirectionalLight(0xffead1,2.05),-6,11,5)
sun.castShadow=true;sun.shadow.mapSize.set(2048,1024)
Object.assign(sun.shadow.camera,{top:6,bottom:-6,left:-9,right:9,near:1,far:30})
sun.shadow.normalBias=.014;sun.shadow.bias=-.00035
put(scene,new T.DirectionalLight('#83ceff',1.52),5,5,-6)
const robot=makeBot(scene),star=buildGoal(scene),pen=makePencil(scene)
const cursorGlow=aura(pen,0,0,-.08,1,'#ffc450',.44)
cursorGlow.scale.set(7,1.85,1)
const deck=group(scene)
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
const books=[book(scene,-1),book(scene,1)]
const traces=predictions(scene)
const rings=[]
for(const sign of [-1,1]){
  const ring=group(scene)
  shape(ring,new T.TorusGeometry(.24,.032,6,40),'#96fff3',0,0,0,true).rotation.x=pi/2
  aura(ring,0,.02,0,1.15,'#5fffe8',.58)
  rings.push(ring)
}
const routes=[...document.querySelectorAll('[data-route]')]
let w,bot,plan,command,phase,age=0,clock=0,acc=0,ready=0
let drag=null,anim=null,loose=null,remote=false,measured=null,occluded=0
let focus=null,show=true,dirty=true,penHome=true,tipText='',toast=0,seen=false
let pencil={x:0,z:0,a:0},rawAngle=0,predicted=null,record=''
const touches=new Map()
const HOME=()=>({x:0,z:restZ,a:-.19})
const choose=p=>{pencil={...p};w.pen=penHome?null:pencil;dirty=true}
const status=(s,d=2)=>{tipText=s;toast=d}
const set=s=>{phase=s;age=0}
const editable=()=>!atHome&&!remote&&['plan','run','light'].includes(phase)
function setFocus(name){
  focus=name;ready=0
  for(const b of routes)b.setAttribute('aria-pressed',String(focus===b.dataset.route))
}
function togglePreview(value){
  show=value
  if(!value)setFocus(null)
  $('show').setAttribute('aria-pressed',String(value))
}
function recompute(){
  plan=forecast(w);dirty=false;ready=0
  if(phase==='plan')traces.update(plan)
  for(const b of routes){
    const k=b.dataset.route,r=plan[k]
    const result=!r?'笔太短':!r.ok?(r.end.collided?'撞壁':'坠落'):
      k==='bridge'&&!stable(w)?'待放笔':'可通过'
    message(b.querySelector('b'),result)
    b.title='单独预演 · '+b.querySelector('span').textContent+' · '+result
  }
}
function reset(){
  w=initial();bot=spawn(w);set('plan');command=null
  drag=anim=loose=null;touches.clear();setFocus(null)
  ready=occluded=toast=acc=0;seen=false;penHome=true;predicted=null;record=''
  choose(HOME());togglePreview(true);recompute()
  $('gravity').setAttribute('aria-pressed','false')
  message($('gravity').querySelector('span'),'标准重力')
  view.style.cursor='default'
}
function fall(){
  const pads=supports(w,pencil)
  loose={...pencil,vy:0,y:.255,pitch:0,spin:0,dir:pads[0]?1:pads[1]?-1:0}
  w.pen=null;dirty=true;penHome=false;anim=null;ready=0
  status(pads.some(Boolean)?'只有一端搭住了，笔会滑落':'两端都要落在书面上')
  note(227)
}
function release(){
  if(stable(w)){note(580);dirty=true}
  else fall()
}
function moveTo(end,returning=false){
  loose=null;w.pen=null;dirty=true;penHome=returning
  anim={start:pencil,end,returning,duration:returning?.38:.68,t:0}
}
function gravity(){
  if(remote||phase!=='plan')return
  unlock();setFocus(null);w.g=w.g===12?7:12;dirty=true;record=''
  $('gravity').setAttribute('aria-pressed',String(w.g===7))
  message($('gravity').querySelector('span'),w.g===7?'低重力':'标准重力');note(760)
}
$('gravity').onclick=gravity
$('show').onclick=()=>togglePreview(!show)
for(const b of routes)b.onclick=()=>{
  if(phase!=='plan')return
  const k=b.dataset.route
  togglePreview(true);setFocus(focus===k?null:k)
  toast=0;record=''
}
function begin(run){
  if(!run)return
  predicted=run;record=''
  if(run.kind!=='bridge'&&w.pen&&!remote)moveTo(HOME(),true)
  setFocus(null);command=run.cmd;bot=spawn(w)
  occluded=0;set(command.kind==='bridge'?'light':'run')
  if(phase==='light')[523,659,784,1047].forEach((f,i)=>note(f,i*.135))
  else note(592)
}
function action(){
  if(drag)return
  unlock()
  if(phase==='won'||phase==='celebrate'){reset();return}
  if((phase==='run'||phase==='light')&&!remote&&w.pen){moveTo(HOME(),true);return}
  if(phase!=='plan'||loose)return
  if(anim){moveTo(HOME(),true);return}
  if(dirty)recompute()
  if(focus&&focus!=='bridge'){begin(plan[focus]);return}
  if(stable(w)&&!plan.bridge?.ok){
    status('当前桥面无法通行，请调整铅笔位置');return
  }
  if(stable(w)||(!focus&&plan.choice)){begin(plan.choice);return}
  if(remote)return
  if(!plan.proposed){
    status('距离太远了，把两本书拖近一点');note(262);return
  }
  setFocus(null);moveTo(plan.proposed);note(494)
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
  if(atHome)return
  if(e.key==='Escape'&&!remote){returnHome();return}
  if(e.code==='Space'&&e.target.matches?.('button:focus-visible'))return
  if(e.code==='KeyR')reset()
  if(e.code==='KeyF')full()
  if(e.code==='KeyG')gravity()
  if(e.code==='KeyV')togglePreview(!show)
  if(e.code==='Space'){e.preventDefault();action()}
})
function mouse(e,y=.255){
  return {x:(e.clientX/width-.5)*cam.right*2,z:(((e.clientY-offsetY)/height-.5)*cam.top*2+y*Math.cos(tilt))/Math.sin(tilt)}
}
function pick(e){
  if(!editable())return
  const v=mouse(e),x=v.x-pencil.x,z=v.z-pencil.z
  const ca=Math.cos(pencil.a),sa=Math.sin(pencil.a),d=clamp(x*ca+z*sa,-2.72,2.72)
  if(!loose&&Math.hypot(x-d*ca,(z-d*sa)*Math.sin(tilt))<Math.max(.46,cam.right*36/width))return 'pen'
  const point=mouse(e,.06)
  for(const k of ['left','right']){
    if(inside(w[k],point)||inside(w[k],mouse(e,-.83)))return k
  }
}
function checkBooks(){
  if(!penHome&&!anim&&!loose&&!stable(w))fall()
}
function changeBook(k,x,z,a){
  const other=k==='left'?w.right:w.left
  const sign=k==='left'?-1:1
  const b={x:sign*clamp(sign*x,1.8,5.4),z:clamp(z,-1.58,1.58),a:clamp(a,-.8,.8)}
  if(separated(other,b)){
    w[k]=b;dirty=true;record=''
    if(phase==='plan')bot=spawn(w)
    checkBooks()
  }
}
function twist(){
  const [a,b]=[...touches.values()]
  return Math.atan2(b.z-a.z,b.x-a.x)
}
view.onpointerdown=e=>{
  if(!editable())return
  if(drag){
    if(touches.size!==1)return
    touches.set(e.pointerId,mouse(e))
    drag.twist=twist();drag.prev=rawAngle
    view.setPointerCapture(e.pointerId);return
  }
  const key=pick(e)
  if(!key)return
  e.preventDefault();unlock();toast=0;record=''
  const p=mouse(e),o=key==='pen'?pencil:w[key]
  touches.set(e.pointerId,p)
  drag={id:e.pointerId,key,dx:o.x-p.x,dz:o.z-p.z}
  rawAngle=o.a
  if(key==='pen'){anim=null;penHome=false;w.pen=null;dirty=true}
  view.setPointerCapture(e.pointerId);view.style.cursor='grabbing';note(392)
}
function moveDrag(e){
  if(!drag||!touches.has(e.pointerId))return
  touches.set(e.pointerId,mouse(e))
  if(touches.size===2)rawAngle=drag.prev+twist()-drag.twist
  const p=touches.get(drag.id)
  const x=p.x+drag.dx,z=p.z+drag.dz
  if(drag.key==='pen'){
    const a=clamp(rawAngle,-1.28,1.28)
    const obj={x:clamp(x,-cam.right+2.7,cam.right-2.7),z:clamp(z,-4,restZ+.9),a}
    const s=plan.proposed
    if(s&&distance(obj,s)<1.05&&Math.abs(s.a-a)<.28)obj.a=s.a
    choose(obj)
  }else changeBook(drag.key,x,z,rawAngle)
}
view.onpointermove=e=>{
  if(drag)moveDrag(e)
  else view.style.cursor=pick(e)?'grab':'default'
}
function drop(e){
  if(!drag||!touches.has(e.pointerId))return
  if(e.type==='pointerup')moveDrag(e)
  touches.delete(e.pointerId)
  if(drag.id!==e.pointerId)return
  const isPen=drag.key==='pen'
  drag=null;touches.clear();view.style.cursor='default';ready=0
  if(isPen){
    if(e.type==='pointercancel')moveTo(HOME(),true)
    else release()
  }
}
view.onpointerup=view.onpointercancel=drop
view.onwheel=e=>{
  if(remote||anim)return
  const key=drag?.key||pick(e)
  if(!key)return
  e.preventDefault()
  const delta=Math.sign(e.deltaY)*.078
  if(drag)rawAngle+=delta
  if(key==='pen'){
    choose({...pencil,a:clamp(pencil.a+delta,-1.28,1.28)})
    if(!drag&&!penHome)checkBooks()
  }else changeBook(key,w[key].x,w[key].z,w[key].a+delta)
}
reset()
addEventListener('resize',()=>{resize();if(penHome&&!anim)choose(HOME())})
function openScreen(home,live){
  atHome=home
  cameraView=remote=live
  document.body.classList.toggle('home',home)
  document.body.classList.toggle('live',live)
  message($('modeTitle'),live?'实物模式':'沙盒模式')
  measured=null
  resize();reset()
}
const sensor=cameraControl((active,data)=>{
  if(active!==remote)openScreen(false,active)
  measured=data
})
function returnHome(){
  if(remote)sensor.close()
  openScreen(true,false)
}
$('home').onclick=returnHome
$('sandbox').onclick=()=>{openScreen(false,false);unlock();note(660)}
$('physical').onclick=()=>{sensor.enter();unlock();note(523)}
function observe(dt){
  if(!remote)return false
  const reading=measured&&performance.now()-measured.at<420&&measured.seen
  if(!reading&&w.pen){
    occluded+=dt
    if(occluded<.5)return true
    penHome=true;choose(HOME())
  }
  if(reading&&!w.pen){
    penHome=false
    const a=clamp(measured.angle??0,-.35,.35)
    choose({x:0,z:.1,a})
  }
  occluded=0
  return false
}
function stepPencil(dt){
  if(loose){
    loose.vy-=w.g*dt
    loose.y+=loose.vy*dt
    loose.spin+=loose.dir*w.g*.34*dt
    loose.pitch=clamp(loose.pitch+loose.spin*dt,-1.55,1.55)
    if(loose.y< -5.4){loose=null;penHome=true;choose(HOME())}
  }
  if(!anim)return
  anim.t+=dt
  const {start:p,end:q}=anim,u=smooth(anim.t/anim.duration)
  pencil={x:mix(p.x,q.x,u),z:mix(p.z,q.z,u),a:mix(p.a,q.a,u)}
  if(u===1){
    const ended=anim.returning;anim=null
    choose(pencil);if(!ended)release()
  }
}
function simulateStep(){
  age+=STEP
  stepPencil(STEP)
  if(phase==='light'){
    if(!stable(w)||drag?.key==='pen'){bot=spawn(w);set('plan');dirty=true}
    else if(age>1)set('run')
  }else if(phase==='run'){
    if(drag?.key==='pen')w.pen=null
    if(command.kind==='bridge'&&!stable(w)&&bot.grounded&&inside(w.left,bot,.14)){
      bot=spawn(w);set('plan');dirty=true;status('桥面消失，留在岸边')
      return
    }
    step(w,command,bot)
    if(bot.status!=='moving'){
      const outcome=b=>b.status==='won'?'到达':b.collided?'撞壁':b.status==='fell'?'坠落':'偏离'
      record='预测 '+outcome(predicted.end)+' '+predicted.time.toFixed(2)+' s　·　实际 '+outcome(bot)+' '+bot.time.toFixed(2)+' s'
    }
    if(bot.status==='won'){
      set('celebrate')
      ;[523,659,784,988,1047,1319].forEach((f,i)=>note(f,i*.107))
    }else if(bot.status!=='moving'){
      set('rescue');note(187)
    }
  }else if(phase==='rescue'&&age>.64){
    bot=spawn(w);set('plan');dirty=true;status('已返回岸边，重新预演路线')
  }else if(phase==='celebrate'&&age>1.24)set('won')
}
function position(el,x,y,z){
  const v=new T.Vector3(x,y,z).project(cam)
  el.style.left=(1+v.x)*width*.5+'px';el.style.top=offsetY+(1-v.y)*height*.5+'px'
}
function message(el,s){if(el.textContent!==s)el.textContent=s}
function tick(dt){
  clock+=dt;toast-=dt
  if(atHome){
    drawCover(reducedMotion.matches?0:clock)
    renderer.render(scene,cam)
    return
  }
  const hold=observe(dt)
  if(!hold){
    acc+=dt
    while(acc>=STEP){simulateStep();acc-=STEP}
  }
  if(dirty)recompute()
  let planned=phase==='plan'
  seen=stable(w)&&drag?.key!=='pen'
  const done=phase==='celebrate'||phase==='won'
  if(planned&&plan.choice&&!drag&&!focus&&!anim&&!loose&&!hold){
    ready+=dt
    if(ready>(seen?.68:1.42)){begin(plan.choice);planned=false}
  }else ready=0
  const p=loose||pencil
  pen.position.set(p.x,loose?.y??(.255+(penHome&&!anim?.07*Math.sin(clock*2.2):0)),p.z)
  pen.rotation.set(0,-p.a,-(loose?.pitch||0),'YXZ')
  pen.visible=!remote||!penHome
  cursorGlow.visible=penHome||drag?.key==='pen'
  const active=phase==='light'||phase==='run'
  deck.visible=seen
  if(seen){
    deck.position.set(p.x,.255,p.z);deck.rotation.y=-p.a
    tiles.forEach((tile,i)=>{
      const u=phase==='light'?smooth((age-i*.04)*3):1
      tile.scale.setScalar(Math.max(.001,u));tile.position.y=.207+.18*Math.sin(pi*u)
    })
    const spot=at(p,4.5*clamp(age/.8)-2.25)
    spark.position.set(spot.x,.85,spot.z)
  }
  spark.intensity=phase==='light'?3:0
  for(const [i,b] of [w.left,w.right].entries()){
    const o=books[i];o.position.set(b.x,0,b.z);o.rotation.y=-b.a
    rings[i].visible=planned&&!seen&&!!plan.proposed
    if(plan.proposed){
      const target=at(plan.proposed,i?HALF:-HALF)
      rings[i].position.set(target.x,.125+.024*Math.sin(clock*3),target.z)
    }
  }
  const finish=goal(w)
  star.parent.position.set(finish.x,.07,finish.z)
  star.position.y=1.39+.125*Math.sin(clock*2.7)+(done?1.15:0)
  star.rotation.y=.53*Math.sin(clock*1.75);star.rotation.x=-.19;star.scale.setScalar(done?.51:1)
  const walking=phase==='run'&&bot.grounded&&!hold
  let {x,y,z}=bot
  const platform=distance(bot,finish)
  y+=.064+.205*smooth((.74-platform)/.43)
  if(phase==='celebrate')y+=.52*Math.abs(Math.sin(pi*age/.62))
  if(phase==='rescue'){
    const u=smooth(age/.64),o=start(w)
    x=mix(x,o.x,u);z=mix(z,o.z,u);y=mix(y,.065,u)
    robot.base.scale.setScalar(Math.abs(2*u-1)**3)
  }else robot.base.scale.setScalar(1)
  robot.base.position.set(x,y,z)
  robot.base.rotation.z=bot.y<0?Math.min(2,-bot.y*.75):0
  robot.move(clock,walking?1:0,done?0:active?bot.direction-.31:.53,done||planned)
  traces.draw(clock,show&&(planned||active)&&!hold,active?command.kind:focus,active)

  confetti.forEach(({o,x,y,z},i)=>{
    o.visible=phase==='celebrate'
    if(o.visible){
      o.position.set(finish.x+x*age,1.55+y*age-5*age*age,finish.z+z*age)
      o.scale.set(.048,.117,.049).multiplyScalar(1-age/1.25);o.rotation.z=i+age*8
    }
  })
  particles.forEach(({o,x,z,t:offset},i)=>{
    const u=(clock*.23+offset)%1
    o.visible=Math.abs(x)>1.65||active||done
    o.scale.set(.029,.055,.029).multiplyScalar(Math.sin(u*pi))
    o.position.set(x+.18*Math.sin(clock*2+offset),u*(i%2?2.44:1.55)+.08,z)
  })
  const bubble=$('bubble'),chev=$('chev')
  position(bubble,x+.12,y+(done?2.89:1.96)+.05*Math.sin(clock*2.7),z)
  bubble.style.transform=done?'translate(-71%,-100%)':'translate(-25%,-100%)'
  const showBubble=phase==='won'||(planned&&!drag&&!focus&&!anim&&!seen&&!loose)
  bubble.style.opacity=showBubble?'1':'0'
  message(bubble,done?'拿到星星啦！':plan.choice?'我能跳过去！':plan.proposed?'帮我搭座桥吧！':'太远啦，拉近一点！')
  chev.hidden=!penHome||!!anim||remote||!planned
  position(chev,p.x,1.03,p.z)
  for(const b of routes){
    b.disabled=!planned
    b.classList.toggle('current',!planned&&b.dataset.route===command?.kind)
  }
  $('gravity').disabled=!planned
  $('predictions').classList.toggle('airborne',active&&command.kind==='jump')
  $('predictions').classList.toggle('muted',!planned)
  const metrics=active?'预计耗时 '+predicted.time.toFixed(2)+' s　·　已行动 '+bot.time.toFixed(2)+' s':
    '起跳跨度 '+plan.gap.toFixed(2)+'　·　最远跳距 '+plan.jump.cmd.reach.toFixed(2)
  message($('metrics'),record||metrics)
  let hint='拖动铅笔，连接两本书'
  if(!plan.proposed)hint='笔不够长，试着拉近两本书'
  if(remote)hint='在两本书间放好实物笔'
  if(toast>0)hint=tipText
  if(focus){
    const selected=plan[focus]
    hint=focus==='bridge'&&!seen?(selected?'预演搭桥，等待铅笔就位':'跨度过大，移动书本'):
      selected?.ok?'预计 '+selected.time.toFixed(1)+' 秒到达，点击执行':selected?.end.collided?'预计撞上书壁':'预计会掉进峡谷'
  }
  if(ready>0)hint=seen?'桥面稳定，准备出发':'可以跳过，准备起跳'
  if(drag?.key==='pen')hint=stable(w)?'两端就位，松手搭桥':supports(w).some(Boolean)?'还差一端':'对准两个光环'
  else if(drag)hint='跨度 '+plan.gap.toFixed(2)+'　'+(plan.jump.ok?'可以跳过':plan.proposed?'可以搭桥':'笔不够长')
  if(phase==='light')hint='桥面已点亮 · 选择搭桥'
  if(phase==='run')hint=({jump:'正在尝试跳跃',walk:'正在尝试直走',bridge:w.pen?'正在过桥，试试撤笔':'桥面已消失'})[command.kind]
  if(bot.y<-.03)hint=bot.collided?'撞到书壁，失去支撑':'失去支撑，正在坠落'
  if(phase==='rescue')hint='重新回到起点'
  if(hold)hint='视线受阻，等待确认'
  if(done)hint='到达终点 · 获得星星'
  message($('status'),hint)
  const btn=$('auto')
  btn.hidden=!!(!done&&(remote&&(!focus||focus==='bridge')||phase==='rescue'||active&&(remote||!w.pen)))
  btn.disabled=!!(drag||loose||(!anim&&!plan.proposed&&!seen&&!done&&(focus==='bridge'||(!focus&&!plan.choice))))
  message(btn,done?'再玩一次':active?'撤走铅笔':focus==='walk'?'试走':focus==='jump'?'试跳':anim?'取消':seen?'出发':plan.choice&&!focus?'立即跳跃':'自动搭桥')
  renderer.render(scene,cam)
}
// The cover reuses the live meshes without advancing a game or asking for input.
function drawCover(t){
  const p=plan.proposed
  const y=.085*Math.sin(t*1.35)
  for(const [i,b] of [w.left,w.right].entries()){
    books[i].position.set(b.x,y,b.z)
    books[i].rotation.y=-b.a
    rings[i].visible=false
  }
  traces.draw(t,false)
  pen.visible=deck.visible=true
  pen.position.set(p.x,y+.255,p.z)
  pen.rotation.set(0,-p.a,0,'YXZ')
  deck.position.copy(pen.position);deck.rotation.y=-p.a
  for(const [i,tile] of tiles.entries()){
    tile.scale.setScalar(1)
    tile.position.y=.207+.02*Math.sin(4*t-i*.46)
  }
  cursorGlow.visible=false
  spark.position.set(Math.sin(t*1.7)*2.25,y+.8,.2)
  spark.intensity=1.15
  const finish=goal(w)
  star.parent.position.set(finish.x,y+.07,finish.z)
  star.position.y=1.4+.12*Math.sin(t*2.7)
  star.rotation.set(-.16,.55*Math.sin(t*1.6),0)
  star.scale.setScalar(1)
  robot.base.scale.setScalar(1.26)
  robot.base.rotation.z=0
  robot.base.position.set(0,y+.51,p.z)
  robot.move(t,0,.24*Math.sin(t*.98),true)
  confetti.forEach(({o})=>o.visible=false)
  particles.forEach(({o,x,z,t:offset},i)=>{
    const u=(t*.16+offset)%1
    o.visible=true
    o.scale.set(.036,.066,.036).multiplyScalar(Math.sin(u*pi))
    o.position.set(x+.16*Math.sin(t+offset),u*(i%2?3.16:1.9),z)
  })
}
let last=performance.now()
function frame(now){
  const dt=clamp((now-last)/1000,0,.10);last=now
  tick(dt);requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
