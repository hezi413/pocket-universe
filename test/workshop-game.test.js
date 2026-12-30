import test from 'node:test'
import assert from 'node:assert/strict'
import {compile} from '../src/workshop/program.js'
import {gameDefinition,gameSession} from '../src/workshop/game.js'
import {probeGame} from '../server/game-probe.mjs'
import ember from '../examples/workshop/ember.json' with {type:'json'}

const puzzle=()=>({
  title:'潮汐差分机',hint:'拨两次算珠',vars:{a:0,key:false},
  events:[
    ['use','prop4','拨算珠',"a=(a+3)%7; glow('prop4','#ff9900'); say('当前 '+a); if(a===6) hint('给键盘调音')"],
    ['use','prop0','调音',"if(a===6){ key=true; beam('prop4','prop0','#55ffaa'); height('prop0','flower',1.7); hint('进入温室') }"],
    ['use','amber','反相',"if(key){a=7-a; glow('amber','#ffaa00'); hint('试试蓝环')}"],
    ['use','sea','采样',"if(a===1&&key){height('prop0','houses',2); beam('amber','sea','#3399ff'); light(12); win('潮声响起')}"]
  ],
  room:{host:'prop0',title:'海声机房',nodes:[
    ['amber','琥珀鼓',-2,0,'#ffaa00',[['tube',0,1,0,.8,1,.8,'#ffbb22','spin']]],
    ['sea','深蓝环',2,0,'#3399ff',[['ring',0,1,0,1,1,.1,'#3399ff','bob']]]
  ]},
  solution:['prop4','prop4','prop0','enter','amber','sea','exit']
})
const world=game=>compile({...ember.program,game},ember.seed)
const spec=world()
test('an authored JS puzzle executes a stateful outdoor sequence and an original indoor mechanism in Rapier',async()=>{
  const s=world(puzzle())
  assert.equal(s.props[0].gameDoor,true)
  assert.deepEqual(s.props[0].verbs,['调音'])
  const result=await probeGame(s)
  assert.equal(result.won,true)
  assert.equal(result.actions,5)
  assert.equal(result.entered,true)
  assert.equal(result.steps,7)
  assert.deepEqual(result.vars,{a:1,key:true})
  assert.ok(result.seconds>3)
  const wrong=puzzle()
  wrong.solution.shift()
  await assert.rejects(probeGame(world(wrong)),/仍未完成/)
})
test('unsafe or unbound code is refused even inside unused branches',()=>{
  for(const bad of ['eval("1")','if(false){fetch("x")}','while(a){a++}','a=globalThis','document.cookie=1','a.constructor()',
    "a=(()=>1)()","Object.assign(a,1)","new Function('a')","a['__proto__']=1","glow('wrong','#ff0000')","height('prop4','flower',2)",
    "beam('amber','prop0','#ff0000')","say((/x/))","a=Infinity","a=2**2"]){
    const game=puzzle()
    game.events[0][3]=bad
    assert.throws(()=>gameDefinition(game,spec),bad)
  }
  const g=puzzle()
  g.vars=JSON.parse('{"__proto__":2}')
  assert.throws(()=>world(g),/变量名/)
})
test('a failed statement rolls back all state changes and effects of its event',()=>{
  const bad=puzzle()
  bad.events[0][3]="a++; glow('prop4','#ffaa66'); a=1/(a-1)"
  const g=gameSession(gameDefinition(bad,spec))
  assert.equal(g.fire('use',{},()=>{},'prop4'),false)
  assert.ok(g.error)
  assert.equal(g.marks.size,0)
  assert.equal(g.vars.a,0)
})
test('a non-quest rule can use weather, timers, numeric conditions and actor powers',async()=>{
  const rules={mode:'rule',title:'夜雨飞行',hint:'下雨后等两秒',vars:{remain:0},events:[
    ['weather','','',"if(rainy){remain=2}"],['second','','',"if(remain>0){remain--; if(!remain){light(10);paint('prop0','flower','#66ff33')}}"]
  ],solution:['rain','wait:3']}
  const result=await probeGame(world(rules))
  assert.equal(result.won,false)
  assert.equal(result.vars.remain,0)
})
