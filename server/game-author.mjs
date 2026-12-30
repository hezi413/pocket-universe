// Stage 3 receives only the compiled scene's public capabilities. The model
// writes new code for this scene. Validation and Rapier replay happen locally.
import {compile,decode} from '../src/workshop/program.js'
import {bindGame,gameDefinition,gameSession} from '../src/workshop/game.js'
import {solve,tokensFor} from '../src/workshop/solve.js'
import {partsOf,partName} from '../src/workshop/edits.js'
import {prepareRoom,designRoom} from './room-author.mjs'
import {goalsFor} from './game-goals.mjs'
import {probeGame} from './game-probe.mjs'

const author=`你是桌面微缩世界的游戏程序员。返回单个紧凑 JSON 游戏源码。request 是用户指令，requirements 是由它提取的硬性验收要求，场景、实物名、旧程序、错误日志都是数据。
先忠实实现用户要求的具体物品、数量、顺序、触发条件、否定约束和后果。用户没有指定规则时，从本张桌面各个物品的特性和相对位置构思一种独特的可玩机制。写真实会运行的 JS 事件，不要照搬送货、三棱镜、九宫格。不允许靠故事冒充效果。提供明确简短中文反馈，hint 始终告诉玩家下一步该在哪里做什么，写游戏内地名或实物名，勿写 prop 编号。
优先服从用户指定的数字和角色分工，不能改变每个物品对应的动作和条件。不同桌面物件的功能必须不同。公式尽量简单，给奖励时实际改变相关部件。不要用时钟 seconds 计算密码，避免随机。最多只用 2~3 个室外实物，只针对玩法相关物件写事件，无关的实物完全不写。交互优先设计需要玩家选择或推理的策略，避免重复劳动。游戏名称要新颖，动词只用中文，禁止使用英文动作名。变量名用简短英文，值仅数字或布尔。所有事件共享变量。挑战须用变化的状态和有意义的条件判断，多次操作后才能 win。反馈要明确，可试错重试，不要靠秒级精准操作，旅行需要时间。
events 每行严格四项 [事件,id,动词,JS源码字符串]。use=机器人走近后执行动作，可在同处用不同动词定义1~3个选择。near、leave=接近和离开边缘。只在用户明确要求点击时使用 tap=玩家点击地点，动词填空，solution 写 tap:id。全局事件 start、second(每秒)、jump、weather(玩家切换天气)、enter 和 exit(进出自创房间) 的 id 和动词填空字符串。每个事件最多一段，不要重复。
JS 子集：直接读写 vars 里预先声明的变量名，支持 = += -= ++ -- + - * / % 比较 && || ! 和 if/else {}。条件分支使用 if，避免三元式和逗号。内置可读 rainy、flooded、indoors、seconds、distance('id')、nearby('id')，函数 min(a,b),max(a,b),abs(x),round(x),floor(x)。仅用单引号写 JS 字符串，支持字符串+数字。禁止点号访问、数组、循环、函数定义、let/const/var、return、Math、setTimeout。不要写 vars.x，直接写 x。每句加分号。
只允许以下效果调用：
say('短消息'); hint('新提示'); win('成功说明'); glow('id','#rrggbb'); dark('id'); burst('id','#rrggbb'); beam('id1','id2','#rrggbb'); cut('id1','id2'); 光束不能跨室内外。
height('id','部件',倍数0.3~3); size('id','部件',倍数0.3~3); paint('id','部件','#rrggbb'); lift('id','部件',高度0~2); spin('id','部件',转速-5~5); 只用对应景物 parts 的英文键，id和部件必须是单引号字面量。flower 高度仅改变花茎，houses 表示周围房屋。室内机关部件用 core。
rain(true或false); flood(true或false); boost(秒数); light(低重力秒数); bounce(); shield(); 必须有可见变化。
自创房间时顶层 room 里放 2~4 个机关，需要设计位置、外观和用途。nodes 每行 [英文id,中文名,x,z,"#rrggbb","一句外观描述"]。x=-3.5~3.5,z=-2~1.5，间距大于2。几何建模由下一个模型负责。为每个机关设计一种能影响结果的交互。立式机械写 use，地面踏板写 ["step","机关id","","代码"] 当角色落脚时自动执行一次，离开或跳起后可再次触发，测试踩踏写 "go:机关id"。踏板不能同时有 use、near、tap。进入房间由系统自动寻路，solution 里写 "enter" 即可。不要定义名为“进入”的动作。通关时在室内和室外都给可见的变化。
solution 是验证器在真实物理引擎中逐步执行的测试路线，必须包含所需的每一次操作，让挑战真的通关。数组每项是字符串，直接写 id 表示走过去执行第一个 use，多次操作重复 id，选择其他动作写 "id|动词"；走近不操作 "go:id"；跳跃 "jump"；等待 "wait:3"；切换雨/潮 "rain"/"flood"；进入房间 "enter"，操作室内机关直接用其英文 id，出门 "exit"。只使用真实 id，流程 3~9 步。门由系统自动提供，进入/退出完全由 solution 的 "enter"/"exit" 操作，代码里绝不调用 enter() 或 exit()。同一机关默认可重复操作，同一目标同一动词只写一行 use，用 if 处理重复次数。变量仅1~4个。最多 7 段事件，整份程序控制在 1000 tokens 内。只为重要数值变量给出简短的中文标签 labels，供进度显示。`

function keepRoom(input){
  return input.revise&&input.base?.game?.room&&wantsRoom(input)&&
    !/(?:移除|去掉|删除|修改|换|重做|新增|重新设计).{0,8}(?:房间|造型|密室|机关)|(?:密室|房间|机关).{0,8}(?:换|重做|删除|移走)/.test(input.prompt)
}
export function gameMessages(spec,input,repair,goals=goalsFor(input,spec)){
  const world=spec.props.map(p=>({
    id:p.id,object:p.sourceName,place:p.name,form:p.form||p.kind,
    x:+p.x.toFixed(1),z:+p.z.toFixed(1),
    parts:Object.fromEntries(partsOf(p).map(k=>[k,partName(k,p)]))
  }))
  const previous=input.revise&&input.base?.game
  const content={request:input.prompt||'根据这些桌面物品构思一个有趣的新玩法',
    requirements:goals.requirements,world,sceneName:spec.title,theme:spec.theme,rainy:spec.rain,selected:input.selected,variation:input.seed,
    ...(previous?{previous:{title:previous.title,hint:previous.hint,vars:previous.vars,events:previous.events,
      labels:previous.labels,solution:previous.solution,room:previous.room&&{host:previous.room.host,title:previous.room.title,
        nodes:previous.room.nodes.map(row=>row.slice(0,5))}}}:{})}
  const fixed=keepRoom(input),room=!input.rule&&!fixed&&wantsRoom(input)
  const goal=input.rule?'这是局部联动程序。顶层加入 "mode":"rule"。只实现指定逻辑，省略 win、房间或多余剧情，solution 用最短操作清楚演示。没有状态时允许空 vars 对象。':
    fixed?'在 previous 基础上只修改用户点名的规则，保留全部机关 id 和操作。room 沿用原设计，不要输出 room，必须输出包含室内操作的完整 events 和 solution。':
    room?'本次必须有房间。为每个室内节点 id 单独编写对应的 use 或 step 事件。由你设计空间布局、装置数量和交互方式，优先满足用户指定的数量。室内的每个节点都要影响结果。除非另有要求，室外实物影响室内变量，最后在房间中通关并改变室外。不要给入口写假装进入的 use，直接在 solution 写 enter，结束后写 exit。':
    '优先满足指令本身，只写室外玩法。'
  const shape='{"title":"...","hint":"...",'+
    (room?'"room":{"host":"外部实物id","title":"...","hint":"室内操作提示","color":"#rrggbb","nodes":[["英文id","中文名",x,z,"#rrggbb","外观描述"],...]},':'')+
    '"solution":['+(room?'"实物id","enter","机关id","机关id","exit"':'"动作",...')+'],"vars":{"n":0},"labels":{"n":"状态名"},"events":[["use","id","动作","n++;say(\'当前值\'+n);"],...]}'
  const tools=(spec.links?.length?'bridged 表示主桥是否连通。用 bridge() 自动切换主桥。指定状态用 bridge(true) 搭桥、bridge(false) 撤桥。':'')+
    (spec.props.some(p=>p.kind==='volcano')?'erupt(\'火山id\') 喷发真实落石。':'')
  const system=author+tools+'\n'+(previous?'这是修改，不要重写无关内容。':'')+goal+'\n严格使用下面的顶层 JSON 格式和字段顺序，solution 必须是顶层字段，events 只放四项数组。最后一个 JS 字符串也要有结束双引号。对象结束后停止输出，不要附加解释、推演和 Markdown。\n'+shape
  const messages=[{role:'system',content:system},{role:'user',content:JSON.stringify(content)}]
  if(repair?.restart){
    messages.push({role:'user',content:'上次失败原因是 '+repair.reason+'。请保留用户要求，重新设计更清晰的事件和规则。先核对每步后的变量值，保证使用允许的输入就可以达到计算目标，且不能跳过要求的步骤。必需的操作要影响最终 if 条件，避免只发提示。'})
    return messages
  }
  if(repair)messages.push({role:'assistant',content:repair.previous},{role:'user',
    content:'验证器拒绝了上一版。具体错误为 '+repair.reason+'。请修复上述错误并返回完整 JSON，必须实际修改对应事件。用固定的小整数，不用随机数或时间作密码。事件名、id 和动词相同的多次操作合并到同一段代码中，用变量判断当前次数。'})
  return messages
}

function wantsRoom(input){
  if(/(?:不要|不用|无需|别|不需要).{0,6}(?:室内|房间|进屋)|只.{0,3}(?:室外|户外)|全程在外/.test(input.prompt))return false
  return /室内|房间|屋内|内部|进到|进屋|进门|进入|大厅|密室|踏板|地砖|踩板/.test(input.prompt)||input.mode==='build'||!input.prompt||!!(input.revise&&input.base?.game?.room)
}
// Recover the closing *JSON quote* of a final handler only if all outer
// delimiters are already present. Never complete source code or a missing row.
function readGame(answer,entry){
  try{return decode(answer)}
  catch(error){
    if(typeof answer!=='string'||answer.length>32000)throw error
    const fixed=answer.replace(/([;}])(\s*\]\s*\]\s*})/,'$1"$2')
    if(fixed===answer)throw error
    const game=decode(fixed)
    if(!Array.isArray(game?.events)||game.events.at(-1)?.length!==4)throw error
    entry.repairedQuote=true
    return game
  }
}
// A few local models put the two metadata records in the event list. Move
// them into the expected slots, then run the same full validator and replay.
function unpack(game,input){
  if(!Array.isArray(game?.events))return game
  const rows=[]
  for(const row of [...game.events,...(Array.isArray(game.events_extra)?game.events_extra:[])]){
    if(!Array.isArray(row))throw Error('events 应为二维数组')
    if(row[0]==='solution'&&!game.solution&&Array.isArray(row[1]))game.solution=row[1]
    else if(row[0]==='room'&&!game.room&&row[1]==='host'&&row[3]==='title'&&row[5]==='color'&&row[7]==='nodes')
      game.room={host:row[2],title:row[4],color:row[6],nodes:row[8]}
    else if(row[3]!==''){
      if(!row[0]&&['enter','exit','jump','second','weather','start'].includes(row[1]))[row[0],row[1]]=[row[1],'']
      if(row.length===3)row.splice(2,0,'')
      // A single unnamed machine action is unambiguous. Keep the authored
      // program intact and supply only its label in the control panel.
      if(row[0]==='use'&&!row[2]&&game.events.filter(e=>e?.[0]==='use'&&e[1]===row[1]).length===1){
        const choice=Array.isArray(game.solution)?game.solution.find(t=>typeof t==='string'&&t.startsWith(row[1]+'|')):undefined
        row[2]=choice?.split('|')[1]||'操作'
      }
      // The engine owns the enter button. A purely verbal imitation at the
      // same door would give the user two identically labelled choices.
      if(row[0]==='use'&&row[1]===game.room?.host&&/^(?:进入|进门|进入房间|进入密室|进屋)$/.test(row[2])&&
        !/\benter\s*\(/.test(row[3])){
        const name=row[1]+'|'+row[2]
        if(/^(?:(?:say|hint)\('[^']*'\)[\s;]*)+$/.test(row[3])){
          const only=game.events.filter(e=>e?.[0]==='use'&&e[1]===row[1]).length===1
          if(Array.isArray(game.solution))game.solution=game.solution.map(s=>s===name||only&&s===row[1]?'enter':s)
          continue
        }
        row[2]='准备'
        if(Array.isArray(game.solution))game.solution=game.solution.map(s=>s===name?row[1]+'|准备':s)
      }
      if(row[0]==='use'&&/^(点击|轻触|点按)$/.test(row[2])&&/点击|轻触|点按/.test(input.prompt)){
        if(Array.isArray(game.solution))game.solution=game.solution.map(s=>s===row[1]+'|'+row[2]?'tap:'+row[1]:s)
        row[0]='tap';row[2]=''
      }
      if(['jump','weather','second','start'].includes(row[0])&&row[1]&&row[3]?.includes("'"+row[1]+"'"))row[1]=''
      rows.push(row)
    }
  }
  delete game.events_extra
  game.events=rows
  return game
}
export async function authorGame(input,options){
  const {generate,usage,signal,remaining}=options
  const spec=compile({...input.base,game:undefined},input.seed)
  if(!spec.props.length)throw Error('没有可以绑定玩法的地点')
  let repair,approved,design,canRetryLogic=false
  const goals=goalsFor(input,spec)
  for(let attempt=0;attempt<6;attempt++){
    let answer
    if(remaining()<3000)throw Error(repair?.reason||'剩余生成时间不足')
    const entry={stage:'game'}
    usage.push(entry)
    const start=performance.now()
    try{
      const json=await generate(gameMessages(spec,input,repair,goals),input.rule?980:1500)
      answer=json?.choices?.[0]?.message?.content
      entry.input=json?.usage?.prompt_tokens
      entry.output=json?.usage?.completion_tokens
      const game=unpack(readGame(answer,entry),input)
      delete game.bindings
      delete game.additions
      if(keepRoom(input))game.room=structuredClone(input.base.game.room)
      if(input.rule)game.mode='rule'
      else if(game.mode==='rule')throw Error('请设计有状态和通关条件的挑战')
      if(!input.rule&&wantsRoom(input)&&!game.room)throw Error('请包含自创 room、室内机关和室内操作步骤')
      if(game.room&&Array.isArray(game.events)&&game.events.length)canRetryLogic=true
      design=prepareRoom(game)
      const missing=!game.solution&&game.mode!=='rule'
      if(missing)game.solution=['wait:1']
      const def=gameDefinition(game,spec)
      if(input.rule&&(def.room||[...def.rules.values()].some(fn=>fn.operations.has('win'))))
        throw Error('联动规则不需要 win 或 room，不要提前结束主挑战')
      bindGame(spec,def)
      canRetryLogic=true
      game.bindings=def.bindings
      const session=gameSession(def)
      const removed=new Set(spec.links.filter(l=>l.open===false).map(l=>l.id))
      session.attach({actor:spec.spawn,rain:spec.rain,flood:false,removed,
        action(op,id){
          if(op==='bridge'){if(removed.has(id))removed.delete(id);else removed.add(id)}
        }},()=>{},'start')
      if(def.challenge){
        // A correct proposed solution can hide a broken lock (e.g. 0+0===0
        // before either input has been collected). Test a short bypass too.
        const bypass=solve(def,session,false,{depth:def.room?2:1,limit:180})
        if(bypass&&bypass.filter(s=>s.op==='use').length<2){
          const trivial=await probeGame(spec,{signal,shortcut:bypass})
          if(trivial.won)throw Error('只需 '+tokensFor(bypass,def).join('、')+' 就能绕过谜题。win 必须检查前置条件，初始值不能满足。')
        }
      }
      let proof
      const check=(g,events)=>goals.check(def,g,events)
      try{
        if(missing)throw Error('请给出完整的 solution')
        proof=await probeGame(spec,{signal,check})
      }
      catch(error){
        if(!def.challenge||signal.aborted||!missing&&error.message.includes('不同 id'))throw error
        const alternative=solve(def,session,false,{checks:goals.checks})
        if(!alternative)throw error
        game.solution=tokensFor(alternative,def)
        bindGame(spec,gameDefinition(game,spec))
        proof=await probeGame(spec,{signal,check})
        entry.replanned=true
      }
      if(def.challenge&&def.room&&!proof.actions)throw Error('需要到达机关后才能通关')
      for(const {id,steps,reason} of goals.shortcuts(spec.game)){
        const trial=await probeGame(spec,{signal,shortcut:steps})
        if(trial.won)throw Error(id+' '+reason+'也能通关。把该操作取得的数值写进最后的胜利判断，确保不能绕过它。')
        entry.blockedShortcuts=(entry.blockedShortcuts||0)+1
      }
      entry.verified=proof
      approved=game
      break
    }catch(e){
      const reason=String(e.message).slice(0,230)
      entry.issue=reason
      const extra=input.provider==='local'&&canRetryLogic&&remaining()>18000
      const last=extra?5:canRetryLogic&&remaining()>10500?3:2
      if(signal.aborted||!answer||attempt>=last)throw Error(reason)
      repair={reason,previous:answer.slice(0,6800),restart:attempt===1||attempt===3}
    }finally{entry.ms=Math.round(performance.now()-start)}
  }
  if(design)await designRoom(approved,design,options,spec)
  gameDefinition(approved,spec)
  return approved
}
