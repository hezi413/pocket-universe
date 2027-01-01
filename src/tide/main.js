import {terrain,sample,defaultIsland,dist,clamp,inside} from './map.js'
import {createWorld,step,edit,names,DT,FAST,SLOW,EBB} from './sim.js'
import {graphics} from './graphics.js'
import {inputs} from './inputs.js'
import {sketchPanel,creation} from './sketch.js'

const $=id=>document.getElementById(id),view=$('world'),modal=$('modal')
const text=(el,t)=>{if(el.textContent!==t)el.textContent=t}
const press=(id,on)=>$(id).setAttribute('aria-pressed',String(on))
let display
try{display=graphics(view,$('sky'))}catch(e){$('error').hidden=false;throw e}
let ui={},s,base,source,acc=0,last=performance.now(),toast='',until=0,drag=null,undo=[],lastPlan
const now=()=>performance.now()*.001
function notice(t,d=3){toast=t;until=now()+d}
const launch=new URLSearchParams(location.search)
const fromWorkshop=location.protocol!=='file:'&&launch.has('photo')
const stop=inputs({enter,changeWater,dismiss,fromWorkshop})
function dismiss(){
  stop()
  ui.draw=false
  document.body.classList.remove('creating')
  modal.close()
}
function dialog(id,title){
  for(const k of ['capture','history','speech','experiment','workshop'])$(k).hidden=k!==id
  text($('modalTitle'),title);modal.showModal()
}
modal.oncancel=e=>{e.preventDefault();dismiss()}
$('close').onclick=dismiss
$('photo').onclick=()=>dialog('capture','从桌面生成')
$('mic').onclick=()=>dialog('speech','用声音改变水位')
$('compare').onclick=()=>dialog('experiment','同一起点，四次实验')
for(const b of document.querySelectorAll('[data-exp]'))b.onclick=()=>{
  const key=b.dataset.exp
  dismiss();enter(sample(),'对照实验')
  changeWater(key==='slow'?SLOW:FAST)
  if(key==='early'||key==='late'){
    const seconds=key==='early'?1:8
    for(let i=0;i<seconds*60;i++)step(s)
    modify('island',defaultIsland(s.map),'绕行 '+seconds+' 秒后加岛')
  }
  ui.paused=true;ui.slowUntil=0
  notice(b.firstChild.textContent+' · 点击右上角播放，观察决定',5)
}
$('journal').onclick=()=>{
  const el=$('history');el.replaceChildren()
  for(const [k,v] of [['到过',s.visited],['路线记忆',s.memory]]){
    const p=document.createElement('p');p.textContent=k+'　'+(v.join('、')||'暂无');el.append(p)
  }
  const list=document.createElement('ol')
  for(const entry of s.log){
    const li=document.createElement('li'),time=document.createElement('time')
    time.textContent=entry.time.toFixed(1)+' s';li.append(time,entry.event);list.append(li)
  }
  el.append(list);el.scrollTop=0;dialog('history','决策记录')
}
function enter(map=sample(),label='示例世界',home=false,transition=null){
  base=structuredClone(map);source=label
  s=createWorld(structuredClone(base))
  ui={home,follow:false,draw:false,preview:true,filter:null,paused:false,fast:true,slowUntil:0}
  drag=null;undo=[];acc=0;until=0
  document.body.classList.toggle('welcome',home)
  text($('brand'),home?'Pocket Universe':'返回首页')
  text($('source'),label)
  view.style.cursor=''
  lastPlan=null
  if(!home)notice('点「造物」画一座岛，或给小机器人造艘船',4)
  if(!home&&label.endsWith('生成')&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
    ui.birth=now();ui.transition=transition
    notice('书岛正在成形 · 书与笔来自标记，建筑与山路由游戏生成',3)
  }
}
$('start').onclick=()=>enter()
$('home').onclick=()=>enter(sample(),'示例世界',true)
$('restart').onclick=()=>enter(base,source)
$('pause').onclick=()=>{
  ui.paused=ui.filter?false:!ui.paused
  ui.filter=null;until=0
}
$('follow').onclick=()=>{ui.follow=!ui.follow}
$('pace').onclick=()=>{
  ui.fast=!ui.fast
  if(s.rate>0&&s.water<.58)changeWater(ui.fast?FAST:SLOW)
  else notice(ui.fast?'快速涨水 · 全程约 4.1 模拟秒':'慢速涨水 · 全程约 15 模拟秒')
}
function changeWater(rate,spoken=''){
  ui.filter=null;ui.paused=false;ui.draw=false;ui.birth=null;ui.transition=null;ui.fast=rate>0?rate>.25:ui.fast
  ui.slowUntil=rate>0?s.clock+2.3:0
  edit(s,'rate',rate,spoken?'语音「'+spoken+'」':rate<0?'退水':ui.fast?'快速涨水':'缓慢涨水')
  notice(spoken?'听到了「'+spoken+'」':rate<0?'水位开始下降':'点「造物」暂停时间，试着改变路线',2.4)
}
$('rise').onclick=()=>changeWater(ui.fast?FAST:SLOW)
$('ebb').onclick=()=>changeWater(EBB)
$('gravity').onclick=()=>{ui.filter=null;edit(s,'g',s.g===12?6:12,'切换重力');notice(s.g===6?'重力减半 · 重新估算跳距':'已恢复标准重力')}
function modify(key,value,label){
  undo.push([key,s.map[key]]);if(undo.length>30)undo.shift()
  ui.filter=null;edit(s,key,value,label)
}
sketchPanel(()=>{
  cancelDrag()
  ui.draw=true
  ui.birth=null
  ui.transition=null
  ui.filter=null
  until=0
  document.body.classList.add('creating')
  dialog('workshop','造物')
},(strokes,description)=>{
  const {key,value}=creation(s.map,s.pos,strokes,description)
  if(key==='boat'&&s.aboard){
    text($('ability'),'正在渡河，等机器人上岸后再换船')
    return
  }
  if(key==='island'){
    const points=strokes.flat().map(([clientX,clientY])=>display.mouse({clientX,clientY},value.y))
    const placement=surface(points)
    if(validIsland(placement))Object.assign(value,placement)
  }
  dismiss()
  modify(key,value,'造物「'+value.description+'」')
  if(key==='sculpture'){
    notice('雕塑已放在港口前的水面上')
  }else{
    const boat=s.plan?.options.find(route=>route.kind==='boat')
    if(key==='island')notice('落脚点已生成，拖动可调整位置')
    else if(boat)notice(boat.ok?'已比较乘船和其他路线，点击上方路线预演':'暂时无法乘船 · '+boat.reason,4)
    else notice('船已靠岸，跨河时会考虑乘船')
  }
})
$('undo').onclick=()=>{
  if(s.aboard&&undo.at(-1)?.[0]==='boat'){notice('正在渡河，上岸后可撤销');return}
  const pair=undo.pop();if(!pair)return
  ui.filter=null;edit(s,pair[0],pair[1],'撤销上次编辑');notice('已撤销，时间和电量继续保留')
}
function surface(points){
  const xs=points.map(p=>p.x),zs=points.map(p=>p.z)
  const x=(Math.min(...xs)+Math.max(...xs))/2,z=(Math.min(...zs)+Math.max(...zs))/2
  const p={...defaultIsland(s.map),x,z}
  if(points.length>3)p.r=clamp(Math.max(...points.map(q=>dist(p,q))),.48,.97)
  if(dist(p,defaultIsland(s.map))<.45)Object.assign(p,{x:terrain(s.map).mid.x,z:terrain(s.map).mid.z})
  return p
}
function validIsland(p){
  return !inside(s.map.L,p,-.25)&&!inside(s.map.R,p,-.25)&&Math.hypot(p.x/8.3,p.z/5)<=1
}
function cancelDrag(){
  drag=null;ui.draft=null
  view.style.cursor=''
}
view.onpointerdown=e=>{
  if(ui.home||drag||ui.birth)return
  const key=display.hit(e)
  if(!key)return
  ui.filter=null;until=0
  const y=key==='pen'?.5:.81
  drag={key,id:e.pointerId,point:display.mouse(e,y),y}
  view.setPointerCapture(e.pointerId)
  view.style.cursor='grabbing'
}
view.onpointermove=e=>{
  if(ui.home)return
  if(!drag){view.style.cursor=display.hit(e)?'grab':'';return}
  if(drag.id!==e.pointerId)return
  const {key,y,point}=drag,p=display.mouse(e,y)
  const o=s.map[key]
  const q={...o,x:clamp(o.x+p.x-point.x,-6.5,6.5),z:clamp(o.z+p.z-point.z,-3,4)}
  if(key==='pen'){
    const t=terrain(s.map)
    if(dist(t.mid,q)<.55){q.x=t.mid.x;q.z=t.mid.z;q.a=Math.atan2(t.right.z-t.left.z,t.right.x-t.left.x)}
  }
  ui.draft={[key]:q}
}
view.onpointerup=e=>{
  if(!drag||drag.id!==e.pointerId)return
  const key=drag.key
  if(ui.draft){
    if(key==='island'){
      if(validIsland(ui.draft.island))modify('island',ui.draft.island,'移动小岛')
      else notice('请将小岛放在书本之外的水面上')
    }else{
      modify('pen',ui.draft.pen,'移动了笔')
      notice(terrain(s.map).supports.every(Boolean)?'两端已搭稳':'笔桥断开，试着移回两本书之间')
    }
  }
  cancelDrag()
}
view.onpointercancel=cancelDrag
view.onwheel=e=>{
  if(!ui.home&&!drag&&display.hit(e)==='pen'){
    e.preventDefault()
    modify('pen',{...s.map.pen,a:clamp(s.map.pen.a+Math.sign(e.deltaY)*.075,-1.56,1.56)},'旋转笔桥')
  }
}
addEventListener('keydown',e=>{
  if(e.ctrlKey||e.metaKey||e.altKey||e.repeat||modal.open||ui.home)return
  if(e.key==='Escape'){cancelDrag();ui.filter=null;return}
  const id=({KeyR:'restart',Space:'pause',KeyG:'gravity',KeyD:'create',KeyZ:'undo'})[e.code]
  if(id){e.preventDefault();$(id).click()}
})
function slow(){return s.clock<ui.slowUntil&&s.active}
function paused(){return ui.paused||modal.open||ui.draw||!!drag||!!ui.filter}
function hud(){
  const plan=s.plan
  if(plan!==lastPlan){
    lastPlan=plan;ui.filter=null
    const nav=$('paths');nav.replaceChildren()
    for(const route of plan?.options||[]){
      if(route.kind==='walk'&&plan.options.length===1)continue
      const button=document.createElement('button'),em=document.createElement('em')
      button.classList.toggle('valid',route.ok);button.classList.toggle('selected',plan.chosen===route)
      em.textContent=route.reason||route.cost.toFixed(1)+'s'
      button.append(names[route.kind],em)
      button.dataset.kind=route.kind
      button.onclick=()=>{
        if(route.reason==='待画岛'){$('create').click();return}
        ui.filter=ui.filter===route.kind?null:route.kind;until=0
      }
      nav.append(button)
    }
  }
  for(const b of $('paths').children)b.setAttribute('aria-pressed',String(ui.filter===b.dataset.kind))
  text($('goal'),s.fall?'落水救援':s.charging?'正在充电':s.job==='safe'&&!s.active&&s.plan?.chosen?'高地避险':plan?.goal.name||'重新规划')
  text($('why'),s.aboard?'正在乘船 · 靠岸后继续走':s.why)
  text($('energy'),Math.round(s.energy)+'%')
  $('cell').style.width=s.energy+'%';$('cell').style.background=s.energy<35?'#ffbb6e':''
  text($('time'),s.clock.toFixed(1)+' s')
  text($('level'),'水位 '+(s.water>=0?'+':'')+s.water.toFixed(2))
  text($('pace'),ui.fast?'快速':'慢速')
  text($('gravity').querySelector('span'),s.g===6?'低重力':'重力')
  $('undo').disabled=!undo.length
  const stopped=!!(ui.paused||ui.filter||ui.draw)
  press('gravity',s.g===6);press('create',ui.draw);press('follow',ui.follow);press('pause',stopped)
  $('pause').querySelector('use').setAttribute('href',stopped?'#i-start':'#i-pause')
  let msg=source==='示例世界'?'点「造物」画岛或造船':'书与笔来自标记，山路与建筑由游戏生成'
  if(s.job==='safe')msg=s.active?'点「造物」试着改变路线':'可以退水，让机器人继续探索'
  if(slow())msg='慢镜头 ×0.18　此时画岛，看看它会不会改道'
  if(ui.paused)msg='时间暂停 · 可编辑地形，再按播放继续'
  if(ui.filter)msg='正在预演'+names[ui.filter]+' · 再点一次返回'
  if(ui.draft?.pen)msg=terrain({...s.map,...ui.draft}).supports.every(Boolean)?'两端已搭稳':'铅笔需要横跨两本书'
  if(now()<until)msg=toast
  text($('message'),msg)
}
if(location.protocol==='file:')$('backWorkshop').href='workshop.html'
enter(sample(),'示例世界',!launch.has('draw'))
if(fromWorkshop)$('photo').click()
else if(launch.has('draw'))$('create').click()
function frame(ts){
  const dt=Math.min(.12,Math.max(0,(ts-last)/1000));last=ts
  if(!ui.home){
    if(ui.birth&&ts*.001-ui.birth>1.8){ui.birth=null;ui.transition=null}
    if(!paused()&&!ui.birth){
      acc+=dt*(slow()?.18:1)
      while(acc>=DT){step(s);acc-=DT}
    }
    hud()
  }
  display.render(s,ui,ts*.001)
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
