// Offline replay of successful scripts/compare-worlds.mjs records. No provider or server imports.
// node scripts/verify-bench.mjs [--json] [--strict] [dist/world-bench/example.json ...]
import {readdirSync,readFileSync} from 'node:fs'
import {basename,join} from 'node:path'
import {fileURLToPath} from 'node:url'
import R from '@dimforge/rapier3d-compat/rapier.es.js'
import {compile} from '../src/workshop/program.js'
import {nextStep} from '../src/workshop/adventure.js'
import {simulate,distanceToProp} from '../src/workshop/simulation.js'
import {probeGame} from '../server/game-probe.mjs'

const distance=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z)
const seconds=t=>Math.round(t*100)/100
const counts=items=>items.length?items.filter(o=>o.ok).length+'/'+items.length:'不适用'
const onLand=(p,land)=>land.outline.every(([x,z],i,points)=>{
  const [a,b]=points[(i+1)%points.length]
  return (a-x)*(p.z-z)-(b-z)*(p.x-x)>=0
})

// Each action starts in a fresh physical world. A rescue at spawn is never an arrival.
function replay(spec,target){
  const world=new R.World({x:0,y:-9.81,z:0})
  let s
  try{
    s=simulate(world,spec)
    const {actor,vehicle}=s,{rail,spawn}=spec
    const exit=rail && {x:spawn.x+rail.b.x-rail.a.x,z:spawn.z+rail.b.z-rail.a.z}
    let boarded=false,moved=false,alighted=false,grounded=0
    const result=(ok,reason)=>({ok,seconds:seconds(s.t),reason})
    const pencil=spec.projection?.bridgeId
    if(pencil&&s.removed.has(pencil))s.action('bridge',pencil)
    if(target)s.action('go',target.id)
    else s.action('ride')
    for(let i=0;i<30*60;i++){
      s.step()
      if(actor.hit || s.log.some(msg=>msg.includes('救回')))return result(false,s.message)
      if(!target){
        if(s.phase==='boarding'){
          if(distance(vehicle,rail.a)>.05 || Math.abs(vehicle.speed)>.01)return result(false,'未在起点停车上客')
          boarded=true
        }
        if(boarded && actor.seated && Math.abs(vehicle.speed)>.1)moved=true
        if(s.phase==='alighting'){
          if(!moved || distance(vehicle,rail.b)>.05 || Math.abs(vehicle.speed)>.01)return result(false,'未在终点停车下客')
          alighted=true
        }
      }
      if(s.phase!=='idle')continue
      if(target){
        // The passage controller reports success after twelve steady steps.
        // A closed bridge or an interrupted passage cannot count as a visit.
        if(s.crossing?.state==='crossing')continue
        if(s.message!=='抵达'+target.name && s.crossing?.state!=='arrived')return result(false,s.message)
        if(target.outline){
          if(!onLand(actor,target))return result(false,'提示抵达但落脚点在岛外')
        }else{
          const clearance=distanceToProp(actor,target)
          if(!(clearance>=.235 && clearance<=.68))return result(false,'与物件边缘间距异常 '+clearance.toFixed(2))
        }
      }else if(!alighted || distance(actor,exit)>.15)return result(false,s.message)
      // Check support for several steps after removing the seat constraint.
      grounded=(!actor.airborne && !actor.seated && Math.abs(actor.y)<.05) ? grounded+1 : 0
      if(grounded===12){
        return result(true)
      }
    }
    return result(false,'30 秒超时 · '+s.message)
  }finally{
    s?.dispose()
    world.free()
  }
}

// Collect and deliver in a single continuous run. Verify each target against
// the actual physical position. Opening a pencil bridge is a player action.
function replayMissions(spec){
  if(!spec.missions.length)return []
  const world=new R.World({x:0,y:-9.81,z:0}),results=[]
  let s
  try{
    s=simulate(world,spec)
    const j=s.journey
    if(spec.projection?.bridgeId&&s.removed.has(spec.projection.bridgeId))s.action('bridge',spec.projection.bridgeId)
    for(const m of j.missions)for(const id of [m.from,m.to]){
      const start=s.t,place=spec.props.find(p=>p.id===id)
      s.action('interact',id)
      for(let i=0;i<2400&&j.work;i++)s.step()
      const reached=!s.actor.airborne&&!s.actor.seated&&distanceToProp(s.actor,place)<=.74
      const ok=reached&&(id===m.from?j.cargo&&nextStep(j)?.target===m.to:j.rewards.get(id)===m.kind)
      results.push({id,name:place.name,kind:m.kind,seconds:seconds(s.t-start),ok:!!ok,reason:ok?undefined:s.message})
      if(!ok)return results
    }
    return results
  }finally{
    s?.dispose();world.free()
  }
}

// Approximate centres from the two synthetic fixtures in 0–1000 image space.
// Check the observation before collision avoidance, then check the final order.
const fixtures={
  photo:[['book','书本',250,490],['pen','铅笔',490,470],['mug','杯子',820,470],
    ['clip','回形针',520,180],['eraser','橡皮',545,760]],
  devices:[['plant','绿植',160,190],['keyboard','键盘',380,620],
    ['mug','杯子',790,275],['mouse','鼠标',830,700]]
}
function checkObjects(fixture,s,require){
  if(!s.projection){require(false,'保留照片与地形的对应关系');return}
  const objects={}
  for(const [kind,name,x,y] of fixtures[fixture]){
    const matches=s.projection.sources.filter(o=>o.object===kind)
    // A pair of paperclips may be reported as one object or two.
    const item=matches.find(({bbox:[l,t,r,b]})=>Math.abs((l+r)/2-x)<=160 && Math.abs((t+b)/2-y)<=160)
    require(item,matches.length?name+'位置偏离原图':'识别'+name)
    if(item)objects[kind]=item
  }
  const {book,pen,mug,clip,eraser,plant,keyboard,mouse}=objects
  if(book && pen && mug)require(book.x<pen.x && pen.x<mug.x,'铅笔位于书杯之间')
  if(clip && pen && eraser)require(clip.z<pen.z && pen.z<eraser.z,'回形针在后、橡皮在前')
  if(plant && keyboard)require(plant.z<keyboard.z,'绿植在键盘后方')
  if(keyboard && mouse)require(keyboard.x<mouse.x,'鼠标在键盘右侧')
  if(mug && mouse)require(mug.z<mouse.z,'咖啡在鼠标后方')
}

// Shape fidelity and aesthetics still need a human.
function assess(task,p,s){
  const missing=[],warnings=[...s.warnings],{lands,props,when,rail}=s
  const require=(ok,why)=>{if(!ok)missing.push(why)}
  const named=pattern=>lands.find(l=>pattern.test(l.name))
  const rule=op=>Object.values(when).includes(op)
  if(s.projection){
    const ids=new Set([...lands,...props,...s.links].map(o=>o.id))
    const observed=s.projection.sources
    require(observed.length===p.objects.length,'每件实物均有投射结果')
    require(observed.every(o=>o.form&&ids.has(o.id)&&Number.isFinite(o.x)&&Number.isFinite(o.z)),'实物对应有效的地形、景物或桥')
    require(!props.some(o=>o.kind==='desk'),'实物已转换为世界场景')
  }
  if(['railway','desk','custom'].includes(task))require(rail,'可乘坐交通工具')
  if(p.sculpt?.length && !props.some(o=>o.parts.length))warnings.push('雕塑零件未用于任何景物')
  if(Object.hasOwn(fixtures,task)){
    require(!rail,'未要求交通工具时不生成载具')
    checkObjects(task,s,require)
  }else if(task==='play'){
    checkObjects('devices',s,require)
    const source=props.find(p=>p.sourceKind==='mug'),target=props.find(p=>p.sourceKind==='keyboard')
    require(s.theme==='ash'&&!s.rain,'末日色调，等待玩家开启下雨')
    require(!rail,'无多余交通工具')
    require(source?.form==='spire'&&target?.form==='garden','杯子水塔和键盘花园')
    require(target?.reactions?.some(r=>r.on==='rain'&&r.part==='flower'&&r.mode==='grow'),'花朵随雨生长')
    require(s.missions.some(m=>m.kind==='grow'&&m.from===source?.id&&m.to===target?.id),'机器人把杯中水送给键盘花园')
  }else if(task==='ember'){
    require(s.projection&&s.theme==='ash','废土主题')
    require(s.missions.length===3,'三项探索委托')
    require(props.some(o=>o.sourceKind==='keyboard'&&o.form==='garden'&&o.reactions?.some(r=>r.on==='rain'&&r.part==='flower')),'键盘上的花随雨生长')
  }else if(task==='palette'){
    require(s.theme==='custom'&&s.palette?.length===5,'手工指定世界配色')
    require(props.some(o=>o.sourceKind==='keyboard'&&o.form==='mill'),'键盘上的风车')
  }else if(task==='studio'){
    require(s.projection&&!rail,'照片投射步行场景')
    require(s.projection?.sources.length===12,'手工标注实物数')
  }else if(task==='railway'){
    const clocks=props.filter(o=>/钟|时计/.test(o.name))
    require(rail?.kind==='steam','蒸汽列车')
    require(s.links.length,'可撤独木桥')
    require(props.some(o=>o.kind==='volcano'),'火山')
    require(clocks.some(o=>o.kind==='sculpt' && o.parts.length),'用自定义零件建造钟楼')
    require(clocks.some(o=>when[o.id]==='rain') && !s.rain,'点击钟楼下雨')
    require(s.avatar.kind==='fox','狐狸')
    if(/飞艇|飞船/.test(p.story))warnings.push('检查故事中的交通工具与实际车体是否一致')
  }else if(task==='desk' && s.projection){
    checkObjects('photo',s,require)
  }else if(task==='desk'){
    const book=named(/书|笔记本|册/),cup=named(/杯/),pencil=named(/铅笔|彩笔|笔杆|笔尖|笔芯/)
    require(book,'地名保留书本')
    require(cup,'地名保留杯子')
    if(book && cup)require(book.x<cup.x,'书左杯右')
    if(pencil && book && cup)require(book.x<pencil.x && pencil.x<cup.x,'铅笔位于书杯之间')
    if(!pencil)warnings.push('地名未检出铅笔，需看交通工具是否表达铅笔')
    const clip=named(/曲别针|回形针/),eraser=named(/橡皮/)
    if(clip?.z>0 || eraser?.z<0)warnings.push('回形针或橡皮前后位置反转')
    if(!Object.keys(when).length)warnings.push('未绑定点击玩法')
  }else if(task==='custom'){
    const keyboard=named(/键盘|键帽/),mouse=named(/鼠标/),coffee=named(/咖啡|杯/),plant=named(/绿植|盆栽|多肉/)
    require(s.theme==='night','夜晚')
    if(s.projection)checkObjects('devices',s,require)
    else{
      require(keyboard,'地名保留键盘')
      require(mouse,'地名保留鼠标')
      require(coffee,'地名保留咖啡杯')
    }
    if(keyboard && mouse && keyboard.x>=mouse.x)warnings.push('键盘和鼠标左右反转')
    if(coffee && mouse && coffee.z>=mouse.z)warnings.push('咖啡和鼠标前后反转')
    if(plant && keyboard && plant.z>=keyboard.z)warnings.push('绿植和键盘前后反转')
    require(rail?.kind==='custom' && rail.body.length,'自定义车身零件')
    require(rule('flood'),'点击涨水')
    if(!/鲸/.test(s.title+s.story))warnings.push('标题和故事未提及鲸鱼，需核对车身形状')
  }else if(!s.game)warnings.push('未知任务，仅检查通用程序和物理执行')
  return {missing,warnings}
}

async function inspect(path){
  const {program,seed,model,ms,metrics,error,task:brief,usage}=JSON.parse(readFileSync(path,'utf8'))
  if(error)return {file:basename(path),model,modelMs:ms,error,ok:false}
  const spec=compile(program,seed)
  const task=metrics?.task || brief || basename(path,'.json').split('-').at(-1)
  const ride=spec.rail && !Object.hasOwn(fixtures,task) ? replay(spec) : null
  const visit=o=>({id:o.id,name:o.name,...replay(spec,o)})
  const props=spec.props.map(visit),lands=spec.lands.map(visit)
  const missions=replayMissions(spec)
  const checks=assess(task,program,spec)
  let game
  if(spec.game){
    try{game={...await probeGame(spec),ok:true}}
    catch(e){game={ok:false,reason:e.message};checks.missing.push('专属玩法重放失败 · '+e.message)}
  }else if(usage?.some(p=>p.stage==='fallback'))checks.missing.push('已回退至基础委托')
  const ok=(!ride || ride.ok) && [...props,...lands,...missions].every(o=>o.ok) && !checks.missing.length
  return {file:basename(path),model,task,title:spec.title,modelMs:ms,ride,props,lands,missions,game,...checks,ok}
}
function print(row){
  const {file,modelMs,ride,props,lands,missions,missing,warnings}=row
  if(row.error){console.error(file+'  生成或重放失败 · '+row.error);return}
  const trip=ride ? (ride.ok?'乘坐通过 '+ride.seconds+' s':'乘坐失败 · '+ride.reason) : '未测试乘坐'
  const duration=Number.isFinite(modelMs)?'请求 '+(modelMs/1000).toFixed(2)+' s':'手工示例'
  console.log(file+'  '+row.title+'  '+duration+'  '+trip+
    '  景物 '+counts(props)+'  取送 '+counts(missions)+(lands.length?'  陆地 '+counts(lands):'')+
    (row.game?.ok?'  '+(row.game.won?'挑战通关':'联动触发')+' '+row.game.steps+' 步':''))
  for(const o of [...props,...lands,...missions])if(!o.ok)console.log('  未达  '+o.name+' '+o.seconds+' s · '+o.reason)
  if(missing.length)console.log('  缺项  '+missing.join(' · '))
  if(warnings.length)console.log('  提醒  '+warnings.join(' · '))
}

const args=process.argv.slice(2)
const dir=fileURLToPath(new URL('../dist/world-bench/',import.meta.url))
const files=args.filter(s=>!s.startsWith('--'))
if(!files.length){
  try{files.push(...readdirSync(dir).filter(n=>n.endsWith('.json')).sort().map(n=>join(dir,n)))}
  catch(e){if(e.code!=='ENOENT')throw e}
}
if(!files.length){console.error('找不到已保存的成功记录，请先运行 scripts/compare-worlds.mjs');process.exit(1)}
await R.init()
const rows=[]
for(const file of files){
  try{rows.push(await inspect(file))}
  catch(e){rows.push({file:basename(file),error:e.message,ok:false})}
}
if(args.includes('--json'))console.log(JSON.stringify(rows,null,2))
else{
  console.log('按当前编译器重放已保存的记录。请求为历史用时，乘坐和抵达按模拟秒计。')
  rows.forEach(print)
  const totals=key=>counts(rows.flatMap(row=>row[key]||[]))
  console.log('乘坐 '+totals('ride')+'，景物 '+totals('props')+'，陆地 '+totals('lands')+'，委托取送 '+totals('missions')+'，物理与结构缺项检查通过 '+counts(rows)+'。视觉还原度、创意与未保存的失败请求未计入。')
}
if(rows.some(r=>r.error || (args.includes('--strict') && !r.ok)))process.exitCode=1
