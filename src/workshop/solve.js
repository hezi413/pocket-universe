// Search finite prefixes of the author's rules. A candidate is a proposal,
// never proof. The pilot verifies each action against the physical world.
export function satisfied(vars,goal){
  const value=vars[goal.key]
  if(goal.compare==='ge')return value>=goal.value
  if(goal.compare==='le')return value<=goal.value
  return value===goal.value
}
// If the player has already performed a prefix of a tested device sequence,
// keep its remaining actions (including requested visual effects). A new
// shortest path to win could omit those effects entirely. Timed, spatial or
// weather-dependent mechanics always need the current state search.
export function resumeSequence(game,session,indoors){
  if(!session.uses||game.steps.some(s=>!['use','tap','enter','exit'].includes(s.op)))return
  for(const [key,fn] of game.rules){
    if(fn.reads.size)return
    if(/^(start|use|tap)\|/.test(key))continue
    if(/^(enter|exit|door)\|/.test(key)&&!session.log.some(e=>key.startsWith(e.event+'|')))continue
    return
  }
  const history=session.log.filter(e=>e.event==='use'||e.event==='tap').reverse()
  if(history.length!==session.uses)return
  let i=0
  for(const row of history){
    while(['enter','exit'].includes(game.steps[i]?.op))i++
    const step=game.steps[i++]
    if(step?.op!==row.event||step.target!==row.id||step.op==='use'&&step.verb!==row.verb)return
  }
  const next=game.steps[i]
  if(!next)return
  if((next.op==='enter'&&indoors)||(next.op==='exit'&&!indoors))i++
  else if((next.op==='use'||next.op==='tap')&&game.targets.get(next.target).room!==indoors)return
  if(i<game.steps.length)return game.steps.slice(i)
}
export function solve(game,session,indoors=false,{limit=12500,depth=18,goal,checks=[]}={}){
  if(!game||(!game.challenge||session.won)&&!goal)return
  if(goal&&satisfied(session.vars,goal))return []
  const {rules,room}=game
  const reads=new Set([...rules.values()].flatMap(fn=>[...fn.reads]))
  const distances=new Set([...game.sensors,...[...reads].filter(v=>v.startsWith('distance:')).map(v=>v.slice(9))])
  const weather=[['rain','rainy'],['flood','flooded']].filter(([,key])=>rules.has('weather||')||reads.has(key))
  const choices=[[],[]]
  for(const target of game.taps){
    if(!goal?.avoid?.includes(target))choices[+game.targets.get(target).room].push({op:'tap',target})
  }
  for(const [target,verbs] of game.verbs)for(const verb of verbs){
    if(goal?.avoid?.includes(target))continue
    const inside=game.targets.get(target).room
    choices[+inside].push({op:'use',target,verb})
  }
  for(const target of distances){
    if(goal?.avoid?.includes(target))continue
    const inside=game.targets.get(target).room
    choices[+inside].push({op:'go',target})
  }
  if(room){
    choices[0].push({op:'enter',target:room.host})
    choices[1].push({op:'exit'})
  }
  for(const list of choices){
    for(const [op] of weather)list.push({op})
    if(rules.has('jump||')||list===choices[1]&&room?.props.some(o=>o.pad))list.push({op:'jump'})
    if(rules.has('second||')||reads.has('seconds'))list.push({op:'wait',seconds:1})
  }
  const initial={vars:session.vars,inside:indoors,rain:session.rain,flood:session.flood,bridged:session.bridged,seenRoom:indoors,
    location:[...session.triggers][0],seconds:Math.floor(session.clock),won:false,
    remaining:checks.length?checks.map(check=>check.count??1):null}
  const keys=Object.keys(game.vars)
  const signature=p=>[+p.inside,+p.rain,+p.flood,+p.seenRoom,+p.bridged,distances.size?p.location:'',reads.has('seconds')?p.seconds:'',
    p.remaining?.join('.'),...keys.map(k=>p.vars[k])].join('/')
  const queue=[{state:initial,path:[]}],seen=new Set([signature(initial)])
  function apply(p,kind,id='',verb=''){
    const fn=rules.get([kind,id,verb].join('|'))
    if(!fn)return
    const {vars,effects}=fn.run(p.vars,{rainy:p.rain,flooded:p.flood,indoors:p.inside,bridged:p.bridged,
      seconds:p.seconds,distance:key=>key===p.location ? .45 : 999})
    // An effect may be necessary even if it doesn't change the puzzle's
    // counters. Don't prune the path that actually operated a requested switch.
    if(p.remaining){
      const row={kind,id,verb,before:p.vars,vars,effects}
      p.remaining=p.remaining.map((n,i)=>n&&checks[i].when(row)?n-1:n)
    }
    p.vars=vars
    for(const [op,v] of effects){
      if(op==='win')p.won=true
      if(op==='enter')p.allowed=true
      if(op==='rain'||op==='flood')p[op]=v
      if(op==='bridge')p.bridged=v
    }
  }
  function arrive(p,target){
    if(p.location===target)return
    const previous=p.location
    p.location=target
    if(previous)apply(p,'leave',previous)
    if(target){
      if(game.targets.get(target)?.o.pad){
        apply(p,'step',target)
        p.seenRoom=true
      }else apply(p,'near',target)
    }
  }
  let budget=limit
  for(let i=0;i<queue.length;i++){
    const {state,path}=queue[i]
    if(path.length>=depth)continue
    for(const step of choices[+state.inside]){
      if(--budget<0)return
      const p={...state}
      const {op,target,verb}=step
      try{
        if(op==='tap'){
          apply(p,op,target)
          if(p.inside)p.seenRoom=true
        }
        else if(op==='go'||op==='use'){
          arrive(p,target)
          if(op==='use'){
            apply(p,op,target,verb)
            if(p.inside)p.seenRoom=true
          }
        }else if(op==='enter'){
          arrive(p,target)
          if(game.door){
            p.allowed=false
            apply(p,'door')
            if(!p.allowed)continue
          }
          p.inside=true;p.location=undefined
          apply(p,op)
        }else if(op==='exit'){
          p.inside=false;p.location=undefined
          apply(p,op);arrive(p,room.host)
        }else if(op==='jump'){
          apply(p,op)
          if(game.targets.get(p.location)?.o.pad){
            apply(p,'leave',p.location)
            apply(p,'step',p.location)
          }
        }
        else if(op==='wait'){p.seconds++;apply(p,'second')}
        else{p[op]=!p[op];apply(p,'weather')}
      }catch{continue}
      if(goal){
        if(p.won&&goal.beforeWin)continue
        if(satisfied(p.vars,goal))return [...path,step]
      }else if(p.won){
        if(room&&!p.seenRoom)continue
        if(p.remaining?.some(Boolean)){
          if(!p.inside)continue
          p.inside=false
          try{apply(p,'exit')}catch{continue}
          if(p.remaining.some(Boolean))continue
          return [...path,step,{op:'exit'}]
        }
        return [...path,step,...(p.inside?[{op:'exit'}]:[])]
      }
      const key=signature(p)
      if(seen.has(key))continue
      seen.add(key)
      queue.push({state:p,path:[...path,step]})
    }
  }
}
export function tokensFor(steps,game){
  return steps.map(({op,target,verb,seconds})=>op==='use'?target+(verb===game?.verbs.get(target)[0]?'':'|'+verb):
    ['go','tap'].includes(op)?op+':'+target:op==='wait'?'wait:'+seconds:op)
}
