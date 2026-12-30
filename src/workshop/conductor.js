import {pilot,stepName} from './pilot.js'
import {solve,satisfied,resumeSequence} from './solve.js'

const $=id=>document.getElementById(id)
export function conductor({get,edit,bind,exit,toast}){
  let plan,completing=false,retried=false,startRevision=0,goal
  function stop(){
    if(plan)plan.stop('手动接管')
    plan=null
    goal=null
    $('agentBar').hidden=true
  }
  function proposal(useProof=true){
    const {spec,sim}=get(),s=sim.game
    if(!s)return
    if(s.won)return spec.room?[{op:'exit'}]:[]
    const game=s.game
    if(!game.challenge)return game.steps
    // Prefer the exact route validated in Rapier for a fresh scene. After the
    // player has made progress, solve the remaining state instead of resetting.
    if(useProof&&s.uses===0&&!spec.room&&game.steps.length&&!s.log.some(e=>['weather','jump','near'].includes(e.event)))return game.steps
    const rest=useProof&&resumeSequence(game,s,!!spec.room)
    return rest||solve(game,s,!!spec.room)
  }
  function hint(){
    const steps=proposal(),step=steps?.[0]
    if(!step)return toast(get().sim.game?.hint||'这里还没有玩法')
    const o=get().spec.props.find(o=>o.id===step.target)
    const text=step.op==='use'?('在「'+(o?.name||step.target)+'」'+step.verb):stepName(step,get().spec)
    toast('试试'+text,5500)
  }
  function run(steps,challenge=false,retry=false,objective){
    const {sim}=get()
    stop()
    if(!steps?.length)return toast(sim.game?.hint||'没有可执行的步骤')
    completing=challenge
    retried=retry
    goal=objective
    startRevision=sim.game?.revision||0
    if(sim.auto&&steps.some(c=>['use','go','enter','ride','interact','deliver','jump'].includes(c.op)))sim.action('stop')
    $('agentBar').hidden=false
    plan=pilot(steps,{get,edit,bind,exit,challenge,openBridge:challenge,
      onProgress(i,c){
        const desc=(retry?'调整路线 · ':'')+(i+1)+' / '+steps.length+' · '+stepName(c,get().spec)
        const place=c.verb&&get().spec.props.find(o=>o.id===c.target)
        $('planStatus').textContent=desc+(place?' · '+place.name:'')
      }})
    toast('')
    tick(0)
  }
  function achieve(objective,retry=false){
    const {spec,sim}=get(),g=sim.game
    if(!g||!Object.hasOwn(g.vars,objective.key))return toast('这个世界没有指定的数值')
    if(g.error)return toast('玩法已暂停 · '+g.error)
    const steps=solve(g.game,g,!!spec.room,{goal:objective})
    if(!steps)return toast('从当前状态没有找到符合条件的操作，已停下',6000)
    if(!steps.length)return toast('已在目标值 · '+goalValue(g,objective))
    run(steps,false,retry,objective)
  }
  function goalValue(g,objective){
    const title=g.game.labels.find(([k])=>k===objective.key)?.[1]||objective.key
    return title+' '+g.vars[objective.key]
  }
  function perform(){
    const {sim}=get()
    const g=sim.game
    if(!g)return toast('这个世界还没有专属玩法，点「新玩法」让模型编写')
    if(plan)return stop()
    sim.showMissions=false
    const steps=proposal()
    if(!steps)return toast('从当前进度找不到通关路线。可以手动继续，或用右上角重新开始。',6000)
    run(steps,g.game.challenge)
  }
  function tick(dt=1/60){
    if(!plan)return
    plan.tick(dt)
    const g=get().sim.game
    if(goal&&g&&satisfied(g.vars,goal)&&!g.error){
      const result=goalValue(g,goal)
      stop()
      toast('已达到目标 · '+result,5000)
      return
    }
    if(!plan.done)return
    const {error,summary,steps}=plan
    plan=null
    if(goal){
      $('agentBar').hidden=true
      const previous=goal
      goal=null
      if(!retried&&g&&!g.error&&g.revision!==startRevision)return achieve(previous,true)
      return toast(error||'数值未达到要求，已停下'+(g?' · '+goalValue(g,previous):''),6000)
    }
    if(error&&completing&&!retried&&g&&!g.won&&!g.error&&g.revision!==startRevision){
      const next=proposal(false)
      if(next?.length)return run(next,true,true)
    }
    $('agentBar').hidden=true
    toast(error||(completing&&g?.won?g.hint:summary||'已执行 '+steps.length+' 步'),5500)
  }
  return {stop,perform,achieve,run,hint,tick,get active(){return !!plan}}
}
