// Keep a single checked program. Compose independent state variables without
// rewriting strings, labels, actions or object ids that happen to match them.
import {tokenizer} from 'acorn'
import {compile} from '../src/workshop/program.js'
import {tokensFor} from '../src/workshop/solve.js'
import {probeGame} from './game-probe.mjs'

function rename(source,aliases){
  let output='',i=0
  for(const token of tokenizer(source,{ecmaVersion:2022})){
    if(token.type.label!=='name'||!aliases.has(token.value))continue
    output+=source.slice(i,token.start)+aliases.get(token.value)
    i=token.end
  }
  return output+source.slice(i)
}
function eventKey([kind,id,verb]){
  return [kind,['use','tap','near','leave','step'].includes(kind)?id:'',kind==='use'?verb:''].join('|')
}
export async function extendGame(base,seed,rule,signal){
  if(rule.mode!=='rule'||rule.room)throw Error('只有独立的室外联动可以追加')
  const original=compile(base,seed).game
  const labels={...base.game.labels},vars={...original.vars},aliases=new Map()
  for(const [key,value] of Object.entries(rule.vars||{})){
    let name=key,index=1
    while(Object.hasOwn(vars,name))name='r'+(index++)+'_'+key.slice(0,17)
    if(name!==key)aliases.set(key,name)
    vars[name]=value
    if(rule.labels?.[key])labels[name]=rule.labels[key]
  }
  const events=structuredClone(base.game.events)
  for(const [kind,id,verb,source] of rule.events){
    const code=rename(source,aliases)
    const row=[kind,id,verb,code]
    const found=events.find(e=>eventKey(e)===eventKey(row))
    if(found)found[3]+='\n;\n'+code
    else events.push(row)
  }
  const notes=Array.isArray(base.game.additions)?base.game.additions:[]
  const game={...base.game,vars,labels,events,bindings:{...original.bindings,...rule.bindings},
    additions:[...notes,{title:rule.title,hint:rule.hint}]}
  // In isolation an id calls its first action. In the combined world that
  // action may be the second or third one at this location.
  const added=compile({...base,game:rule},seed).game
  const solution=tokensFor(added.steps)
  if(!original.challenge)game.solution=solution
  // Exercise the new rule in the combined world, and then check that the
  // verified route for the previous challenge still works from a fresh start.
  const extended=compile({...base,game},seed)
  const preview=compile({...base,game:{...game,mode:'rule',solution}},seed)
  await probeGame(preview,{signal})
  const proof=await probeGame(extended,{signal})
  return {game,proof}
}
