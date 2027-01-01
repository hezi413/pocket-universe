// A small, reversible effect graph. Only the current physics/weather snapshot
// can drive a channel. Effects cannot trigger more actions or mutate a program.
import {list} from './values.js'
import {distanceToProp} from './footprint.js'

export const conditions={rain:'下雨',flood:'涨水',near:'接近',active:'启动',always:'持续'}
export const effects={grow:'变大',shrink:'收缩',float:'浮动',spin:'旋转',glow:'发光',pulse:'呼吸',fast:'加速',freeze:'停转'}
export const forces={bounce:'弹跳',dash:'冲刺',light:'低重力'}
export const localCondition=on=>on==='near'||on==='active'
const channel=mode=>['grow','shrink','pulse'].includes(mode)?'size':['fast','freeze'].includes(mode)?'speed':mode
// Short model replies sometimes omit the trigger column when the source and
// target coincide. The saved representation always has all five columns.
export function reactionRows(program){
  return list(program.reactions).slice(-24).map(row=>{
    const [on,name,part,mode]=list(row)
    return row?.length===4&&Object.hasOwn(effects,mode)?[on,localCondition(on)?name:'',name,part,mode]:list(row)
  })
}

export function checkReaction(c,items){
  const player=c.target==='actor'
  if(player&&c.part!=='body')throw Error('请指定伙伴本身')
  if(c.mode==='clear')return
  if(!Object.hasOwn(conditions,c.on)||!Object.hasOwn(player?forces:effects,c.mode))throw Error('没有这个条件或动作')
  const source=items.find(o=>o.type==='prop'&&o.id===c.source)
  if(localCondition(c.on)&&!source)throw Error('请指定触发机关的景物')
}
export function setReactions(program,spec,partsOf){
  for(const p of spec.props){delete p.reactions;delete p.switch}
  spec.playerRules=[]
  const find=name=>typeof name==='string'&&name&&(spec.props.find(o=>o.name===name)||spec.props.find(o=>o.sourceName===name))
  for(const [on,ref,name,part,mode] of reactionRows(program)){
    const source=localCondition(on)?find(ref):null,player=name==='@player'&&part==='body'
    const target=player?null:find(name)
    if(!player&&(!target||!partsOf(target).includes(part)))continue
    if(!Object.hasOwn(conditions,on)||!Object.hasOwn(player?forces:effects,mode))continue
    if(localCondition(on)&&!source)continue
    if(on==='active')source.switch=true
    const footprint=source&&Object.fromEntries(['id','x','z','box','r','w','d','yaw'].map(k=>[k,source[k]]))
    const rules=player?spec.playerRules:(target.reactions??=[])
    rules.push({on,source:footprint,part,mode})
  }
}
export function createReaction(program,spec,item,c){
  const source=spec.props.find(o=>o.id===c.source)
  const ref=localCondition(c.on)?source?.name:''
  const target=item?.name||'@player'
  const reactions=reactionRows(program).filter(row=>{
    const [on,s,name,part,mode]=row
    const matches=target===name||item?.sourceName===name
    const sameTrigger=on===c.on&&(!localCondition(c.on)||ref===s||source?.sourceName===s)
    return !(matches&&part===c.part&&(c.mode==='clear'||sameTrigger&&channel(mode)===channel(c.mode)))
  })
  if(c.mode!=='clear'){
    if(reactions.length>=24)throw Error('联动已满，先清除一个部件的联动')
    reactions.push([c.on,ref,target,c.part,c.mode])
  }
  const message=c.mode==='clear'?(item?'已清除部件联动':'已清除伙伴联动'):
    conditions[c.on]+ref+' → '+(item?.name||'伙伴')+' · '+(item?effects:forces)[c.mode]
  return {program:{...program,reactions},item,logic:!item,part:c.part,message}
}
export function triggered(r,s){
  if(r.on==='near')return !s.actor.airborne&&!s.actor.seated&&distanceToProp(s.actor,r.source)<1.17
  if(r.on==='active')return s.active.has(r.source.id)
  return r.on==='always'||!!s[r.on]
}

const matchEffect=q=>{
  if(/放大|大一点|巨大|变大|更大|长大|生长|绽放|盛开|长高|grow|bigger/i.test(q))return 'grow'
  if(/缩小|收缩|变小|更小|shrink/i.test(q))return 'shrink'
  if(/呼吸|脉动|跳动|一大一小|pulse/i.test(q))return 'pulse'
  if(/光芒|发亮|亮起|发光|闪烁|glow/i.test(q))return 'glow'
  if(/浮起来|浮动|漂浮|飘起|飘浮|悬浮|上下飘|升起|float/i.test(q))return 'float'
  if(/加速|快一点|更快/.test(q))return 'fast'
  if(/停止|停转|静止/.test(q))return 'freeze'
  if(/转动|旋转|自转|转起来|spin/i.test(q))return 'spin'
}
export function reactionCommand(q,items,byReference,featureOf,features,namedPiece){
  // A timed condition must not be parsed as an immediate weather command.
  const condition=q.match(/(?:下雨|降雨|雨天|涨潮|涨水|靠近|接近|走近|点亮|点击|启动|唤醒|激活)(.*?)(?:的时候|时|之后|后|就|，|,|(?=让|使))/)
  const props=items.filter(o=>o.type==='prop')
  const tail=condition?q.slice(condition.index+condition[0].length):q
  const zone=/弹跳区|弹簧板|弹跳板|加速区|冲刺区|低重力区/.test(tail)
  const on=!condition?(zone?'near':'always'):/^(下雨|降雨|雨天)/.test(condition[0])?'rain':/^涨/.test(condition[0])?'flood':
    /^(靠近|接近|走近)/.test(condition[0])?'near':'active'
  const source=localCondition(on)?byReference(condition?.[0]||q,props):null
  if(localCondition(on)&&!source)return null
  const player={op:'react',target:'actor',part:'body',on,source:source?.id}
  if(/(?:清除|关闭|取消|移除)(?:机器人|伙伴|角色)(?:的)?(?:联动|物理效果)/.test(q))return {...player,mode:'clear'}
  if(/低重力|降低重力|重力减半|重力变小|轻重力|月球重力|low gravity/i.test(tail))return {...player,mode:'light'}
  if(zone||condition||/机器人|伙伴|角色/.test(tail)){
    if((zone||condition)&&/弹起|弹飞|弹跳|弹簧板|弹到|跳起来|蹦起来|起跳/.test(tail))return {...player,mode:'bounce'}
    if(/冲刺|加速区|跑得快|跑得更快|加速跑|移动加速|(?:机器人|伙伴|角色)加速/.test(tail))return {...player,mode:'dash'}
  }
  const mode=/清除部件联动|取消部件联动|取消动效|去掉动效/.test(q)?'clear':matchEffect(tail)
  if(!mode||!condition&&!['float','spin','pulse','glow','clear'].includes(mode))return null
  if(!condition&&/添加|加一|放一|建一|增加|多一|新增|种一/.test(tail))return null
  const feature=Object.values(features).find(f=>f[2].test(tail))
  let item=source&&/^(?:让|使|把)?它/.test(tail)?source:byReference(tail,props)
  if(!item&&feature){
    const candidates=props.filter(p=>featureOf(p)===feature)
    if(candidates.length===1)item=candidates[0]
  }
  if(!item)item=source
  if(!item)return null
  const exact=namedPiece?.(tail,item)
  const extra=item.extra&&(/装饰|刚加|刚放/.test(tail)||feature&&feature===featureOf(item.extra))
  if(feature&&featureOf(item)!==feature&&!extra&&!exact)return null
  const part=exact||(extra?'extra':feature?.[0])||(/主体|整体|整座/.test(tail)?'core':item.selectedPart||'core')
  return {op:'react',target:item.id,source:source?.id,on,part,mode}
}
