import {workshopVoice} from './voice.js'
import {createRuntime} from './gizmo.js'
import {viewport} from './view.js'
import {example} from './example.js'
import localRail from '../../examples/workshop/local-railway.json'
import localDesk from '../../examples/workshop/local-desk.json'
import localPort from '../../examples/workshop/local-custom.json'
import apiRail from '../../examples/workshop/api-railway.json'
import apiDesk from '../../examples/workshop/api-desk.json'
import apiPort from '../../examples/workshop/api-custom.json'
import fastRail from '../../examples/workshop/fast-railway.json'
import fastDesk from '../../examples/workshop/fast-desk.json'
import fastPort from '../../examples/workshop/fast-custom.json'
import {compile} from './program.js'
import {playUI} from './play-ui.js'
import {conductor} from './conductor.js'
import {intent,viaDoors,checkIntent} from './intent.js'
import {chamber} from './room.js'
import {canEnter,nextStep} from './adventure.js'
import {editOps,partsOf,labelsOf} from './edits.js'
import {direct} from './direction.js'
import {sideSlots} from './values.js'
import {guidance,counters} from './game.js'
import {conditions,effects,forces} from './reactions.js'
import ember from '../../examples/workshop/ember.json'
import pulse from '../../examples/workshop/pulse.json'
import charge from '../../examples/workshop/charge.json'
import steps from '../../examples/workshop/steps.json'
import studio from '../../examples/workshop/studio.json'
import localPhoto from '../../examples/workshop/local-photo.json'
import apiPhoto from '../../examples/workshop/api-photo.json'
import localDevices from '../../examples/workshop/local-devices.json'
import apiDevices from '../../examples/workshop/api-devices.json'
import {pointCommand,reshape} from './point-command.js'
import {forms,remix} from './projection.js'
import {showMap} from './mapping.js'
import {alignEdges} from './photo-edges.js'
import {bindClick,execute} from './commands.js'

const $=id=>document.getElementById(id)
const icons={
  train:'M6 17V6Q6 3 12 3T18 6V17Q18 19 16 19H8Q6 19 6 17ZM6 11H18M12 5V11M9 15H9.1M15 15H15.1M8 19L6 22M16 19L18 22',
  rain:'M6 15a4.5 4.5 0 1 1 1-9 6 6 0 0 1 11 2 3.5 3.5 0 0 1 0 7M10 14l-1 3M14 15l-1 4M7 19l-1 2M17 18l-1 3',
  tide:'M2 10q3 3 6 0t6 0 7 0M2 15q3 3 6 0t6 0 7 0M2 20q3 3 6 0t6 0 7 0M9 5l3-3 3 3M12 2v5',
  volcano:'M2 20l7-12h6l7 12ZM7 12l4 2 3-3 4 3M7 5L4 3M12 4V1M17 5l3-2',
  bridge:'M2 17h20M5 21V5M19 21V5M2 10l3-4Q12 18 19 6l3 4M9 11v6M15 11v6',
  focus:'M8 3H3v5M16 3h5v5M3 16v5h5M16 21h5v-5M8 12a4 4 0 1 0 8 0 4 4 0 1 0-8 0',
  pause:'M8 5v14M16 5v14',play:'M7 4l12 8-12 8Z',plus:'M12 4v16M4 12h16',minus:'M4 12h16',
  magic:'M5 21l-2-2L16 6l2 2ZM14 8l2 2M6 2v6M3 5h6M19 13v6M16 16h6M19 1v3M17.5 2.5h3',
  restart:'M3 11a9 9 0 1 1 3 8M3 4v7h7',close:'M5 5l14 14M5 19L19 5',
  mic:'M9 5a3 3 0 016 0v7a3 3 0 01-6 0ZM5 11v1a7 7 0 0014 0v-1M12 19v3M9 22h6',
  cancelMic:'M6 6h12v12H6Z',
  sound:'M3 9h4l5-5v16l-5-5H3ZM16 8q4 4 0 8M19 5q7 7 0 14',
  silent:'M3 9h4l5-5v16l-5-5H3ZM16 9l6 6m0-6-6 6',
  send:'M3 11l18-8-7 18-3-7-8-3ZM11 14L21 3',
  photo:'M3 7h4l2-3h6l2 3h4v13H3ZM8 13a4 4 0 1 0 8 0 4 4 0 1 0-8 0',
  eye:'M2 12Q12-4 22 12Q12 28 2 12ZM9 12a3 3 0 1 0 6 0 3 3 0 1 0-6 0',
  paw:'M7 15q5-9 10 0c5 7-2 6-5 5-3 1-10 2-5-5ZM3 10a1.6 2 0 1 0 3 0 1.6 2 0 1 0-3 0M18 10a1.6 2 0 1 0 3 0 1.6 2 0 1 0-3 0M7 5a1.6 2 0 1 0 3 0 1.6 2 0 1 0-3 0M14 5a1.6 2 0 1 0 3 0 1.6 2 0 1 0-3 0'
}
function icon(el,k){
  el.querySelector('svg')?.remove()
  el.insertAdjacentHTML('afterbegin','<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+icons[k]+'"/></svg>')
}
document.querySelectorAll('[data-icon]').forEach(el=>icon(el,el.dataset.icon))
const composer=$('composer'),journal=$('journal'),provider=$('provider')
const effectNames={activate:'点亮',rain:'雨天',flood:'潮汐',ride:'乘车',bridge:'撤桥 / 恢复',erupt:'喷发'}
const localFile=location.protocol==='file:'
let runtime,current,paused=false,noticeTimer,queue=[],task,turn,images={},cloudModel,measurement
function toast(message,duration=3500){
  clearTimeout(noticeTimer)
  $('toast').hidden=!message
  $('toast').textContent=message
  noticeTimer=setTimeout(()=>$('toast').hidden=true,duration)
}
function effect(item){
  if(item.tappable)return 'tap'
  if(item.kind==='landmark'||item.switch)return 'activate'
  return runtime.spec.when[item.id]||({vehicle:'ride',rail:'ride',link:'bridge'})[item.type]||(item.kind==='volcano'?'erupt':'go')
}
function pick(item,p,part){
  if(!item||!runtime)return
  if(item.type==='actor'){track();return}
  if(item.type==='prop'&&!runtime.spec.room){
    hover(null)
    ui.select(item.id,part==='core'?undefined:part)
    if(item.tappable)return dispatch({op:'tap',target:item.id})
    if(!item.verbs?.length&&(runtime.spec.when[item.id]||item.switch||runtime.spec.projection?.portals.includes(item.id)))
      dispatch({op:effect(item),target:item.id})
    return
  }
  if(item.type==='prop')return dispatch({op:item.pad?'go':item.tappable?'tap':item.verbs?'use':'interact',target:item.id})
  ui.select()
  if(item.type==='land')dispatch({op:'go',target:p})
  else dispatch({op:effect(item),target:item.id})
}
function effectLabel(item){
  if(item.tappable)return '轻触'
  if(item.type==='link')return runtime.sim.removed.has(item.id)?'搭桥':'撤桥'
  if(item.kind==='landmark'||item.switch){
    if(runtime.spec.projection?.portals.includes(item.id))return '穿过星门'
    const link=runtime.spec.when[item.id]
    return link&&link!=='activate'?effectNames[link]:(runtime.sim.active.has(item.id)?'休眠':'唤醒')
  }
  return effectNames[effect(item)]||'前往'
}
function hover(item,x,y){
  const tip=$('tooltip')
  const hot=!!item&&(item.type!=='land'||!!item.sourceName)
  $('scene').classList.toggle('hot',!!hot)
  tip.hidden=!hot
  if(!hot)return
  const action=item.pad?'走过去踩下':item.tappable?'点击触发联动':item.verbs?.join(' / ')
  tip.textContent=(item.sourceName?item.sourceName+' → ':'')+item.name+' · '+(action||(item.type==='actor'?'跟随':item.type==='prop'?(item.sensor?'按下花键':item.station==='hub'?'启动核心':item.station?'转动棱镜':'查看互动'):effectLabel(item)))
  tip.style.left=Math.min(innerWidth-tip.offsetWidth-8,x+12)+'px'
  tip.style.top=Math.max(10,y-46)+'px'
}
const view=viewport($('scene'),$('sky'),pick,hover)
const ui=playUI({get:()=>({runtime,current,paused,pause,exit:manualExit}),dispatch,view,toast,effect,effectLabel,takeOver})
const voice=workshopVoice({mic:$('mic'),speaker:$('speaker'),input:$('ask'),toast,icon,submit:()=>submitCommand(true)})
let spokenPlan=false,spokenDelivery
const agent=conductor({get:()=>runtime,toast(message,duration){
  toast(message,duration)
  if(spokenPlan&&message&&!agent.active){
    spokenPlan=false
    voice.reply(message)
  }
},exit:leaveRoom,edit:steps=>ui.edit({op:'plan',steps},true),
  bind:c=>{current.program=bindClick(runtime.spec,current.program,c)}})
function takeOver(){
  voice.cancel()
  voice.hush()
  spokenPlan=false
  spokenDelivery=null
  cancelTurn()
  agent.stop()
}
function manualExit(){takeOver();leaveRoom()}
$('takeOver').onclick=()=>{takeOver();runtime.sim.action('stop');toast('已接手')}
$('perform').onclick=$('roomAgent').onclick=()=>{cancelTurn();agent.perform()}
$('roomRain').onclick=()=>dispatch({op:'rain'})
$('roomFlood').onclick=()=>dispatch({op:'flood'})
$('oneStep').onclick=agent.hint
let elapsed=0,frameTime=0
let outdoors,switching=false,roomKey
function roomStatus(){
  const {room}=runtime.spec
  if(room.custom){
    const g=runtime.sim.game,key=[g.revision,g.error,g.rain,g.flood].join(' ')
    if(roomKey===key)return
    roomKey=key
    $('lit').textContent=g.error?'已暂停':g.won?'已完成':'操作 '+g.uses+' 次'
    $('hint').textContent=guidance(g,true)
    $('roomValues').textContent=counters(g)
    $('roomRain').textContent=g.rain?'雨天 · 放晴':'晴天 · 降雨'
    $('roomFlood').textContent=g.flood?'涨潮 · 退水':'退潮 · 涨水'
    for(const b of $('lenses').children)b.setAttribute('aria-pressed',g.last?.id===b.dataset.id&&g.last.verb===b.dataset.verb)
    $('roomAgent').textContent=g.won?'返回地面':'交给伙伴'
    return
  }
  const key=room.plant?room.state.lights:room.state.turns.join('/')+room.state.solved
  if(key===roomKey)return
  roomKey=key
  if(room.plant){
    const {state}=room
    $('lit').textContent=room.lit+' / 9'
    $('hint').textContent=state.solved?'温室绽放 · 出门跳得更高':'按键翻转十字邻格 · 点亮全部'
    for(const [i,button] of [...$('lenses').children].entries())
      button.setAttribute('aria-pressed',!!(state.lights&(1<<i)))
    return
  }
  const solved=room.state.solved,ready=room.lit===3
  $('lit').textContent=room.lit+' / 3'
  $('hint').textContent=solved?'核心已充能 · 返回地面获得防护':ready?'光路接通 · 启动中央核心':'把三个箭头转向能量核心'
  for(const [i,button] of [...$('lenses').children].entries()){
    button.setAttribute('aria-pressed',i===3?solved:room.state.turns[i]%4===0)
  }
}
function roomUI(active){
  document.body.classList.toggle('indoor',active)
  $('roomHud').hidden=$('leaveRoom').hidden=!active
  $('library').disabled=active
  $('title').textContent=runtime.spec.title
  $('follow').setAttribute('aria-pressed',view.follow)
  if(active){
    roomKey=null
    $('roomTitle').textContent=runtime.spec.room.name
    const garden=!!runtime.spec.room.plant
    $('lenses').classList.toggle('keys',garden)
    const custom=!!runtime.spec.room.custom
    const weather=key=>custom&&[...runtime.spec.game.rules.values()].some(rule=>rule.reads.has(key))
    $('roomRain').hidden=!weather('rainy')&&!(custom&&runtime.spec.game.rules.has('weather||'))
    $('roomFlood').hidden=!weather('flooded')
    $('roomValues').hidden=!custom||!runtime.sim.game?.game.labels.length
    $('roomAgent').hidden=!custom
    $('roomHint').hidden=!garden&&!custom
    if(custom)$('ask').placeholder='说出机关和动作，或让伙伴完成挑战'
    $('library').textContent='室内探索 · Esc 返回'
    $('lenses').replaceChildren()
    for(const p of runtime.spec.props)for(const verb of p.verbs||['']){
      const b=document.createElement('button')
      b.dataset.id=p.id
      b.dataset.verb=verb
      b.textContent=verb?p.name+' · '+verb:garden?p.name.slice(0,-2):p.pad?'踩下 · '+p.name:p.tappable?'轻触 · '+p.name:p.name
      if(custom)b.style.setProperty('--device',p.color)
      b.onclick=()=>dispatch({op:verb?'use':p.pad?'go':p.tappable?'tap':'interact',target:p.id,verb})
      $('lenses').append(b)
    }
    roomStatus()
  }
  pause(false)
  hover(null)
  toast('')
}
async function enterRoom(id){
  if(switching||outdoors)return
  const {spec,sim}=runtime
  sim.journey.door=null
  switching=true
  ui.release()
  cancelTurn()
  try{
    const building=spec.props.find(o=>o.id===id)
    const room=chamber(spec,building,sim.journey.rooms.get(id),sim.game)
    const next=await createRuntime(room)
    outdoors={runtime,queue,elapsed,ui:ui.snapshot(),camera:view.snapshot(),library:$('library').textContent}
    view.load(next)
    runtime=next;queue=[];elapsed=0
    ui.reset();roomUI(true)
  }catch(err){toast('未能进入 · '+err.message)}
  finally{switching=false}
}
function leaveRoom(){
  if(!outdoors||switching)return
  cancelTurn()
  ui.release()
  const previous=runtime,{state,building,plant,custom}=previous.spec.room
  ;({runtime,queue,elapsed}=outdoors)
  const {sim:s}=runtime
  const prior=s.journey.rooms.get(building)
  s.journey.rooms.set(building,structuredClone(state))
  const earned=state.solved&&!prior?.solved
  if(earned){
    if(plant)s.pollen=true
    else s.shield=true
    s.active.add(building)
    s.journey.burst={id:building,kind:'visit',t:s.t}
  }
  s.message=!earned?'已返回地面':plant?'获得弹跳花粉 · 空格跳得更高':'获得一次防护 · 可抵消冲击掀飞'
  if(custom)s.install(previous.sim.game,'exit')
  s.log.unshift(s.message)
  runtime.sync()
  view.load(runtime,current.jpeg,outdoors.camera)
  previous.dispose()
  $('library').textContent=outdoors.library
  roomUI(false);ui.reset(outdoors.ui)
  outdoors=null
}
$('leaveRoom').onclick=manualExit
$('roomHint').onclick=()=>{
  if(runtime.spec.room.custom)return agent.hint()
  const next=runtime.spec.room.suggestion
  toast(next?'试试按下「'+next+'」':'九盏灯已经全部点亮')
}

const ops=[...document.querySelectorAll('[data-op]')]
function tick(ts){
  const dt=Math.min(.12,(ts-frameTime)/1000);frameTime=ts
  if(runtime){
    const {sim:s}=runtime
    if(!paused&&!switching&&!document.querySelector('dialog[open]')){
      elapsed+=dt
      while(elapsed>=1/60){
        runtime.step();elapsed-=1/60
        if(spokenDelivery){
          const j=s.journey
          if(j.done.has(spokenDelivery.index)){
            voice.reply(s.message)
            spokenDelivery=null
          }else if(!j.work||j.index!==spokenDelivery.index){
            voice.reply('委托还没有完成，我先停下了')
            spokenDelivery=null
          }else if(j.cargo!==spokenDelivery.cargo){
            spokenDelivery.cargo=j.cargo
            voice.reply('已带上'+j.cargo+'，去'+j.work.o.name)
          }
        }
        if(s.journey.door){enterRoom(s.journey.door);break}
        agent.tick()
        if(s!==runtime.sim)break
        while(queue.length&&s.t>=queue[0].time){
          const job=queue.shift()
          dispatch(job.request,true)
          if(job.interval)schedule({...job,time:job.time+job.interval})
        }
      }
      runtime.sync()
    }
    else ui.release()
    ui.tick()
    if(runtime.spec.room)roomStatus()
    view.draw(ts*.001)
    const thought=(s.light?'低重力 · ':'')+(s.dash?'冲刺 · ':'')+s.message
    if($('thought').textContent!==thought)$('thought').textContent=thought
    if($('auto').getAttribute('aria-pressed')!==String(s.auto))$('auto').setAttribute('aria-pressed',s.auto)
    for(const button of ops){
      const key=button.dataset.op
      const on=key==='bridge'?s.removed.size>0:key==='ride'?s.actor.seated:s[key]
      if(button.getAttribute('aria-pressed')!==String(!!on))button.setAttribute('aria-pressed',!!on)
      const names={bridge:['撤桥',runtime.spec.projection?.bridgeId?'搭笔桥':'复桥'],rain:['下雨','停雨'],flood:['涨水','退水']}[key]
      if(names&&button.lastChild.textContent!==names[+!!on])button.lastChild.textContent=names[+!!on]
    }
  }
  requestAnimationFrame(tick)
}
function pause(state){
  paused=state
  icon($('pause'),state?'play':'pause')
  $('pause').title=state?'继续':'暂停'
  $('pause').setAttribute('aria-label',$('pause').title)
}
function track(){
  view.track()
  $('follow').setAttribute('aria-pressed',view.follow)
}
function cancelTurn(){
  if(turn)$('agentBar').hidden=true
  turn?.abort()
  turn=null
  $('mic').disabled=$('send').disabled=false
}
function schedule(job){
  queue.push(job)
  queue.sort((a,b)=>a.time-b.time)
}
function dispatch(request,scheduled=false){
  if(!runtime||switching)return
  if(!scheduled)takeOver()
  if(request.op==='solve')return agent.perform()
  if(request.op==='goal')return agent.achieve(request)
  request=viaDoors(request,runtime.sim.game,!!runtime.spec.room)
  if(request.op==='removeGame'){
    if(!runtime.sim.game||runtime.spec.room)return toast('请在地面上选择当前玩法')
    ui.install(undefined)
    return toast('已移除这套玩法，可以撤销')
  }
  if(request.op==='plan'){
    if(request.steps.every(c=>editOps.includes(c.op)))return ui.edit(request)
    if(scheduled&&agent.active)return toast('已有动作在执行，跳过定时计划')
    return agent.run(request.steps)
  }
  if(request.op==='wait'||request.op==='exit')return agent.run([request])
  if(editOps.includes(request.op))return ui.edit(request)
  if(request.op==='bind'){
    try{
      const {spec}=runtime
      current.program=bindClick(spec,current.program,request)
      const item=spec.props.find(o=>o.id===request.target)
      toast(item.name+' · '+(effectNames[request.event]||'已清除联动'))
    }catch(e){toast(e.message)}
    return
  }
  const msg=execute(runtime,request)
  ui.tick()
  if(!msg&&request.op==='activate'){
    const event=runtime.spec.when[request.target]
    if(event&&event!=='activate')execute(runtime,{op:event,target:request.target})
  }
  if(msg)toast(msg)
  else if(paused)toast('已设置，继续播放后行动')
  else if(!scheduled)toast(['rain','bridge','erupt','flood','activate'].includes(request.op)?runtime.sim.message:'')
}
async function load(data,portrait,started=performance.now(),signal){
  const {program,seed}=data,spec=compile(program,seed)
  if(portrait)spec.avatar.portrait=portrait
  const next=await createRuntime(spec)
  if(signal?.aborted){next.dispose();return false}
  takeOver()
  const previous=runtime
  view.load(next,data.jpeg)
  runtime=next;current=data
  if(data.jpeg&&data.jpeg===images.photo&&spec.projection){
    measurement={jpeg:data.jpeg,rows:program.objects.map(row=>row.slice(0,9))}
    $('reuse').checked=true
    notice()
  }
  previous?.dispose()
  cancelTurn()
  queue=[];elapsed=0;pause(false)
  $('follow').setAttribute('aria-pressed',false)
  $('title').textContent=spec.title
  $('library').textContent=(data.model==='手工标注示例'?'手工标注示例':data.ms?'本次生成':data.model?.includes('已保存样例')?'已保存样例':'口袋宇宙')+' · 世界记录'
  $('story').textContent=spec.story
  const disabled={erupt:!spec.props.some(o=>o.kind==='volcano'),ride:!spec.rail,bridge:!spec.links.length}
  for(const b of ops)b.hidden=!!disabled[b.dataset.op]
  $('light').hidden=$('map').hidden=!spec.projection
  $('map').lastChild.textContent=data.jpeg?'原图对照':'物件映射'
  $('restore').hidden=!data.original
  const first=spec.props[0]||spec.lands[0]
  const flower=spec.props.find(p=>p.form==='garden')
  $('ask').dataset.placeholder=flower?'试试「'+(flower.sourceName||flower.name)+'上的花变大」「下雨时机器人进入低重力」':
    spec.projection?.bridgeId?'试试「用笔搭桥」「撤桥」「去对岸」':
    spec.projection?.portals.length?'试试「穿过'+spec.props.find(o=>o.id===spec.projection.portals[0]).name+'」或「去'+first.name+'」':
    spec.props.some(p=>p.kind==='volcano')?'让伙伴去探索，或说「10 秒后火山喷发」':'例如「去'+first.name+'」「下雨」'
  ui.reset()
  current.ready=Math.round(performance.now()-started)
  hover(null)
  const partial=data.usage?.some(p=>p.partial)
  if(data.usage?.some(e=>e.stage==='simpleArt'))return toast('玩法已通过试玩，部分室内机关使用简化造型',6500)
  if(data.usage?.at(-1)?.stage==='fallback')return toast('专属玩法未通过试玩，已保留世界和基础委托。可以点「新玩法」重试。',8000)
  toast(partial?'已保留实物，额外景物超出生成长度':data.ms?'已生成 · '+data.model+' · '+(data.ready/1000).toFixed(1)+' 秒'+(spec.game?' · 试玩通过':''):spec.warnings[0]||'')
}
function brief(){
  return runtime.records.filter(r=>!['rock','atmosphere'].includes(r.item.type)).map(({item:o})=>
    ({id:o.id,name:o.name,type:o.type,kind:o.kind,sourceName:o.sourceName,sourceKind:o.sourceKind,form:o.form,
      action:effect(o),switch:o.switch,removed:runtime.sim.removed.has(o.id)||undefined,
      x:o.x==null?undefined:+o.x.toFixed(1),z:o.z==null?undefined:+o.z.toFixed(1),
      active:runtime.sim.active.has(o.id)||undefined,verbs:o.verbs,tappable:o.tappable,pad:o.pad,edits:o.edits,indoors:o.station?true:undefined,
      ...(o.type==='prop'?{parts:partsOf(o),labels:labelsOf(o),extra:o.extra&&{form:o.extra.form},enterable:canEnter(o)||undefined,sideSlots:sideSlots(o)||undefined,
        objective:nextStep(runtime.sim.journey)?.target===o.id||undefined,
        ...(runtime.sim.selected===o.id?{selected:true,selectedPart:ui.part}:{})}:{})}))
}
function observation(){
  const {sim:s,spec}=runtime,g=s.game
  const state={x:+s.actor.x.toFixed(2),z:+s.actor.z.toFixed(2),indoors:!!spec.room,rain:s.rain,flood:s.flood,
    phase:s.phase,carrying:s.journey.cargo,near:s.journey.nearest()?.id,working:s.journey.work?.o.id,
    game:g&&{title:g.game.title,hint:guidance(g,!!spec.room),vars:g.vars,labels:Object.fromEntries(g.game.labels),won:g.won,roomHost:g.game.room?.host}}
  const world=brief()
  if(g?.game.room){
    const others=spec.room?outdoors.runtime.spec.props:g.game.room.props
    for(const o of others)world.push({id:o.id,type:'prop',kind:o.kind,name:o.name,sourceName:o.sourceName,sourceKind:o.sourceKind,
      verbs:g.game.verbs.get(o.id),tappable:g.game.taps.has(o.id),pad:o.pad,parts:partsOf(o),labels:labelsOf(o),form:o.form,indoors:!spec.room,enterable:canEnter(o)})
  }
  return {state,world}
}
function showJournal(){
  if(!runtime)return
  const {sim,spec}=runtime
  $('origin').textContent=spec.title+' · '+(current.model||'本地示例')
  const info=['Gizmo 0.3.4',spec.lands.length+' 块陆地',spec.props.length+' 处景物']
  if(spec.projection)info.push(spec.projection.sources.length+' 件实物投射',({sky:'浮空群岛',valley:'连通山谷',isles:'海上群岛',rift:'峡湾两岸'})[spec.projection.geography])
  if(current.ms)info.push('推理 '+(current.ms/1000).toFixed(1)+' 秒','首次可玩 '+(current.ready/1000).toFixed(1)+' 秒',current.usage.length+' 次请求')
  if(current.usage?.some(pass=>pass.interrupted))info.push('模型回复中断后已重试当前步骤')
  if(current.usage?.at(-1)?.partial)info.push('模型输出达到长度上限，仅保留完整的实物布局，未载入额外景物')
  if(current.usage?.at(-1)?.adjusted)info.push('没有火山，模型分配的喷发机关已改为点亮景物')
  if(current.usage?.at(-1)?.unbound)info.push('未能绑定动作 · '+current.usage.at(-1).unbound)
  if(current.usage?.at(-1)?.stage==='fallback')info.push('未安装专属玩法 · '+current.usage.at(-1).issue)
  $('gameRecord').hidden=!sim.game
  if(sim.game){
    const g=sim.game,raw=current.program.game
    const pass=(current.gameUsage||current.usage)?.findLast(e=>e.verified)
    $('scriptTitle').textContent=g.game.title+' · '+(g.game.challenge?'挑战':'联动')
    $('scriptInfo').textContent=[current.gameModel||current.model,raw.events.length+' 段事件',
      g.game.room&&g.game.room.title+' · '+g.game.room.props.length+' 个机关',
      pass?.verified&&'物理试玩通过 '+pass.verified.steps+' 步',pass?.replanned&&'已修正路线',
      pass?.blockedShortcuts&&'跳步测试 '+pass.blockedShortcuts+' 条均未通关',
      (current.gameUsage||current.usage)?.some(e=>e.stage==='simpleArt')&&'部分机关使用简化造型',
      ...g.game.additions.map(r=>'附加「'+r.title+'」 '+r.hint)].filter(Boolean).join(' · ')
    $('scriptSource').textContent=JSON.stringify({vars:g.vars,won:g.won,last:g.log.slice(0,4)},null,2)+'\n\n'+
      raw.events.map(([event,id,verb,code])=>[event,id,g.game.targets.get(id)?.o.name,verb].filter(Boolean).join(' · ')+'\n'+code).join('\n\n')
  }
  info.push(...spec.warnings)
  $('metrics').textContent=info.join(' · ')
  $('shellRow').hidden=!spec.rail||spec.rail.kind==='boat'
  if(!$('shellRow').hidden){
    const options=[new Option('蒸汽机车','steam'),new Option('电车','tram')]
    if(spec.rail.body.length)options.unshift(new Option('自由拼装车身 · '+spec.rail.body.length+' 组零件','custom'))
    $('shell').replaceChildren(...options)
    $('shell').value=spec.rail.kind
  }
  $('tips').textContent='输入「点击'+(spec.props[0]||spec.lands[0]).name+'时下雨」就能改联动。也能说「每隔 15 秒涨水」「10 秒后退水」或「取消定时」。'
  if(spec.projection)$('tips').textContent='在映射里看实物变成了什么。可说「去'+(spec.projection.sources.find(o=>o.type!=='link')?.sourceName||spec.lands[0].name)+'」或「每隔 15 秒涨水」。换个构想会沿用识别框，在本机重新生成世界。'
  const rules=spec.props.flatMap(o=>(o.reactions||[]).map(r=>conditions[r.on]+(spec.props.find(p=>p.id===r.source?.id)?.name||'')+' → '+o.name+effects[r.mode]))
  for(const r of spec.playerRules)rules.push(conditions[r.on]+(spec.props.find(p=>p.id===r.source?.id)?.name||'')+' → 伙伴'+forces[r.mode])
  $('tips').textContent=[spec.story,...rules,$('tips').textContent].join(' · ')
  $('items').replaceChildren()
  for(const o of brief().filter(o=>['link','prop','land','vehicle'].includes(o.type))){
    const btn=document.createElement('button')
    btn.textContent=(o.sourceName?o.sourceName+' → ':'')+o.name+' · '+(o.verbs?.[0]||effectLabel(o))
    btn.onclick=()=>{journal.close();if(o.type==='prop')ui.select(o.id);else dispatch({op:o.action,target:o.id})}
    $('items').append(btn)
  }
  $('log').replaceChildren()
  for(const entry of [...queue.map(q=>(q.interval?'每 '+q.interval+' 秒':'再过 '+(q.time-sim.t).toFixed(1)+' 秒')+'执行「'+q.label+'」'),...sim.log]){
    const li=document.createElement('li');li.textContent=entry;$('log').append(li)
  }
  $('source').hidden=true;$('invalid').textContent=''
  journal.showModal()
}
$('library').onclick=showJournal
$('light').onclick=async()=>{
  if(!runtime?.spec.projection||$('light').disabled)return
  $('light').disabled=true
  const original=current.original||current
  try{
    const program=remix(original.program,current.seed,current.program.remixPhase||runtime.spec.projection.geography)
    direct(program,original.brief)
    await load({program,seed:current.seed+1,jpeg:current.jpeg,original,brief:original.brief,model:'本机重构'},runtime.spec.avatar.portrait)
    toast('沿用原物件位置 · 在映射或原图对照中可还原')
  }catch(e){toast(e.message)}
  finally{$('light').disabled=false}
}
$('restore').onclick=async()=>{
  const original=current.original
  if(original){
    const ready=original.ready
    await load(original,runtime.spec.avatar.portrait)
    original.ready=ready
    $('mapping').close()
  }
}
$('map').onclick=()=>showMap(runtime,current,dispatch,program=>load({program,seed:current.seed,jpeg:current.jpeg,brief:current.brief,model:'本机校正'},runtime.spec.avatar.portrait),ui.select)
$('shell').onchange=()=>{
  const route=[...current.program.route]
  route[2]=$('shell').value
  runtime.changeShell(route[2])
  current.program={...current.program,route}
}
$('overview').onclick=()=>{view.reset();$('follow').setAttribute('aria-pressed',false)}
$('trace').onclick=()=>{view.compare();$('follow').setAttribute('aria-pressed',view.follow)}
$('in').onclick=()=>view.magnify(1.2)
$('out').onclick=()=>view.magnify(1/1.2)
$('follow').onclick=track
$('pause').onclick=()=>pause(!paused)
$('reset').onclick=async()=>{
  if(!current)return
  const original=current.ready
  await load(current,runtime.spec.avatar.portrait)
  current.ready=original
  toast('已重新开始')
}
$('auto').onclick=()=>dispatch({op:'auto'})
ops.forEach(b=>b.onclick=()=>{
  const op=b.dataset.op
  dispatch({op,target:op==='bridge'?[...runtime.sim.removed][0]:undefined})
})
$('create').onclick=()=>{hover(null);composer.showModal()}
$('drawTide').onclick=()=>{
  location.href=localFile?'pocket-universe.html?draw=1':'/tide?draw=1'
}
// Transfer only the selected, resized desktop photo to the same tab.
$('legacy').onclick=event=>{
  if(localFile||!images.photo||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return
  event.preventDefault()
  try{
    sessionStorage.setItem('pocket.tidePhoto',images.photo)
    location.href='/tide?photo=1'
  }catch{
    $('error').textContent='浏览器无法暂存照片，请先移除照片，再进入潮汐书岛导入。'
  }
}
for(const close of document.querySelectorAll('.close'))close.onclick=()=>close.closest('dialog').close()
$('export').onclick=()=>{
  const link=document.createElement('a')
  link.href=URL.createObjectURL(new Blob([JSON.stringify({version:1,seed:current.seed,program:current.program},null,2)],{type:'application/json'}))
  link.download=runtime.spec.title+'.json'
  link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000)
}
$('edit').onclick=()=>{
  $('source').hidden=!$('source').hidden
  $('shell').disabled=!$('source').hidden
  $('program').value=JSON.stringify(current.program,null,2)
  $('program').focus()
}
journal.onclose=()=>$('shell').disabled=false
$('apply').onclick=async()=>{
  try{await load({program:JSON.parse($('program').value),seed:current.seed,jpeg:current.jpeg,model:'手动编辑'},runtime.spec.avatar.portrait);journal.close()}
  catch(e){$('invalid').textContent=e.message}
}
$('import').onchange=async e=>{
  const file=e.target.files[0]
  e.target.value=''
  if(!file||task)return
  try{
    if(file.size>100000)throw Error('世界文件超过 100 KB')
    const {program,seed}=JSON.parse(await file.text())
    await load({program,seed,model:'本地导入'})
    composer.close()
  }catch(e){$('error').textContent='无法导入 · '+e.message}
}
$('example').onclick=async()=>{if(!task){await load({program:example,seed:821});composer.close()}}
$('ember').onclick=async()=>{if(!task){await load({...ember,model:'手工标注示例'});composer.close()}}
const samples=$('samples'),gallery=[]
for(const [label,...worlds] of [
  ['模型编写的玩法 · 可直接试玩',pulse,steps,charge],
  ['照片投射 · 地形与机关',studio,apiDevices,localDevices,apiPhoto,localPhoto],
  ['早期群岛 · 鲸鱼轨道车',apiPort,localPort,fastPort],
  ['文字 · 蒸汽朋克云城',apiRail,localRail,fastRail],
  ['早期群岛 · 自由设计',apiDesk,localDesk,fastDesk],
  ['探索委托 · 末日世界',ember]
]){
  const group=document.createElement('optgroup')
  group.label=label
  for(const world of worlds){
    const index=gallery.push(world)-1
    group.append(new Option(world.program.title+(world.model?' · '+world.model+' · '+(world.ms/1000).toFixed(1)+' 秒':' · 手工标注'),String(index)))
  }
  samples.append(group)
}
samples.onchange=async()=>{
  const sample=gallery[samples.value]
  samples.value=''
  if(task||!sample)return
  const {program,seed,model,ms}=sample
  const fixture={photo:1,devices:2}[sample.metrics?.task]
  const jpeg=fixture?document.querySelector('[data-photo="'+fixture+'"] img').src.split(',')[1]:undefined
  await load({program:fixture?{photoAspect:1.6,...program}:program,seed,jpeg,usage:sample.usage,model:model?model+' · 已保存样例 · 生成用时 '+(ms/1000).toFixed(1)+' 秒':'手工标注示例'})
  composer.close()
}
function preview(key,url){
  images[key]=url?.split(',')[1]
  const img=$(key).parentElement.querySelector('img')
  img.hidden=!url
  if(url)img.src=url
  else img.removeAttribute('src')
  $(key==='portrait'?'clearPortrait':'clearPhoto').hidden=!url
  if(key==='photo'){
    $('legacy').textContent=images.photo&&!localFile?'用此图建书岛 ↗':'潮汐书岛 ↗'
    if(images.photo!==measurement?.jpeg)measurement=null
    notice()
  }
}
for(const key of ['portrait','photo']){
  $(key).onchange=async e=>{
    const file=e.target.files[0]
    e.target.value=''
    if(!file)return
    try{
      const image=await createImageBitmap(file)
      const canvas=document.createElement('canvas')
      const scale=Math.min(1,(key==='portrait'?400:960)/Math.max(image.width,image.height))
      canvas.width=Math.max(1,image.width*scale);canvas.height=Math.max(1,image.height*scale)
      canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height)
      image.close()
      preview(key,canvas.toDataURL('image/jpeg',.85))
    }catch{$('error').textContent='图片解码失败，请换一张 JPEG 或 PNG'}
  }
}
$('clearPhoto').onclick=()=>preview('photo')
$('clearPortrait').onclick=()=>preview('portrait')
for(const btn of document.querySelectorAll('.demo'))btn.onclick=()=>preview('photo',btn.querySelector('img').src)
function notice(){
  const cloud=!localFile
  $('reuseRow').hidden=!measurement
  if(measurement)$('reuseText').textContent='沿用上次识别的 '+measurement.rows.length+' 件实物与位置'
  $('privacy').textContent=localFile?'离线模式可试玩和导入。AI 生成请使用 npm start。':cloudModel?.configured===false?'服务端未配置 OPENAI_API_KEY，暂时不能生成世界。':
    measurement&&$('reuse').checked?'将通过 Next Router 发送实物名称、位置、颜色、提示词和所选角色图，消耗额度。桌面照片只留在本机。自由指令会发送场景摘要。':
    '将通过 Next Router 发送提示词和所选图片并消耗额度。自由指令还会发送场景摘要。'
  $('privacy').classList.toggle('cloud',!!cloud)
  if(cloud&&cloudModel?.configured!==false&&$('compose').checked)$('privacy').textContent+=' 专属玩法会额外发送场景摘要并消耗额度。'
}
$('compose').onchange=notice
$('reuse').onchange=notice
async function request(payload,signal){
  if(cloudModel?.configured===false)throw Error('服务端未配置 OPENAI_API_KEY，请配置后重启服务')
  const r=await fetch('/api/world',{method:'POST',headers:{'content-type':'application/json'},signal,
    body:JSON.stringify({seed:0,prompt:'',avatar:'',...payload,provider:'api',cloud:true})})
  const data=await r.json()
  if(!r.ok)throw Error(data.error||'请求未完成')
  return data
}
// Refine the first measurement only. A manual correction, saved game or
// shared inventory must never be overwritten by a new pass over the pixels.
function refinePhoto(program,seed){
  const img=$('photo').parentElement.querySelector('img')
  if(!img.complete||!img.naturalWidth||!program.objects)return program
  try{
    const canvas=document.createElement('canvas')
    const width=canvas.width=img.naturalWidth,height=canvas.height=img.naturalHeight
    const ctx=canvas.getContext('2d')
    ctx.drawImage(img,0,0)
    const objects=alignEdges(program.objects,ctx.getImageData(0,0,width,height))
    if(objects.every((o,i)=>o===program.objects[i]))return program
    const adjusted={...program,objects}
    // A revised angle can close a narrow pass. Keep the validated original
    // if the alternative can't fit a playable world.
    compile(adjusted,seed)
    return adjusted
  }catch{return program}
}
function cancel(){task?.abort()}
$('cancel').onclick=cancel
composer.onclose=cancel
$('build').onsubmit=async e=>{
  e.preventDefault()
  if(task||localFile)return
  cancelTurn()
  const seed=crypto.getRandomValues(new Uint32Array(1))[0]
  const payload={mode:'build',compose:$('compose').checked,seed,prompt:$('prompt').value.trim(),avatar:$('avatar').value.trim(),jpeg:images.photo,portrait:images.portrait}
  if(measurement&&images.photo===measurement.jpeg&&$('reuse').checked)payload.inventory=measurement.rows
  const started=performance.now()
  task=new AbortController()
  samples.disabled=true
  $('error').textContent=''
  $('generate').hidden=true;$('working').hidden=false
  const controls=[...$('build').querySelectorAll('input,textarea,select,button:not(#cancel)')]
  controls.forEach(b=>b.disabled=true)
  const label=(payload.inventory?'沿用位置，构建世界':payload.jpeg?'识别物件并构建世界':'正在构建世界')+(payload.compose?'，编写并试玩新机关':'')
  const progress=()=>$('progress').textContent=label+' · '+((performance.now()-started)/1000).toFixed(1)+' 秒'
  progress()
  const timer=setInterval(progress,200)
  try{
    const result=await request(payload,task.signal)
    task.signal.throwIfAborted()
    if(payload.jpeg&&!payload.inventory)result.program=refinePhoto(result.program,seed)
    await load({...result,brief:payload.prompt,seed,jpeg:payload.jpeg},payload.portrait&&'data:image/jpeg;base64,'+payload.portrait,started)
    composer.close()
  }catch(e){
    $('error').textContent=task.signal.aborted?'已取消，保留当前世界':e.message+'，当前世界未改变'
  }finally{
    clearInterval(timer);task=null
    samples.disabled=false
    controls.forEach(b=>b.disabled=false)
    $('generate').hidden=false;$('working').hidden=true
  }
}
function openEditor(revise=false){
  if(!runtime||runtime.spec.room||localFile)return
  const selected=runtime.spec.props.find(p=>p.id===runtime.sim.selected)
  $('authorScope').textContent=(selected?'围绕 '+(selected.sourceName||selected.name)+' · '+selected.name:'根据「'+runtime.spec.title+'」的桌面物品')+
    '，让模型编写事件、机关和反馈。通过试玩后才会装进世界。'
  $('gameMode').querySelector('[value=revise]').disabled=!runtime.sim.game
  $('gameMode').value=revise&&runtime.sim.game?'revise':'game'
  $('gameMode').onchange=()=>$('programNote').textContent=(runtime.sim.game?
    $('gameMode').value==='rule'?'追加到当前玩法，保留进度。新规则和原挑战都会重新试玩。':'会替换当前玩法，可输入「撤销」恢复。':
    '保留当前布局和伙伴位置。')+
    '使用云端模型，发送指令和场景摘要。修改时还会发送原玩法。'
  $('gameMode').onchange()
  $('gameEditor').showModal()
  $('wish').focus()
}
$('invent').onclick=()=>openEditor()
$('reviseGame').onclick=()=>{journal.close();openEditor(true)}
$('clearGame').onclick=()=>{journal.close();dispatch({op:'removeGame'})}
$('author').onsubmit=async e=>{
  e.preventDefault()
  const prompt=$('wish').value.trim(),mode=$('gameMode').value
  if(!prompt&&mode!=='game')return $('wish').focus()
  $('gameEditor').close()
  const ok=await writeGame(prompt,{revise:mode==='revise',rule:mode==='rule'||mode==='revise'&&current.program.game?.mode==='rule'},true)
  if(ok)$('wish').value=''
}
function beginRequest(label){
  takeOver()
  const active=turn=new AbortController()
  $('mic').disabled=$('send').disabled=true
  $('planStatus').textContent=label
  $('agentBar').hidden=false
  toast('')
  return active
}
async function writeGame(prompt,action,confirmed=false){
  if(localFile)return toast('编写新玩法需要本机服务。已有玩法可直接离线试玩。')
  if(runtime.spec.room)return toast('先返回地面，再改写玩法')
  if(!confirmed&&!confirm('使用已选云端模型编写玩法？发送指令和场景摘要，修改时还会发送原玩法，不发照片。'))return
  const active=beginRequest('正在编写并模拟试玩 · '+provider.textContent)
  try{
    const result=await request({mode:'game',base:current.program,seed:current.seed,prompt,
      selected:runtime.sim.selected,rule:!!action.rule,revise:!!action.revise},active.signal)
    active.signal.throwIfAborted()
    ui.install(result.game,!!result.added)
    current.gameUsage=result.usage
    current.gameModel=result.model
    const proof=result.usage.find(e=>e.verified).verified
    toast((result.added?'已追加':'')+'「'+(result.added||result.game.title)+'」试玩通过 · '+proof.steps+' 步 · '+(result.ms/1000).toFixed(1)+' 秒'+
      (result.usage.some(e=>e.stage==='simpleArt')?' · 部分造型已简化':''),5500)
    return true
  }catch(err){if(!active.signal.aborted)toast('未更改世界 · '+err.message,7500)}
  finally{if(turn===active)cancelTurn()}
}
$('say').onsubmit=e=>{
  e.preventDefault()
  if(!$('ask').readOnly)submitCommand(false)
}
async function submitCommand(spoken){
  const report=message=>{
    toast(message)
    if(spoken)voice.reply(message)
  }
  const q=$('ask').value.trim()
  if(!runtime||!q||turn)return
  if(/^(取消定时|清空定时任务)$/.test(q)){
    queue=[];$('ask').value=''
    return report('已取消本局定时指令')
  }
  const timing=q.match(/^(?:(\d{1,3})\s*秒后|每隔?\s*(\d{1,3})\s*秒)/)
  const delay=Number(timing?.[1]||timing?.[2])
  if(timing&&(!delay||queue.length>=12))return report('定时范围 1～999 秒，最多同时安排 12 条')
  const text=q.slice(timing?.[0].length||0)
  const context=observation()
  const pointed=!timing&&!runtime.spec.room&&pointCommand(text,context.world)
  if(pointed?.op==='selectFirst'){
    $('ask').value=''
    return report('请先点选场景中的物件，再说一次')
  }
  if(pointed?.op==='reshape'){
    const sources=runtime.spec.projection?.sources||[]
    const item=sources.find(o=>o.id===pointed.target)
    const name=forms[pointed.form]
    $('ask').value=''
    if(!item)return report('只有桌面映射中的物件可以更换造型')
    if(item.form===pointed.form)return report('它已经是'+name+'了')
    if(!confirm('把「'+item.sourceName+'」变成「'+name+'」？这会重新开始本局，移除自创玩法及该物件的编辑和关联任务。'))return
    try{
      const program=reshape(current.program,sources,item.id,pointed.form)
      const active=beginRequest('正在变换造型')
      try{
        const loaded=await load({program,seed:current.seed,jpeg:current.jpeg,brief:current.brief,model:'本机改造'},runtime.spec.avatar.portrait,performance.now(),active.signal)
        if(loaded===false)return
      }finally{if(turn===active)cancelTurn()}
      const next=runtime.spec.projection.sources[sources.indexOf(item)]
      ui.select(next.id,'core')
      return report(item.sourceName+'已变成'+name)
    }catch(error){return report(error.message)}
  }
  let action=pointed||intent(text,context.world,runtime.sim.game)
  if(action&&['edit','plan','rain','jump'].includes(action.op)){
    try{checkIntent(action,text,context.world,context.state)}
    catch{action=null}
  }
  if(!action){
    if(localFile)return report('离线模式可使用快捷指令')
    if(!confirm('用当前云端模型理解这条指令？将发送指令、物件名称、可编辑部件和选中状态，不会发送原图。'))return
    const active=beginRequest('正在根据场景和当前状态规划')
    try{
      const result=await request({mode:'act',prompt:text,...context},active.signal)
      if(active.signal.aborted)return
      action=result.program
    }catch(err){if(!active.signal.aborted)report(err.message);return}
    finally{if(turn===active)cancelTurn()}
  }
  if(action.op==='none')return report('没有执行这条指令。需要新机关时，可以点「新玩法」描述触发条件和效果。')
  if(action.op==='compose'){
    if(timing)return report('请把触发时间写在新玩法的规则里')
    if(!await writeGame(text,action))return
  }else if(timing){
    schedule({time:runtime.sim.t+delay,interval:timing[2]?delay:0,request:action,label:text})
    report('已安排 · '+q+'。输入「取消定时」可清空')
  }else{
    dispatch(action)
    if(spoken){
      spokenPlan=agent.active
      if(action.op==='deliver'){
        const {journey:j,message}=runtime.sim
        if(j.work?.carryOn)spokenDelivery={index:j.index,cargo:j.cargo}
        voice.reply(paused&&spokenDelivery?'收到，继续播放后出发':message)
      }else{
        const feedback=$('toast').hidden?'':$('toast').textContent
        voice.reply(feedback||(action.op==='stop'?'我停下了':'收到'))
      }
    }
  }
  $('ask').value=''
  $('ask').blur()
}
async function start(){
  if(localFile){$('legacy').href='pocket-universe.html';$('generate').disabled=true;$('invent').hidden=$('reviseGame').hidden=true}
  else fetch('/api/models').then(r=>r.json()).then(data=>{
    cloudModel=data.api
    provider.textContent='云端 · '+cloudModel.name
    $('generate').disabled=!cloudModel.configured
    notice()
  }).catch(()=>toast('模型服务不可用，示例世界仍可游玩'))
  notice()
  const scene=new URLSearchParams(location.search).get('scene')
  const demo=scene==='pulse'?pulse:scene==='charge'?charge:scene==='steps'?steps:scene==='ember'?ember:studio
  await load({program:demo.program,seed:demo.seed,model:demo.model||'手工标注示例',usage:demo.usage})
  requestAnimationFrame(tick)
}
start().catch(e=>{console.error(e);toast('三维世界启动失败 · '+e.message,60000)})
