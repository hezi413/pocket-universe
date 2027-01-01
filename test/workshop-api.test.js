import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {Readable} from 'node:stream'
import {text} from 'node:stream/consumers'
import {EventEmitter} from 'node:events'
import {MockAgent,EnvHttpProxyAgent,getGlobalDispatcher,setGlobalDispatcher} from 'undici'
import {explicitSteam,wantsTransport} from '../server/desk-prompt.mjs'
import {compile} from '../src/workshop/program.js'
import {example} from '../src/workshop/example.js'
import studio from '../examples/workshop/studio.json' with {type:'json'}
import pulse from '../examples/workshop/pulse.json' with {type:'json'}

const host='localhost:4183',cloud='https://api.openai-next.com'
const input={mode:'build',provider:'api',cloud:true,prompt:'造一座星盘',avatar:'狐狸',seed:321,
  jpeg:'/9j/AAAA',portrait:'/9j/BBBB'}

const inventory=studio.program.objects.map(r=>r.slice(0,9))
function design({objects,...rest}){
  return {...rest,roles:objects.map((r,i)=>[i+1,...r.slice(9)])}
}
test('transport is opt-in, distinguishing negative requests from unrelated wording',()=>{
  for(const prompt of ['设计意想不到的原创玩法和可以乘坐的交通工具','加一辆 custom 轨道车','不要火车，改用小船','a steam train']){
    assert.equal(wantsTransport(prompt),true,prompt)
  }
  for(const prompt of ['','不要火车','不需要车','木桌','在桌面上自由探索','without a train']){
    assert.equal(wantsTransport(prompt),false,prompt)
  }
  assert.ok(explicitSteam('需要蒸汽列车'))
  assert.ok(!explicitSteam('不要蒸汽列车，改用小船'))
  assert.ok(!explicitSteam('自创一种鲸鱼造型的蒸汽列车'))
})

// Neither the service's import-time configuration nor its HTTP dispatchers
// should see developer credentials, photos or live providers.
async function loadAPI(t){
  const env=t.mock.property(process,'env',{OPENAI_API_KEY:'test-only'})
  try{
    const api=await import('../server/world-agent.mjs')
    assert.deepEqual(api.providers,{api:{name:'gpt-6.1-terra',cloud:true,configured:true}})
    return api
  }finally{
    env.mock.restore()
  }
}

test('workshop API request boundaries and model validation',async t=>{
  const original=getGlobalDispatcher(),agent=new MockAgent({enableCallHistory:true})
  agent.disableNetConnect()
  setGlobalDispatcher(agent)
  // The cloud path injects a separate dispatcher, bypassing the global one.
  t.mock.method(EnvHttpProxyAgent.prototype,'dispatch',(...args)=>agent.dispatch(...args))
  t.after(async()=>{setGlobalDispatcher(original);await agent.close()})
  const {worldAPI}=await loadAPI(t)
  const history=agent.getCallHistory()
  const bodyOf=async c=>typeof c.body==='string'?c.body:text(c.body)
  const intercept=origin=>agent.get(origin).intercept({method:'POST',path:'/v1/chat/completions'})
  const answer=(data,origin=cloud)=>intercept(origin).reply(200,{
    choices:[{message:{content:JSON.stringify(data)}}],usage:{prompt_tokens:11,completion_tokens:23}
  })
  async function post(data={},headers={}){
    const req=Readable.from([Buffer.from(JSON.stringify({...input,...data}))])
    req.method='POST'
    req.url='/api/world'
    req.headers={host,origin:'http://'+host,'content-type':'application/json',...headers}
    const res=new EventEmitter()
    res.writeHead=(status,headers)=>{res.status=status;res.headers=headers}
    res.end=body=>{res.data=JSON.parse(body)}
    await worldAPI(req,res,host)
    assert.equal(res.headers['Cache-Control'],'no-store')
    return res
  }

  await t.test('rejects mismatched origins, malformed images and implicit cloud use before dispatch',async()=>{
    for(const headers of [{origin:'http://example.invalid'},{origin:undefined},{host:'localhost:4184'},{'content-type':'text/plain'}]){
      assert.equal((await post({},headers)).status,403)
    }
    for(const data of [{jpeg:'https://example.invalid/p.jpg'},{portrait:'invalid'},{cloud:false},{cloud:'true'},{provider:'local'},{provider:'fast'}]){
      assert.equal((await post(data)).status,400)
    }
    assert.equal(history.calls().length,0)
  })

  await t.test('locates before creation; a repair sees the desk and no creative hints or avatar',async()=>{
    answer(example)
    answer({objects:inventory})
    answer(design(studio.program))
    const {status,data}=await post()
    assert.equal(status,200)
    assert.deepEqual(data.program,studio.program)
    assert.deepEqual(data.usage.map(a=>a.stage),['measure','measure','design'])
    assert.deepEqual(history.calls().map(c=>c.origin),[cloud,cloud,cloud])
    const [first,repair,world]=await Promise.all(history.calls().map(async c=>JSON.parse(await bodyOf(c))))
    assert.equal(first.model,'gpt-6.1-terra')
    assert.equal(first.max_completion_tokens,1600)
    assert.equal(history.firstCall().headers.authorization,'Bearer test-only')
    for(const pass of [first,repair]){
      const m=pass.messages[1].content
      assert.deepEqual(m.filter(o=>o.type==='image_url').map(o=>o.image_url.url),['data:image/jpeg;base64,'+input.jpeg])
      assert.doesNotMatch(JSON.stringify(pass),/造一座星盘|狐狸|variation/)
    }
    assert.match(repair.messages[1].content.at(-1).text,/objects/)
    const contents=world.messages[1].content
    assert.deepEqual(contents.filter(o=>o.type==='image_url').map(o=>o.image_url.url),['data:image/jpeg;base64,'+input.portrait])
    const body=JSON.parse(contents[0].text)
    assert.equal(body.request,input.prompt)
    assert.deepEqual(body.inventory,inventory.map((r,i)=>[i+1,...r]))
  })

  await t.test('a truncated response retries only the affected pass within the same repair budget',async()=>{
    agent.clearCallHistory()
    answer({objects:inventory})
    intercept(cloud).reply(200,'{"choices":[')
    answer(design(studio.program))
    const {status,data}=await post()
    assert.equal(status,200)
    assert.deepEqual(data.usage.map(v=>v.stage),['measure','design','design'])
    assert.equal(data.usage[1].interrupted,true)
    const calls=history.calls()
    assert.equal(calls.length,3)
    const retry=await bodyOf(calls[2])
    assert.equal(await bodyOf(calls[1]),retry)
    assert.doesNotMatch(retry,/\/9j\/AAAA/)

    agent.clearCallHistory()
    intercept(cloud).reply(200,'{')
    answer({})
    assert.equal((await post({inventory})).status,502)
    assert.equal(history.calls().length,2)
    agent.clearCallHistory()
    intercept(cloud).reply(200,'{')
    const act=await post({mode:'act',world:[]})
    assert.equal(act.status,502)
    assert.match(act.data.error,/中断/)
    assert.equal(history.calls().length,1)
  })
  await t.test('pixel and fractional boxes normalize per axis before assigning roles; a close duplicate is removed',async()=>{
    const jpeg=fs.readFileSync(new URL('./fixtures/desk-2.jpg',import.meta.url)).toString('base64')
    const expected=[['book','薄册',100,100,340,800,0,'#111111','#ffffff'],['pen','铅笔',600,200,900,500,8,'#111111','#ffffff']]
    for(const [unit,w,h] of [['pixels',800,500],[undefined,1],['1000',1000]]){
      const objects=expected.map(([k,n,l,t,r,b,...tail])=>[k,n,[l*w/1000,t*(h||w)/1000,r*w/1000,b*(h||w)/1000].map(String),...tail])
      objects[0].splice(3,1)
      objects.push(structuredClone(objects[1]))
      objects[2][2][0]=.601*w
      answer({unit,objects})
      answer({title:'花洲',photoAspect:9,objects:[['invented']],roles:[[2,'gear works','风谷'],[1,'shrine','神殿']],
        when:[['风谷','tide']]})
      const {status,data}=await post({jpeg})
      assert.equal(status,200,data.error+' '+unit)
      assert.equal(data.program.photoAspect,800/500)
      assert.deepEqual(data.program.objects.map(r=>r.slice(0,9)),expected)
      assert.deepEqual(data.program.objects.map(r=>r.slice(9)),[['shrine','神殿'],['forge','风谷']])
      assert.deepEqual(data.program.when,[['风谷','flood']])
      assert.ok(!Object.hasOwn(data.program,'roles'))
    }
  })

  await t.test('the cloud model can reuse corrected measurements without receiving the desktop photo',async()=>{
    agent.clearCallHistory()
    for(const bad of [[],[inventory[0].slice(0,7)],studio.program.objects,[['pen','笔',0,0,0,0,0,'#000000','#ffffff']]]){
      assert.equal((await post({inventory:bad})).status,400)
    }
    assert.equal(history.calls().length,0)
    const edited=structuredClone(inventory)
    edited[0][2]=2.5
    const world=design(studio.program)
    answer({...world,roles:[world.roles[0],...world.roles]},cloud)
    answer(world,cloud)
    const {status,data}=await post({inventory:edited,provider:'api',cloud:true,portrait:undefined})
    assert.equal(status,200)
    assert.deepEqual(data.usage.map(a=>a.stage),['design','design'])
    assert.deepEqual(data.program.objects.map(r=>r.slice(0,9)),edited)
    for(const c of history.calls()){
      assert.equal(c.origin,cloud)
      assert.doesNotMatch(typeof c.body==='string'?c.body:await text(c.body),/image_url|\/9j\//)
    }
  })

  await t.test('repair template placeholders without measuring the desk again',async()=>{
    answer({objects:inventory})
    const template=design(studio.program)
    template.roles[0][1]='form'
    answer(template)
    answer(design(studio.program))
    const {status,data}=await post()
    assert.equal(status,200)
    assert.deepEqual(data.usage.map(a=>a.stage),['measure','design','design'])
    assert.deepEqual(data.program,studio.program)
  })

  await t.test('a token limit may omit final scenery, never a partial real object or requested route',async()=>{
    const truncated=content=>intercept(cloud).reply(200,{choices:[{finish_reason:'length',message:{content}}]})
    const snapshot={title:'森林',objects:studio.program.objects}
    const prefix=JSON.stringify(design(snapshot)).slice(0,-1)+', "extras": [["sculpt","未完成'
    truncated(prefix)
    const kept=await post({inventory})
    assert.equal(kept.status,200)
    assert.deepEqual(kept.data.program,snapshot)
    assert.equal(kept.data.usage[0].partial,true)
    truncated(prefix)
    answer(design({...snapshot,route:[0,1,'tram',3]}))
    const ride=await post({inventory,prompt:'请加一辆电车'})
    assert.equal(ride.data.usage.length,2)
    assert.equal(ride.data.program.route[2],'tram')
    truncated('{"title":"森林","objects":[["mug","杯子",120,')
    answer({objects:inventory})
    answer(design(snapshot))
    const fixed=await post()
    assert.equal(fixed.data.usage.length,3)
    assert.deepEqual(fixed.data.program,snapshot)
  })

  await t.test('a text-only island world still needs a working click rule',async()=>{
    agent.clearCallHistory()
    answer({...example,when:[]})
    answer(example)
    const {status,data}=await post({jpeg:undefined,portrait:undefined,prompt:'造一座 custom 星盘'})
    assert.equal(status,200)
    assert.deepEqual(data.program.when,example.when)
    assert.equal(history.calls().length,2)
    assert.match(JSON.parse(await bodyOf(history.lastCall())).messages[1].content.at(-1).text,/when/)
  })

  await t.test('unrequested vehicles and ride rules are stripped before checking custom parts',async()=>{
    for(const [program,jpeg] of [[studio.program,input.jpeg],[example,undefined]]){
      agent.clearCallHistory()
      const when=[...program.when,[program.when[0][0],'ride']]
      const result={...program,when,route:[0,1,'custom'],body:[example.sculpt[0]]}
      answer(jpeg?design(result):result)
      const {status,data}=await post({prompt:'木桌',jpeg,inventory:jpeg?inventory:undefined})
      assert.equal(status,200)
      assert.ok(!Object.hasOwn(data.program,'route'))
      assert.ok(!Object.hasOwn(data.program,'body'))
      assert.deepEqual(data.program.when,program.when)
      assert.equal(history.calls().length,1)
    }
  })

  await t.test('explicit transport permits a regular train without a custom body',async()=>{
    agent.clearCallHistory()
    const train={...studio.program,route:[0,1,'steam',3.5]}
    answer(design(train))
    const {status,data}=await post({inventory,prompt:'请加一辆小火车'})
    assert.equal(status,200)
    assert.deepEqual(data.program,train)
    assert.equal(history.calls().length,1)
  })

  await t.test('a requested standard steam engine wins over an unsolicited custom body',async()=>{
    answer(design({...studio.program,route:[0,1,'custom',3.5],body:example.sculpt}))
    const {status,data}=await post({inventory,prompt:'我想坐蒸汽列车'})
    assert.equal(status,200)
    assert.equal(data.program.route[2],'steam')
    assert.equal(data.program.body,undefined)
  })

  await t.test('the photo brief takes precedence over wrong art, roles, weather and endpoints',async()=>{
    agent.clearCallHistory()
    const answerWorld=design({...studio.program,theme:'sakura',rain:true,
      missions:[['算盘齿轮坊','白瓷王城','grow','错误取水点']],
      when:[['算盘齿轮坊','glow']],reactions:[['near','算盘齿轮坊','gear','fast']]})
    answer(answerWorld)
    const prompt='我想要一个末日的世界。水瓶化作净水塔，白色键盘上有花朵。下雨时，白色键盘上的花变大。让机器人从水瓶取水，去浇白色键盘上的花。'
    const {status,data}=await post({inventory,prompt})
    assert.equal(status,200,data.error)
    assert.equal(history.calls().length,1)
    const s=compile(data.program,input.seed)
    assert.equal(s.theme,'ash')
    assert.equal(s.rain,false)
    assert.deepEqual(data.program.objects.map(r=>r.slice(0,9)),inventory)
    const prop=k=>s.props.find(p=>p.sourceKind===k)
    const water=prop('bottle'),flower=prop('keyboard'),gear=prop('calculator')
    assert.equal(water.form,'spire')
    assert.equal(flower.form,'garden')
    assert.equal(flower.edits,undefined)
    assert.equal(flower.reactions[0].mode,'grow')
    assert.equal(flower.reactions[0].part,'flower')
    assert.ok(gear.switch)
    assert.deepEqual(gear.reactions.map(r=>r.mode),['fast','glow'])
    assert.deepEqual([s.missions[0].from,s.missions[0].to],[water.id,flower.id])
  })

  await t.test('a requested custom vehicle must still have a valid body after one repair',async()=>{
    agent.clearCallHistory()
    const prompt='在桌沿画一辆 custom 轨道车'
    const vehicle={...studio.program,route:[0,1,'custom',3.5]}
    answer(design(studio.program))
    answer(design({...vehicle,body:[example.sculpt[0]]}))
    const {status,data}=await post({prompt,inventory})
    assert.equal(status,502)
    assert.match(data.error,/body/)
    assert.equal(history.calls().length,2)
    answer(design({...vehicle,body:example.sculpt}))
    const valid=await post({prompt,inventory})
    assert.equal(valid.status,200)
    assert.deepEqual(valid.data.program.body,example.sculpt)
  })

  await t.test('unsupported effects do not mask explicit player switches, physical rules or palette choices',async()=>{
    const world=design({...studio.program,when:[['算盘齿轮坊','erupt']]})
    answer(world)
    const prompt='水瓶是一个净水塔。末日世界，灰色天空，海水暗红色。点击键盘时下雨。靠近计算器时让机器人弹起来。'
    const {status,data}=await post({inventory,prompt})
    assert.equal(status,200,data.error)
    const spec=compile(data.program,input.seed)
    assert.equal(spec.palette[1],'#8993ae')
    assert.equal(spec.palette[3],'#82242e')
    const prop=k=>spec.props.find(p=>p.sourceKind===k)
    assert.equal(spec.when[prop('keyboard').id],'rain')
    assert.equal(prop('calculator').reactions[0].mode,'glow')
    assert.equal(spec.playerRules[0].mode,'bounce')
    assert.equal(spec.playerRules[0].source.id,prop('calculator').id)
    assert.equal(data.usage.at(-1).adjusted,true)
  })

  await t.test('legacy photo locator uses the same cloud model and normalizes boxes',async()=>{
    const {identify}=await import('../server/vision.mjs')
    agent.clearCallHistory()
    answer({left:[0,100,300,600],right:null,pen:null})
    assert.deepEqual(await identify('/9j/AAAA'),[[0,.1,.3,.6],null,null])
    const body=JSON.parse(await bodyOf(history.firstCall()))
    assert.equal(body.model,'gpt-6.1-terra')
    assert.equal(body.messages[0].content[0].image_url.url,'data:image/jpeg;base64,/9j/AAAA')
  })

  await t.test('a cloud redirect never forwards photos or falls back to another provider',async()=>{
    agent.clearCallHistory()
    intercept(cloud).reply(307,'',{headers:{location:cloud+'/v1/chat/completions'}})
    assert.equal((await post()).status,502)
    assert.deepEqual(history.calls().map(c=>c.origin),[cloud])
  })

  await t.test('an explicitly selected cloud action uses only the text and current world',async()=>{
    agent.clearCallHistory()
    const action={mode:'act',provider:'api',cloud:true,world:[{id:'prop1',name:'星盘'}],prompt:'去星盘'}
    answer({op:'go',target:'prop1'},cloud)
    assert.equal((await post(action)).status,200)
    const call=history.firstCall()
    assert.equal(call.origin,cloud)
    const body=typeof call.body==='string'?call.body:await text(call.body)
    const message=JSON.parse(body).messages[1]
    assert.deepEqual(JSON.parse(message.content),{world:action.world,request:action.prompt})
    assert.doesNotMatch(body,/image_url|\/9j\//)
    answer({op:'go',target:'missing'},cloud)
    assert.equal((await post(action)).status,502)
    assert.equal(history.calls().length,2)
  })
  await t.test('model plans must preserve both requested height multipliers, including an explicit selection',async()=>{
    agent.clearCallHistory()
    const world=[{type:'prop',id:'p',name:'键盘城',sourceName:'白色键盘',sourceKind:'keyboard',
      form:'garden',parts:['core','flower','houses'],selected:true,selectedPart:'flower'}]
    const request={mode:'act',state:{},world,prompt:'花变高两倍，房子也变高1.8倍'}
    const first={op:'edit',part:'flower',target:'p',height:2}
    const plan={op:'plan',steps:[first,{op:'edit',part:'houses',target:'p',height:1.8}]}
    answer(first)
    answer(plan)
    const {status,data}=await post(request)
    assert.equal(status,200)
    assert.deepEqual(data.program,plan)
    assert.equal(history.calls().length,2)
  })
  await t.test('game author does not require the photo or transmit the previous program for a fresh challenge',async()=>{
    agent.clearCallHistory()
    const {game,...base}=pulse.program
    const data={mode:'game',base:{...base,game},prompt:'设计一间室内工坊',seed:pulse.seed,jpeg:undefined,portrait:undefined}
    assert.equal((await post({...data,jpeg:input.jpeg})).status,400)
    const invalid=structuredClone(game)
    invalid.events[0][3]='if(false){globalThis.fetch("x")}'
    answer(invalid)
    const model=structuredClone(game)
    model.room.nodes.forEach(r=>{r[5]='一座自动机械塔'})
    delete model.room.frieze
    answer(model)
    const [a,b]=game.room.nodes
    answer({[a[0]]:a[5],[b[0]]:[]})
    answer({[b[0]]:b[5],frieze:game.room.frieze})
    const result=await post(data)
    assert.equal(result.status,200,result.data.error)
    assert.deepEqual(result.data.usage.map(p=>p.stage),['game','game','room','room'])
    assert.ok(result.data.usage[0].issue)
    assert.equal(result.data.usage[1].verified.won,true)
    const scene=compile({...base,game:result.data.game},pulse.seed)
    assert.ok(scene.game.room.frieze.length)
    assert.ok(scene.game.room.props.every(p=>p.parts.length>=3))
    const first=history.firstCall().body
    const payload=typeof first==='string'?first:await text(first)
    assert.doesNotMatch(payload,/image_url|\/9j\/|脉冲密码锁|加法器/)
    assert.match(payload,/白色键盘/)
  })
  await t.test('after art retries only the missing actuator is simplified, with the proven logic unchanged',async()=>{
    const {game,...base}=pulse.program
    const model=structuredClone(game)
    const [first,last]=game.room.nodes
    model.room.nodes.forEach(r=>{r[5]='自动机械塔'})
    answer(model)
    answer({[first[0]]:first[5]})
    answer({})
    const {status,data}=await post({mode:'game',base,prompt:'设计室内玩法',seed:pulse.seed,jpeg:undefined,portrait:undefined})
    assert.equal(status,200,data.error)
    assert.deepEqual(data.usage.at(-1),{stage:'simpleArt',basic:[last[1]]})
    assert.ok(data.usage[0].verified.won)
    assert.deepEqual(data.game.events,model.events)
    assert.deepEqual(data.game.room.nodes[0][5],first[5])
    assert.equal(compile({...base,game:data.game},pulse.seed).game.room.props[1].parts.length,6)
  })
  await t.test('photo design can recover complete numbered triples, never a missing measurement',async()=>{
    const draft=design(structuredClone(studio.program))
    const last=draft.roles.pop()
    const before=draft.roles.pop()
    draft.roles.push(...before)
    draft[last[0]]=last
    answer(draft)
    const result=await post({inventory,portrait:undefined})
    assert.equal(result.status,200,result.data.error)
    assert.deepEqual(result.data.program.objects.map(o=>o.slice(0,9)),inventory)
  })
  await t.test('an optional game that fails all checks returns the measured world with a visible fallback',async()=>{
    answer(design(studio.program))
    for(let i=0;i<3;i++)answer({title:'没有玩法代码'})
    const result=await post({inventory,compose:true,portrait:undefined})
    assert.equal(result.status,200,result.data.error)
    assert.equal(result.data.usage.at(-1).stage,'fallback')
    assert.ok(result.data.usage.at(-1).issue)
    assert.equal(result.data.program.game,undefined)
    assert.deepEqual(result.data.program.objects.map(o=>o.slice(0,9)),inventory)
  })
  agent.assertNoPendingInterceptors()
})
