import {events} from './program.js'
import {nouns} from './projection.js'
import {editCommand,editClauses,byReference,reaction,housesPattern,features} from './edits.js'
import {canEnter,deliveryOrder} from './adventure.js'

const activatable=o=>o.kind==='desk'||o.kind==='landmark'||o.switch
function byName(items,name){
  if(!name)return
  const candidates=items.filter(o=>o.name?.includes(name)||o.sourceName?.includes(name)||nouns[o.sourceKind]?.includes(name))
  if(candidates.length===1)return candidates[0].id
}

// A direct gesture, a typed command and a generated rule all pass through here.
// Unknown requests remain unknown instead of firing a partial keyword match.
function compositeEdit(q,items){
  if(/(?<!同)时|下雨|靠近|点击|联动|先去|送到|取水|浇花/.test(q))return
  // A missing subject in the second clause inherits the same support.
  const parts=editClauses(q)
  if(parts.length===1&&housesPattern.test(q)&&features.garden[2].test(q)){
    const together=q.match(/^(.+?)(?:和|跟|与|、|以及|还有)(.+?)(?:都|一起|同时)?((?:变|长|加|更|提高|降低|放大|缩小|调|改|拉)[^，。]*)$/)
    if(together)parts.splice(0,1,together[1]+together[3],together[2]+together[3])
  }
  if(parts.length<2||parts.length>12)return
  let scope=items
  const steps=[]
  for(const clause of parts){
    const step=editCommand(clause,scope)
    if(step?.op!=='edit')return
    steps.push(step)
    scope=items.map(o=>({...o,selected:o.id===step.target,selectedPart:o.id===step.target?step.part:undefined}))
  }
  return {op:'plan',steps}
}
export function command(text,items){
  const q=text.replace(/[。！!]/g,'').trim()
  const references=items.flatMap(o=>[o.name,o.sourceName].filter(name=>name&&q.includes(name)).map(name=>({name,id:o.id})))
    .sort((a,b)=>b.name.length-a.name.length)
  let id=references[0]?.id
  if(/^(请)?(先)?别动(了)?$/.test(q))return {op:'stop'}
  if(/不|(?<![特分])别|勿|禁止/.test(q))return {op:'none'}
  const many=compositeEdit(text.trim(),items)
  if(many)return many
  const link=reaction(q,items)
  if(link)return link
  const order=deliveryOrder(q,items,byReference)
  if(order)return order
  if(!/^(请)?点亮/.test(q)&&/^(?:当|以后|每次|如果|设置|让)*(?:点击|点一下|点按|轻触|点)/.test(q)){
    const props=items.filter(o=>o.type==='prop')
    const clicked=q.split(/的时候|时|之后|后|就|，|,/)[0]
    const prop=byReference(clicked,props.filter(o=>!o.selected||[o.name,o.sourceName,nouns[o.sourceKind]].some(n=>n&&clicked.includes(n))))||
      props.find(o=>o.id===id)
    if(!prop)return null
    id=prop.id
    const name=[prop.name,prop.sourceName,nouns[prop.sourceKind]].filter(v=>v&&q.includes(v)).sort((a,b)=>b.length-a.length)[0]
    const tail=name?q.slice(q.indexOf(name)+name.length):q.slice(clicked.length)
    if(/清除联动|取消联动/.test(tail))return {op:'bind',target:id,event:'clear'}
    const event=command(tail,[])
    if(event&&events.includes(event.op))return {op:'bind',target:id,event:event.op}
    return null
  }
  const edit=editCommand(q,items)
  if(edit)return edit
  const object=byReference(q,items.filter(o=>o.type==='prop'))
  if(/^(?:让)?(?:机器人|伙伴|角色)?(?:跳|起跳|跳跃|跳一下|跳起来|jump)$/i.test(q))return {op:'jump'}
  if(/走进|进入|进去|进到|到.+里面|进城|进屋|进塔|进门|去.+房间|探索内部|^进/.test(q)&&(canEnter(object)||object?.enterable))return {op:'enter',target:object.id}
  if(/互动|取水|接水|浇水|灌溉|浇灌|收集信号|发射信号|取电芯|供电|通电|送电|送水|修复|调整棱镜|转动棱镜|照料/.test(q)){
    const dest=items.find(o=>o.objective)
    const target=object||dest
    if(target)return {op:'interact',target:target.id}
  }
  // Only reversible conditions have an "off" command. Cancelling a one-shot
  // action must never fall through and start it.
  if(/^(?:请)?(?:点亮|激活|唤醒|熄灭)/.test(q)){
    const name=q.replace(/^(?:请)?(?:点亮|激活|唤醒|熄灭)/,'').trim()
    id=id||byName(items.filter(activatable),name)
    if(id||!name)return {op:'activate',target:id,enabled:!q.includes('熄灭')}
    return null
  }
  if(/停止|取消/.test(q)){
    if(/下雨|降雨|暴雨|雨停/.test(q))return {op:'rain',enabled:false}
    if(/涨潮|涨水|水位上/.test(q))return {op:'flood',enabled:false}
    return {op:'none'}
  }
  if(/停雨|雨停|放晴|晴天/.test(q))return {op:'rain',enabled:false}
  if(/下雨|降雨|暴雨/.test(q))return {op:'rain',enabled:true}
  if(/退水|退潮|水位下降|降低水位/.test(q))return {op:'flood',enabled:false}
  if(/涨潮|涨水|淹没|水位上/.test(q))return {op:'flood',enabled:true}
  if(/撤.*桥|移走.*桥|拆.*桥|桥.*移走|移走.*笔$|把.*笔移走/.test(q))return {op:'bridge',target:id,enabled:false}
  if(/恢复.*桥|复桥|修桥|架.*桥|桥.*回来|搭.*桥/.test(q))return {op:'bridge',target:id,enabled:true}
  if(/喷发|喷火/.test(q))return {op:'erupt',target:id}
  if(/乘车|上车|坐.*车|乘.*车|搭车|坐船/.test(q))return {op:'ride'}
  if(/自由活动|探索|自己走/.test(q))return {op:'auto',enabled:true}
  if(/停下|等一下|原地等待/.test(q))return {op:'stop'}
  if(/(?:去|到|前往|走向|抵达)对岸|过桥$|过河$/.test(q))return {op:'go',target:'opposite'}
  if(/^(请)?(穿过|穿越|走进|进入)/.test(q)){
    const name=q.replace(/^(请)?(穿过|穿越|走进|进入)/,'').trim()
    id=id||byName(items.filter(activatable),name)
    if(id&&items.some(o=>o.id===id&&o.kind==='landmark'))return {op:'activate',target:id,enabled:true}
  }
  if(items.some(o=>o.id===id&&o.type==='link'))id=undefined
  if(!id&&object&&/去|到|找|前往/.test(q)&&!object.selected)id=object.id
  if(!id&&/去|到|找|前往/.test(q)){
    const name=q.replace(/^.*(?:去|到|找|前往)/,'').trim()
    id=byName(items.filter(o=>o.type!=='link'&&(activatable(o)||o.sourceName)),name)
  }
  if(id&&/去|到|找|前往/.test(q))return {op:'go',target:id}
  return null
}

// Keep the exported file, current click handlers and reset state in agreement.
export function bindClick(spec,program,{target,event}){
  const item=spec.props.find(o=>o.id===target)
  if(!item||![...events,'clear'].includes(event))throw Error('请指定景物和动作')
  if(event==='activate'&&!activatable(item))throw Error('此处没有可激活的景物')
  if(event==='ride'&&!spec.rail)throw Error('这里没有载具')
  if(event==='erupt'&&!spec.props.some(o=>o.kind==='volcano'))throw Error('这里没有火山')
  if(event==='bridge'&&!spec.links.length)throw Error('这里没有木桥')
  if(spec.props.filter(o=>o.name===item.name).length!==1)throw Error('请先为重名景物改名')
  if(event==='clear')delete spec.when[target]
  else spec.when[target]=event
  const when=spec.props.filter(o=>spec.when[o.id]).map(o=>[o.name,spec.when[o.id]])
  return {...program,when}
}

export function execute(runtime,c){
  const {op,enabled}=c
  let {target}=c
  const {spec,sim:s}=runtime
  if(op==='deliver'){
    s.journey.deliver(c)
    runtime.sync()
    return
  }
  if(![...events,'interact','use','tap','enter','jump','stop','auto','go'].includes(op))return '没能理解这条指令'
  if(op==='tap'&&!spec.props.some(o=>o.id===target&&o.tappable))return '这里没有轻触事件'
  if(op==='go'&&target==='opposite'){
    target=spec.projection?.goalId
    if(!target)return '请指定要去的地点'
  }
  if(op==='activate'){
    if(!spec.props.some(activatable))return '这里没有可激活的景物'
    if(!target)target=spec.props.filter(o=>activatable(o)&&enabled!==s.active.has(o.id)).sort((a,b)=>Math.hypot(a.x-s.actor.x,a.z-s.actor.z)-Math.hypot(b.x-s.actor.x,b.z-s.actor.z))[0]?.id
    if(!target||enabled===s.active.has(target))return enabled?'已点亮':'未点亮'
    if(enabled===false&&spec.projection?.portals?.includes(target)){
      s.action('activate',target,false)
      runtime.sync()
      return
    }
  }
  if(op==='bridge'){
    const link=spec.links.find(l=>l.id===target)||spec.links.find(l=>l.id===spec.projection?.bridgeId)||
      spec.links.find(l=>enabled===s.removed.has(l.id))||spec.links[0]
    if(!link)return '这里没有木桥'
    target=link.id
    if(enabled===!s.removed.has(target))return enabled?'桥已搭好':'桥已撤走'
  }
  if(op==='erupt'&&!spec.props.some(p=>p.id===target&&p.kind==='volcano'))target=undefined
  if(['auto','rain','flood'].includes(op)&&enabled===s[op])return '已经是这个状态了'
  s.action(op,target,op==='use'?c.verb:undefined)
  runtime.sync()
}
