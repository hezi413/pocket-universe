import test from 'node:test'
import assert from 'node:assert/strict'
import R from '@dimforge/rapier3d-compat/rapier.es.js'
import {compile} from '../src/workshop/program.js'
import {intent,checkIntent,viaDoors} from '../src/workshop/intent.js'
import {gameSession,keepProgress,guidance,counters} from '../src/workshop/game.js'
import {simulate} from '../src/workshop/simulation.js'
import {solve,resumeSequence} from '../src/workshop/solve.js'
import {authorGame} from '../server/game-author.mjs'
import {extendGame} from '../server/game-extension.mjs'
import {probeGame} from '../server/game-probe.mjs'
import {goalsFor} from '../server/game-goals.mjs'
import {designRoom,prepareRoom} from '../server/room-author.mjs'
import pulse from '../examples/workshop/pulse.json' with {type:'json'}
import steps from '../examples/workshop/steps.json' with {type:'json'}
import charge from '../examples/workshop/charge.json' with {type:'json'}
import studio from '../examples/workshop/studio.json' with {type:'json'}

const chamber=compile(pulse.program,pulse.seed),circuit=compile(charge.program,charge.seed)
const keys=chamber.props[0].id
const items=[...chamber.game.targets].map(([id,t])=>({...t.o,indoors:t.room,verbs:chamber.game.verbs.get(id),selected:id===keys}))
const quiet=()=>{}
const scene={actor:chamber.spawn,rain:false,flood:false}
function session(spec){
  const g=gameSession(spec.game)
  g.attach({...scene},quiet,'start')
  return g
}

test('partial or distorted multi-edit model plans are rejected before touching either mesh',()=>{
  const q='白色键盘上的花茎变高两倍，周围的房屋纵向拉伸至原来的1.8倍'
  const plan=intent(q,items)
  assert.deepEqual(plan.steps.map(c=>[c.target,c.part,c.height]),[[keys,'flower',2],[keys,'houses',1.8]])
  checkIntent(plan,q,items)
  assert.throws(()=>checkIntent(plan.steps[0],q,items),/漏了 houses|漏了 .*houses/)
  assert.throws(()=>checkIntent({...plan,steps:plan.steps.map(c=>({...c,height:1.1}))},q,items),/倍数/)
  assert.throws(()=>checkIntent({op:'rain'},'跳两次再下雨',items),/次数/)
  assert.deepEqual(intent('跳两次再下雨',items).steps.map(s=>s.op),['jump','jump','rain'])
  const mixed='把花缩小并把房子变高'
  const edits=checkIntent(intent(mixed,items),mixed,items).steps
  assert.ok(edits[0].factor<1&&!edits[0].height)
  assert.equal(edits[1].height,1.65)
  for(const [text,heights] of [['把花变高到2倍，房子到1.5倍',[2,1.5]],['把键盘上的花和房子都提高50%',[1.5,1.5]]])
    assert.deepEqual(checkIntent(intent(text,items),text,items).steps.map(e=>e.height),heights)
})

test('explicit lists refer to current device names and preserve their order through a door',()=>{
  const g=session(chamber)
  const q='在计算器上按键两次，然后依次操作加法器和乘法器，再出门'
  const plan=checkIntent(intent(q,items,g),q,items)
  assert.deepEqual(viaDoors(plan,g,false).steps,chamber.game.steps)
  const swapped=structuredClone(plan)
  ;[swapped.steps[2],swapped.steps[3]]=[swapped.steps[3],swapped.steps[2]]
  assert.throws(()=>checkIntent(swapped,q,items),/顺序/)
  assert.equal(intent('依次操作加法器和不存在的装置',items,g),null)
  const spec=compile(steps.program,steps.seed)
  const [left,right]=spec.game.room.props
  const pads=[left,right].map(o=>({...o,indoors:true}))
  assert.deepEqual(intent('依次踩下右踏板和左踏板',pads).steps.map(s=>s.target),[right.id,left.id])
})

test('an instruction addressing indoor objects inserts a real door traversal and uses each verb',async()=>{
  const g=session(chamber)
  const q='去计算器按键两次，然后操作加法器，再操作乘法器，最后出门'
  const plan=viaDoors(intent(q,items,g),g,false)
  assert.deepEqual(plan.steps,chamber.game.steps)
  const proof=await probeGame(chamber)
  assert.equal(proof.actions,4)
  assert.equal(proof.entered,true)
  assert.equal(proof.won,true)
  const ctx={...scene}
  g.fire('use',ctx,quiet,'prop4')
  g.fire('use',ctx,quiet,'prop4')
  assert.match(counters(g),/脉冲 A 3.*脉冲 B 5/)
  g.attach({...ctx,indoors:true},quiet,'enter')
  assert.doesNotMatch(guidance(g,true),/去黑白计算器敲两次/)
  g.fire('use',{...ctx,indoors:true},quiet,'add')
  assert.deepEqual(solve(g.game,g,true),chamber.game.steps.slice(-2))
  g.fire('use',{...ctx,indoors:true},quiet,'mul')
  assert.equal(g.looks.get(keys+'/flower').height,2.5)
  assert.equal(g.looks.get(keys+'/houses').height,2)
})

test('solve from a live counter, stopping at a partial goal and never writing game state by search',async()=>{
  const g=session(circuit)
  g.fire('use',scene,quiet,'prop9')
  const goal=intent('帮我把电量调到4就停，别按开关',circuit.props,g)
  assert.equal(goal.op,'goal')
  assert.deepEqual(goal.avoid,['prop0'])
  checkIntent(goal,'电量为4',circuit.props,{game:{vars:g.vars}})
  assert.throws(()=>checkIntent({...goal,key:'private'},'',circuit.props,{game:{vars:g.vars}}))
  const steps=solve(circuit.game,g,false,{goal})
  assert.deepEqual(steps.map(c=>c.target),['prop9','prop11'])
  assert.equal(g.vars.p,3)
  for(const s of steps)g.fire('use',scene,quiet,s.target,s.verb)
  assert.equal(g.vars.p,4)
  assert.equal(g.won,false)
  assert.deepEqual(solve(circuit.game,g,false,{goal}),[])
  assert.deepEqual(solve(circuit.game,g).map(c=>c.target),['prop0'])
  assert.equal((await probeGame(circuit)).won,true)
})

const spring=code=>({mode:'rule',title:'键下回声',hint:'在键盘旁跳三次',vars:{n:0},labels:{n:'回声'},
  events:[['jump','','',code]],solution:['go:prop0','jump','jump','jump']})
const good=spring("if(nearby('prop0')){n++;height('prop0','houses',1+.15*n);if(n==3){rain(true);height('prop0','flower',2)}}")
const request='在白色键盘附近跳一次，房子就高一点，跳第三次下雨，让花也长高两倍。'

test('the author repairs an unscoped trigger after a negative replay using the same state',async()=>{
  const base={...pulse.program,game:undefined}
  const bad=spring("n++;height('prop0','houses',1+.1*n);if(n==3){rain(true);height('prop0','flower',2)}")
  const constant=spring("if(nearby('prop0')){n++;height('prop0','houses',1.2);if(n==3){rain(true);height('prop0','flower',2)}}")
  const usage=[],answers=[constant,bad,good]
  const game=await authorGame({mode:'game',base,rule:true,prompt:request,seed:pulse.seed},{
    generate:async()=>({choices:[{message:{content:JSON.stringify(answers.shift())}}]}),
    signal:new AbortController().signal,usage,remaining:()=>30000
  })
  assert.match(usage[0].issue,/第 2 次跳跃 houses/)
  assert.match(usage[1].issue,/目标以外/)
  assert.equal(usage[2].verified.vars.n,3)
  assert.deepEqual(game.events,good.events)
  const goals=goalsFor({prompt:'两个电池分别加3和减2，达到4后在键盘按下开关，成功后下雨'},circuit)
  assert.throws(()=>goals.check(circuit.game,{rain:true},[]),/操作|遗漏/)
})

test('append a verified rule with a colliding variable name while preserving the previous session for undo',async()=>{
  const before=session(chamber)
  before.fire('use',scene,quiet,'prop4')
  before.fire('use',scene,quiet,'prop4')
  const merged=await extendGame(pulse.program,pulse.seed,good,AbortSignal.timeout(15000))
  assert.equal(merged.proof.won,true)
  const live=session(compile({...pulse.program,game:merged.game},pulse.seed))
  keepProgress(before,live)
  assert.deepEqual(solve(live.game,live).map(s=>s.op),['enter','use','use','exit'])
  const near={...scene,actor:chamber.props[0]}
  for(let i=0;i<3;i++)live.fire('jump',near,quiet)
  assert.equal(near.rain,true)
  assert.equal(live.vars.n,2)
  assert.equal(live.vars.r1_n,3)
  assert.equal(before.vars.r1_n,undefined)
  assert.equal(before.looks.size,0)
  assert.match(counters(live),/回声 3/)
})

test('tap reaches the actual bridge bodies and volcano, and rejects non-volcano ids',async()=>{
  await R.init()
  const raw=compile(studio.program,studio.seed)
  const target=raw.props.find(o=>o.kind!=='volcano').id
  const vent=raw.props.find(o=>o.kind==='volcano').id
  const game={mode:'rule',title:'地脉',hint:'点两次',vars:{n:0},solution:['tap:'+target,'tap:'+target],
    events:[['tap',target,'',"n++; n===1 ? bridge(false) : (bridge(true),erupt('"+vent+"'))"]]}
  const spec=compile({...studio.program,game},studio.seed)
  const world=new R.World({x:0,y:-9.81,z:0})
  const s=simulate(world,spec)
  try{
    const item=spec.props.find(o=>o.id===target)
    const steps=intent('点击'+item.sourceName+'两次',spec.props,s.game).steps
    assert.deepEqual(steps,spec.game.steps)
    s.action('tap',target)
    assert.ok(s.removed.has(spec.game.bridge))
    s.step()
    s.action('tap',target)
    s.step()
    assert.equal(s.removed.has(spec.game.bridge),false)
    assert.equal(s.rocks.length,9)
    assert.equal(s.game.uses,2)
    assert.equal((await probeGame(spec)).actions,2)
    game.events[0][3]="erupt('"+target+"')"
    assert.throws(()=>compile({...studio.program,game},studio.seed),/火山/)
  }finally{s.dispose();world.free()}
})

test('a named device cannot be silently replaced by the selected device or the only device with that verb',()=>{
  const world=items.map(p=>({...p,selected:p.id==='prop4'}))
  assert.equal(intent('去白色键盘按键',world),null)
  assert.equal(intent('用黑白计算器按键',items).target,'prop4')
  assert.equal(intent('每当我跳三次就把花改成蓝色',world).revise,false)
  assert.equal(intent('修改现有玩法，通关时下雨',world).revise,true)
})

test('verify physical visits, ordered devices and a literal click separately',()=>{
  const requirements=goalsFor({prompt:'机器人到左边电池收集能量，到右边电池反相，再点白色键盘点亮灯光'},circuit)
  const event=(kind,id)=>({kind,id,before:{n:0},vars:{n:1},effects:[]})
  const visits=[event('use','prop11'),event('use','prop9'),event('tap','prop0')]
  requirements.check(circuit.game,{},visits)
  assert.throws(()=>requirements.check(circuit.game,{},visits.map(e=>({...e,kind:'tap'}))),/实际操作/)
  assert.throws(()=>requirements.check(circuit.game,{},[visits[1],visits[0],visits[2]]),/实际操作/)
  assert.throws(()=>requirements.check(circuit.game,{},visits.slice(0,2)),/直接点击/)
})

test('an added verb on the same target is rehearsed by name and runs alongside the main puzzle',async()=>{
  const rule={mode:'rule',title:'额外拨片',hint:'在计算器上拨片',vars:{f:0},solution:['prop4'],
    events:[['use','prop4','拨片',"f++;glow('prop4','#8877ff')"]]}
  const merged=await extendGame(pulse.program,pulse.seed,rule,AbortSignal.timeout(15000))
  assert.equal(merged.proof.won,true)
  const spec=compile({...pulse.program,game:merged.game},pulse.seed)
  const g=session(spec)
  g.fire('use',scene,quiet,'prop4','拨片')
  assert.equal(g.vars.f,1)
  assert.equal(g.vars.n,0)
  assert.equal(g.game.steps[0].verb,'按键')
})

test('recover a missing outer quote only, then operate the actual bridge twice from the current state',async()=>{
  const game={mode:'rule',title:'桥梁',hint:'点击计算器',solution:['tap:prop4','tap:prop4'],vars:{},
    events:[['tap','prop4','','bridge();']]}
  const answer=JSON.stringify(game).replace('bridge();"','bridge();')
  const usage=[]
  const verified=await authorGame({mode:'game',rule:true,base:pulse.program,seed:pulse.seed,prompt:'每次点击计算器切换桥面'},{
    generate:async()=>({choices:[{message:{content:answer}}]}),
    usage,remaining:()=>10000,signal:AbortSignal.timeout(15000)
  })
  assert.equal(usage[0].repairedQuote,true)
  assert.equal(usage[0].verified.actions,2)
  assert.deepEqual(verified.events,game.events)
})

test('a one-shot switch cannot pass as a repeatable tap toggle',async()=>{
  const event=code=>({mode:'rule',title:'桥梁',hint:'点击计算器',solution:['tap:prop4'],vars:{n:0},
    events:[['tap','prop4','',code]]})
  const answers=[event('n++;if(n===1){bridge()}'),event('bridge()')]
  const usage=[]
  await authorGame({mode:'game',rule:true,base:pulse.program,seed:pulse.seed,prompt:'每次点击计算器切换桥面'},{
    generate:async()=>({choices:[{message:{content:JSON.stringify(answers.shift())}}]}),
    usage,remaining:()=>10000,signal:AbortSignal.timeout(15000)
  })
  assert.match(usage[0].issue,/再次点击没有切回/)
  assert.ok(usage[1].verified)
})

test('floor contacts fire only on landing, even if the weather changes while standing still',async()=>{
  const spec=compile(steps.program,steps.seed),g=session(spec)
  const [{x,z}]=spec.game.room.props
  const inside={actor:{x,z,airborne:true},indoors:true}
  g.attach(inside,quiet,'enter')
  const tick=()=>g.tick(.016,inside,quiet)
  tick()
  assert.equal(g.uses,0)
  inside.actor.airborne=false
  tick()
  assert.equal(g.uses,1)
  inside.rain=false
  tick()
  assert.equal(g.vars.lp,0)
  inside.actor.airborne=true
  tick()
  inside.actor.airborne=false
  tick()
  assert.equal(g.vars.lp,1)
  assert.equal(g.uses,2)
  assert.ok((await probeGame(spec)).won)
  const raw=structuredClone(steps.program)
  raw.game.events.push(['step','prop0','','lp++;'])
  assert.throws(()=>compile(raw,steps.seed),/只能放在自创房间/)
})

test('walking between off-grid pressure plates avoids an unrelated reset tile in the middle',async()=>{
  const raw=structuredClone(steps.program)
  for(const row of raw.game.room.nodes)row[3]=.5
  raw.game.events=[['step','lpad','','lp=1'],['step','rpad','','lp=0'],
    ['step','mech','',"if(lp===1){glow('mech');win('完成')}"]]
  raw.game.solution=['enter','go:lpad','go:mech','exit']
  const proof=await probeGame(compile(raw,steps.seed))
  assert.equal(proof.won,true)
  assert.equal(proof.actions,2)
})

test('replanning includes user-requested effects even if a shorter path already wins',async()=>{
  const game={title:'计算器脉冲',hint:'计算后发出脉冲再确认',vars:{n:0},
    events:[['use','prop4','计算','n++;'],
      ['use','prop0','脉冲',"if(n==1){paint('prop0','flower','#77ccff');height('prop0','houses',1.4)}"],
      ['use','prop4','确认',"if(n==1){glow('prop4');win('完成')}"]],
    solution:['prop4|计算','prop4|确认']}
  const usage=[]
  const verified=await authorGame({mode:'game',base:{...pulse.program,game:undefined},seed:pulse.seed,
    prompt:'计算器的数字联动，白色键盘的花和房屋会回应脉冲。不要室内'},{
    generate:async()=>({choices:[{message:{content:JSON.stringify(game)}}]}),
    usage,remaining:()=>30000,signal:AbortSignal.timeout(15000)
  })
  assert.equal(usage.length,1)
  assert.equal(usage[0].replanned,true)
  assert.deepEqual(verified.solution,['prop4','prop0','prop4|确认'])
  assert.deepEqual(compile({...pulse.program,game:verified},pulse.seed).game.steps.map(s=>s.verb),['计算','脉冲','确认'])
  const spec=compile({...pulse.program,game:verified},pulse.seed)
  const live=session(spec)
  live.fire('use',scene,quiet,'prop4','计算')
  assert.equal(solve(spec.game,live)[0].verb,'确认')
  assert.deepEqual(resumeSequence(spec.game,live,false).map(s=>s.verb),['脉冲','确认'])
  live.fire('use',scene,quiet,'prop4','计算')
  assert.equal(resumeSequence(spec.game,live,false),undefined)
})

test('repeated device keys in model art retain distinct validated parts without a second call',async()=>{
  const game=structuredClone(pulse.program.game),usage=[]
  const rows=game.room.nodes.flatMap(([id,,,,,model])=>model.slice(0,4).map(row=>JSON.stringify(id)+':'+JSON.stringify(row)))
  for(const row of game.room.nodes)row[5]='机关外观'
  await designRoom(game,prepareRoom(game),{
    generate:async()=>({choices:[{message:{content:'{'+rows.join(',')+'}'}}]}),
    usage,remaining:()=>30000,signal:AbortSignal.timeout(15000)
  },chamber)
  assert.equal(usage.length,1)
  assert.deepEqual(game.room.nodes.map(row=>row[5].length),[4,4])
})

test('a mandatory counter must affect the win condition, not just appear in the winning trace',async()=>{
  const build=condition=>({title:'双脉冲',hint:'敲两次，再启动键盘',vars:{n:0,k:0},
    events:[['use','prop4','按键','n++;'],['use','prop0','蓄电','k++;'],
      ['use','prop0','启动',"if("+condition+"){glow('prop0');win('启动成功')}"]],
    solution:['prop4','prop4','prop0','prop0|启动']})
  const usage=[],answers=[build('k===1'),build('k===1 && n===2')]
  const verified=await authorGame({mode:'game',base:pulse.program,seed:pulse.seed,
    prompt:'用计算器敲两次，然后启动键盘。不要室内'},{
    generate:async()=>({choices:[{message:{content:JSON.stringify(answers.shift())}}]}),
    usage,remaining:()=>30000,signal:AbortSignal.timeout(15000)
  })
  assert.match(usage[0].issue,/prop4 少一次操作也能通关/)
  assert.equal(usage[1].blockedShortcuts,2)
  assert.equal(usage[1].verified.won,true)
  assert.deepEqual(verified.events,build('k===1 && n===2').events)
})
