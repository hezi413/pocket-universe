import {canEnter,interaction,nextStep,tasks} from './adventure.js'
import {partsOf,partName,featureOf,piece,reviseMany,setEdits} from './edits.js'
import {playerScale,sideSlots} from './values.js'
import {artDirection} from './direction.js'
import {conditions,effects,forces} from './reactions.js'
import {bindGame,gameDefinition,gameSession,counters,guidance,keepProgress} from './game.js'

const $=id=>document.getElementById(id)
const text=(id,v)=>{if($(id).textContent!==v)$(id).textContent=v}
const looks=({edits,theme,palette,tints,decorations,reactions,actorScale})=>({edits,theme,palette,tints,decorations,reactions,actorScale})
export function playUI({get,dispatch,view,toast,effect,effectLabel,takeOver}){
  let selectedPart,history=[],key
  const getProp=id=>get().runtime.spec.props.find(o=>o.id===id)
  const selected=()=>getProp(get().runtime.sim.selected)
  function explain(o){
    if(!o)return
    const {spec}=get().runtime
    const lines=[]
    const triggers=[]
    if(o.tappable)triggers.push('点击')
    if(spec.game?.rules.has('near|'+o.id+'|'))triggers.push('靠近')
    if(spec.game?.rules.has('leave|'+o.id+'|'))triggers.push('离开')
    if(spec.game?.rules.get('jump||')?.reads.has('distance:'+o.id))triggers.push('在附近跳跃')
    if(triggers.length)lines.push(triggers.join('、')+'时触发联动')
    if(o.gameDoor)lines.push('通往'+spec.game.room.title)
    const trigger=r=>conditions[r.on]+(r.source&&r.source.id!==o.id?getProp(r.source.id)?.name:'')
    for(const r of spec.playerRules||[]){
      if(r.source?.id===o.id)lines.push(trigger(r)+' → 伙伴'+forces[r.mode])
    }
    for(const p of spec.props)for(const r of p.reactions||[]){
      if(o!==p&&r.source?.id!==o.id)continue
      const target=o===p?partName(r.part,p):p.name
      lines.push(trigger(r)+' → '+target+effects[r.mode])
    }
    $('localRules').hidden=!lines.length
    $('localRules').title=lines.join('\n')
    text('localRules',lines.slice(0,2).join('\n'))
  }
  const held=new Set()
  const keys=['KeyW','KeyA','KeyS','KeyD','ArrowLeft','ArrowUp','ArrowDown','ArrowRight']
  const down=(a,b)=>+(held.has(a)||held.has(b))
  function release(){
    held.clear()
    get().runtime?.sim.steer(0,0)
  }
  function move(){
    const {runtime}=get()
    const x=down('KeyD','ArrowRight')-down('KeyA','ArrowLeft')
    const z=down('KeyS','ArrowDown')-down('KeyW','ArrowUp')
    runtime.sim.steer(...view.direction(x,z))
  }
  function useNearby(){
    const {runtime,paused}=get()
    if(paused)return
    const near=runtime.sim.journey.nearest()
    if(!near)return toast('靠近景物后按 E，或点选景物')
    // A held direction shouldn't immediately cancel the interaction.
    release()
    dispatch({op:useVerb(near),target:near.id})
  }
  addEventListener('blur',release)
  document.addEventListener('visibilitychange',release)
  addEventListener('focusin',e=>{if(e.target.matches('input,textarea,select'))release()})
  addEventListener('keyup',e=>{if(held.delete(e.code))move()})
  addEventListener('keydown',e=>{
    const {runtime,paused,pause,exit}=get()
    if(!runtime||e.isComposing||e.altKey||e.metaKey||e.ctrlKey||e.target.matches('input,textarea,select')||document.querySelector('dialog[open]'))return
    const {spec}=runtime
    if(e.code==='Escape'){
      if(spec.room)exit()
      else select()
      return
    }
    if(e.code==='KeyP'&&!e.repeat){pause(!paused);return}
    if(paused)return
    if(keys.includes(e.code)){
      e.preventDefault()
      if(!e.repeat&&!held.has(e.code)){
        takeOver()
        held.add(e.code);move()
      }
    }else if(e.code==='Space'&&!e.repeat){
      e.preventDefault()
      dispatch({op:'jump'})
    }else if(e.code==='KeyE'&&!e.repeat)useNearby()
  })
  function useVerb(o){
    const s=get().runtime.sim
    return o?.verbs?.length&&!s.showMissions&&!s.journey.cargo?'use':'interact'
  }
  function select(id,part){
    const {runtime}=get()
    const o=getProp(id)
    runtime.sim.selected=o?.id
    $('focusCard').hidden=!o||!!runtime.spec.room
    if(!o||runtime.spec.room){
      selectedPart=null
      $('ask').placeholder=$('ask').dataset.placeholder
      return
    }
    const choices=partsOf(o)
    selectedPart=part&&choices.includes(part)?part:featureOf(o)?.[0]||'core'
    $('focusSource').textContent=o.sourceName||'已选中景物'
    $('focusTitle').textContent=o.name
    explain(o)
    $('part').replaceChildren(...choices.map(value=>new Option(partName(value,o),value)))
    $('part').value=selectedPart
    text('stature',(selectedPart==='flower'?'花茎':'高度')+' '+Math.round((o.edits?.[selectedPart]?.height??1)*100)+'%')
    $('pigment').value=o.edits?.[selectedPart]?.color||piece(o,selectedPart)?.color||(selectedPart==='extra'&&o.extra.color)||o.color||'#fe87bf'
    $('undo').disabled=!history.length
    $('enterItem').hidden=!canEnter(o)
    text('enterItem',o.gameDoor?'进入机关室':'进入')
    $('moreVerbs').replaceChildren(...(o.verbs||[]).map(verb=>{
      const b=document.createElement('button')
      b.textContent=verb
      b.onclick=()=>dispatch({op:'use',target:o.id,verb})
      return b
    }))
    $('triggerItem').hidden=effect(o)==='go'
    $('ask').placeholder=choices.includes('flower')&&choices.includes('houses')?'试试「花茎变高，房子也变高」':
      selectedPart==='extra'&&sideSlots(o)?'试试「挪到左侧」「放到顶端」或「装饰变大」':
      '试试「把'+partName(selectedPart,o)+'变大」或「改成蓝色」'
    tick()
    runtime.sync()
  }
  function tick(){
    const {runtime,paused}=get()
    const {spec,sim:s}=runtime
    const j=s.journey,step=nextStep(j)
    if(held.size)move()
    const verbFor=o=>{
      if(useVerb(o)==='use')return o.verbs[0]
      const pickup=!j.cargo&&j.missions.find((m,i)=>m.from===o.id&&!j.done.has(i))
      return step?.target===o.id?step.verb:pickup?tasks[pickup.kind].take:interaction(o)
    }
    const near=!paused&&!j.work&&!spec.room?.state.solved&&!s.auto&&s.phase==='idle'&&!s.actor.hit&&!s.actor.airborne&&j.nearest()
    $('nearby').hidden=!near
    if(near){
      const verb=verbFor(near),title=verb+' · '+near.name
      text('nearVerb',verb)
      if($('nearby').title!==title)$('nearby').title=title
    }
    const o=selected()
    if(o&&!spec.room){
      text('useItem',verbFor(o))
      if($('moreVerbs').firstChild)$('moreVerbs').firstChild.hidden=useVerb(o)==='use'
      text('triggerItem',effectLabel(o))
      $('triggerItem').hidden=effect(o)==='go'
    }
    const g=s.game
    const showGame=!!g&&!spec.room&&!s.showMissions&&!j.cargo
    $('quest').hidden=(!j.missions.length&&!showGame)||!!spec.room
    $('story').hidden=!$('quest').hidden
    $('quest').classList.toggle('written',showGame)
    $('scriptActions').hidden=$('scriptHint').hidden=!showGame
    $('values').hidden=!showGame||!g.game.labels.length
    $('swapTask').hidden=showGame||!g||!!(j.cargo||j.work)||j.missions.length-j.done.size<2
    if(showGame){
      key=null
      $('cycle').hidden=!j.missions.length
      text('cycle','看委托')
      text('questCount',g.error?'规则暂停':g.won?'挑战完成':(g.game.challenge?'专属挑战':'联动规则')+(g.game.additions.length?' · +'+g.game.additions.length+' 条联动':''))
      text('questTitle',g.game.title)
      text('scriptHint',guidance(g))
      text('values',counters(g))
      $('objective').hidden=true
      $('scriptActions').hidden=!!(g.error||g.won)
      text('perform',g.game.challenge?'交给伙伴':'演示联动')
      $('questTrack').hidden=!j.work||!j.progress
      if(j.progress)$('questTrack').style.setProperty('--progress',Math.round(100*j.progress)+'%')
      return
    }
    if(!j.missions.length||spec.room)return
    const next=[j.missions.length,j.done.size,j.index,j.cargo,j.work?.o.id,s.message,s.crossing?.state].join('/')
    if(next!==key){
      key=next
      text('questCount',(j.cargo?'携带'+j.cargo:'探索委托')+' · '+j.done.size+' / '+j.missions.length)
      if(!step)text('questTitle','所有委托已完成')
      $('objective').hidden=!step
      $('cycle').hidden=!!(j.cargo||j.work)||!g&&j.missions.length-j.done.size<2
      text('cycle',g?'看玩法':'换一项')
      if(step){
        const waiting=s.crossing?.state==='waiting'&&s.removed.has(spec.projection?.bridgeId)
        const working=j.work?.o.id===step.target
        text('verb',waiting?'搭桥':working?'停下':step.verb)
        text('questTitle',working?step.verb+' · '+step.m.title:step.m.title)
        text('place',waiting?'开通前路':getProp(step.target).name)
        $('objective').title=working?'让伙伴原地等待':step.verb+' · '+getProp(step.target).name
      }
    }
    $('questTrack').hidden=!j.work||!j.progress
    if(j.progress)$('questTrack').style.setProperty('--progress',Math.round(100*j.progress)+'%')
  }
  function install(raw,extend=false){
    const {runtime,current}=get(),{spec,sim:s}=runtime
    const def=raw?gameDefinition(raw,spec):undefined
    const saved={game:spec.game,session:s.game,previous:current.program.game,show:s.showMissions,usage:current.gameUsage,
      model:current.gameModel,rain:s.rain,flood:s.flood,message:s.message}
    if(spec.room)throw Error('请先回到地面')
    const session=def&&gameSession(def)
    s.action('stop')
    try{
      bindGame(spec,def)
      s.showMissions=false
      s.install(session)
      if(s.game?.error)throw Error(s.game.error)
      if(extend&&saved.session)keepProgress(saved.session,session)
      runtime.redraw(new Set(spec.props))
    }catch(e){
      bindGame(spec,saved.game)
      s.game=saved.session;s.showMissions=saved.show
      s.rain=saved.rain;s.flood=saved.flood;s.message=saved.message
      throw e
    }
    current.program={...current.program,game:raw}
    current.gameUsage=current.gameModel=undefined
    history.push({swap:saved})
    if(history.length>30)history.shift()
    key=null
    select(s.selected,selectedPart)
    tick();view.refresh()
  }
  function edit(c,strict=false){
    const {runtime,current}=get(),{spec}=runtime
    if(spec.room)return toast('出门后可以继续改造外面的世界')
    try{
      const old=current.program,undo=c.op==='undo'
      if(undo&&!history.length)return toast('暂时没有可以撤销的编辑')
      if(undo&&history.at(-1).swap){
        const {swap}=history.pop()
        bindGame(spec,swap.game)
        runtime.sim.game=swap.session
        runtime.sim.showMissions=swap.show
        current.gameUsage=swap.usage
        current.gameModel=swap.model
        runtime.sim.rain=swap.rain;runtime.sim.flood=swap.flood
        runtime.sim.message=swap.message
        current.program={...old,game:swap.previous}
        runtime.redraw(new Set(spec.props))
        key=null
        select(runtime.sim.selected,selectedPart)
        tick();view.refresh()
        return toast('已恢复之前的玩法')
      }
      const next=undo?history.at(-1):reviseMany(old,spec,c.op==='plan'?c.steps:[c])
      const program=undo?{...old,...next.program}:next.program
      const {item,part,targets,resize}=next
      if(resize)runtime.sim.resize(playerScale(program.actorScale,spec.projection?.sources?.length))
      Object.assign(spec,artDirection(program))
      setEdits(program,spec)
      if(program.game&&program.decorations!==old.decorations)gameDefinition(program.game,spec)
      if(!targets||targets.size){
        runtime.redraw(targets)
        view.refresh()
      }else{
        explain(selected())
        runtime.sync()
      }
      current.program=program
      if(undo)history.pop()
      else{
        history.push({program:looks(old),item,part,targets,resize})
        if(history.length>30)history.shift()
      }
      if(item)select(item.id,part)
      $('undo').disabled=!history.length
      const message=undo?'已撤销上次编辑':next.message
      toast(message)
      return message
    }catch(err){
      Object.assign(spec,artDirection(current.program))
      setEdits(current.program,spec)
      const oldScale=playerScale(current.program.actorScale,spec.projection?.sources?.length)
      if(oldScale!==spec.actorScale)runtime.sim.resize(oldScale)
      if(strict)throw err
      toast(err.message)
    }
  }
  function reset(saved){
    release()
    history=saved?.history||[]
    key=null
    const {runtime:{spec,sim}}=get()
    $('focusCard').hidden=true
    select(sim.selected,saved?.part)
    tick()
  }
  function onItem(fn){
    return ()=>{
      const item=selected()
      if(item)dispatch({target:item.id,...fn(item)})
    }
  }
  $('help').onclose=release
  $('keys').onclick=()=>{release();$('help').showModal()}
  $('deselect').onclick=()=>select()
  $('nearby').onclick=useNearby
  $('goItem').onclick=onItem(()=>({op:'go'}))
  $('enterItem').onclick=onItem(()=>({op:'enter'}))
  $('useItem').onclick=onItem(o=>({op:useVerb(o)}))
  $('triggerItem').onclick=onItem(o=>({op:effect(o)}))
  $('part').onchange=()=>select(selected().id,$('part').value)
  $('pigment').onchange=onItem(()=>({op:'edit',part:selectedPart,color:$('pigment').value}))
  $('smaller').onclick=onItem(()=>({op:'edit',part:selectedPart,factor:1/1.38}))
  $('larger').onclick=onItem(()=>({op:'edit',part:selectedPart,factor:1.38}))
  $('taller').onclick=onItem(()=>({op:'edit',part:selectedPart,height:1.38}))
  $('shorter').onclick=onItem(()=>({op:'edit',part:selectedPart,height:1/1.38}))
  $('undo').onclick=()=>dispatch({op:'undo'})
  $('objective').onclick=()=>{
    const {runtime:{sim:s,spec}}=get()
    const step=nextStep(s.journey)
    if(!step)return
    if(s.crossing?.state==='waiting'&&s.removed.has(spec.projection.bridgeId))
      return dispatch({op:'bridge',target:spec.projection.bridgeId,enabled:true})
    const op=s.journey.work?.o.id===step.target?'stop':'interact'
    dispatch({op,target:step.target})
  }
  $('swapTask').onclick=()=>{
    const j=get().runtime.sim.journey
    for(let i=1;i<j.missions.length;i++)if(j.choose((j.index+i)%j.missions.length))break
    tick()
  }
  $('cycle').onclick=()=>{
    const s=get().runtime.sim
    if(!s.game)return $('swapTask').onclick()
    s.showMissions=!s.showMissions
    key=null
    tick()
  }
  return {select,tick,reset,release,edit,install,get part(){return selectedPart},snapshot:()=>({history,part:selectedPart})}
}
