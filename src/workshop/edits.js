// Edits are relative to a named, fitted model. They don't change the measured
// photo, the land graph or the collider. Save names, never transient ECS ids.
import {checkReaction,createReaction,setReactions,reactionCommand,reactionRows} from './reactions.js'
import {clamp,color,list,parts,playerScale,sideSlots} from './values.js'
import {nouns,forms} from './projection.js'
import {artDirection,themeFrom,themes,themeNames,findForm,shades,adjectiveColor,tintsFrom,validTints,tintTargets} from './direction.js'

export const features={
  garden:['flower','花朵',/花朵|花瓣|鲜花|朵花|大花|小花|花儿|花头|玫瑰|flower|bloom|petals?|花(?!园|圃|海|田)/i],
  mill:['rotor','风叶',/扇叶|叶片|风叶|风轮|桨叶|风翼|blades?|rotor/i],
  forge:['gear','齿轮',/齿轮|齿盘|gear/i],
  spire:['wheel','水轮',/水车|水轮|wheel/i],
  observatory:['orb','星球',/月亮|星球|天体|球体|星核|orb|moon|planet/i],
  grove:['crown','树冠',/树冠|树叶|枝叶|叶子|crown|leaves/i],
  beacon:['lamp','灯盏',/灯光|灯罩|灯泡|灯盏|探照灯|灯芯|lamp/i],
  guardian:['head','头部',/脑袋|头部|头盔|头顶|的头|head/i],
  citadel:['flag','旗帜',/旗帜|旗子|彩旗|旗|flag/i],
  shrine:['lantern','灯笼',/灯笼|提灯|灯盏|lantern/i],
  arch:['portal','门心',/门心|漩涡|旋涡|光圈|光环|vortex/i],
  crystal:['gem','晶核',/晶核|宝石|水晶球|晶体|gem/i]
}
export const ornaments=[...Object.keys(features),'sculpt']
export const featureOf=o=>Object.hasOwn(features,o?.form)?features[o.form]:null
export const hasHouses=o=>o?.parts?.includes('houses')||!!(o?.box&&
  ['monitor','keyboard','calculator','phone','laptop'].includes(o.sourceKind))
export const housesPattern=/房子|房屋|小屋|楼房|高楼|楼群|小楼|楼宇|两边的建筑|周围的建筑|houses?|buildings?/i
const shapes={ball:'球体',ring:'圆环',cone:'锥体',tube:'圆柱',box:'方块'}
function pieces(o){
  // A brief carries labels only. The actual mesh data stays in the browser.
  if(o?.labels)return Object.keys(o.labels).filter(k=>/^(piece|add)\d+$/.test(k))
  return [...list(o?.parts).map((_,i)=>'piece'+i),...list(o?.extra?.parts).map((_,i)=>'add'+i)]
}
export function piece(o,part){
  const key=part?.match(/^(piece|add)(\d+)$/)
  return key&&(key[1]==='piece'?o?.parts:o?.extra?.parts)?.[+key[2]]
}
export function partName(part,o){
  if(o?.labels?.[part])return o.labels[part]
  const detail=piece(o,part)
  if(detail)return detail.label||shapes[detail.kind]+' '+(Number(part.match(/\d+/)[0])+1)
  return Object.values(features).find(f=>f[0]===part)?.[1]||({core:'主体',extra:'装饰',houses:'房屋'})[part]
}
export function partsOf(o){
  const f=featureOf(o)
  return ['core',...(f?[f[0]]:[]),...(hasHouses(o)?['houses']:[]),...(o?.extra?['extra']:[]),...pieces(o)]
}
export function labelsOf(o){
  return Object.fromEntries(pieces(o).map(k=>[k,partName(k,o)]))
}
function namedPiece(q,o){
  const labels=labelsOf(o),matches=Object.keys(labels).filter(k=>q.includes(labels[k]))
  if(matches.length)return matches.sort((a,b)=>labels[b].length-labels[a].length)[0]
  const rows=Object.keys(labels).filter(k=>q.includes(labels[k].split(' ')[0]))
  if(!rows.length)return
  const index=q.match(/第([一二三四五六七八九]|\d+)/)?.[1]
  if(index)return rows[Number(index)-1]||rows['一二三四五六七八九'.indexOf(index)]
  if(rows.length===1)return rows[0]
}
export const editOps=['edit','decorate','theme','tint','resize','undo','react']
const identifier=p=>p.sourceName||p.name
const limits=part=>part==='core'?[.48,1.65]:[.32,2.6]
const anchors={left:'左侧',right:'右侧',top:'顶端'}
const anchorOf=q=>/左边|左侧|左面|左端|靠左/.test(q)?'left':/右边|右侧|右面|右端|靠右/.test(q)?'right':
  /上方|正上|顶部|顶端|顶上|中间|中央|中心/.test(q)?'top':undefined
const key=(rows,name)=>rows.filter(o=>o?.name!==name)
function resolve(props,name){
  if(typeof name!=='string'||!name)return null
  const items=props.filter(p=>identifier(p)===name||p.name===name)
  return items.length===1?items[0]:null
}
// Corrections can rename the source while keeping the landmark. If the
// landmark itself is gone, its edits and rules must not attach to a future
// object that happens to reuse the name.
export function retargetSource(program,previous,nextName){
  if(!previous)return
  const matches=name=>name&&(name===previous.sourceName||name===previous.name)
  const relabel=name=>name===previous.sourceName?nextName:name
  if(!nextName)delete program.game
  else if(program.game?.bindings)for(const [id,name] of Object.entries(program.game.bindings))
    program.game.bindings[id]=relabel(name)
  for(const field of ['edits','decorations']){
    if(!Array.isArray(program[field]))continue
    program[field]=program[field].filter(e=>nextName||!matches(e?.name))
    for(const e of program[field])if(e?.name)e.name=relabel(e.name)
  }
  for(const [field,indexes] of [['when',[0]],['missions',[0,1]],['reactions',[1,2]]]){
    if(!Array.isArray(program[field]))continue
    const rows=field==='reactions'?reactionRows(program):program[field]
    program[field]=rows.filter(r=>Array.isArray(r)&&(nextName||!indexes.some(i=>matches(r[i]))))
    for(const r of program[field])for(const i of indexes)if(r[i])r[i]=relabel(r[i])
  }
}
export function setEdits(program,spec){
  for(const p of spec.props){
    delete p.edits
    delete p.extra
  }
  for(const e of list(program.decorations).slice(-18)){
    const p=resolve(spec.props,e?.name)
    if(!p||!ornaments.includes(e.form))continue
    const components=parts(e.parts)
    if(e.form==='sculpt'&&!components.length)continue
    p.extra={form:e.form,parts:components,color:color(e.color)}
    if(Object.hasOwn(anchors,e.anchor)&&(e.anchor==='top'||sideSlots(p)))p.extra.anchor=e.anchor
  }
  setReactions(program,spec,partsOf)
  for(const e of list(program.edits).slice(-64)){
    const p=resolve(spec.props,e?.name)
    if(!p||!partsOf(p).includes(e.part))continue
    p.edits??={}
    p.edits[e.part]={scale:clamp(e.scale,...limits(e.part),1),height:clamp(e.height,.3,3,1),color:color(e.color),speed:clamp(e.speed,0,5,1)}
  }
}

export function validateEdit(c,world){
  if(c.op==='undo')return c
  if(c.op==='tint'){
    if(!validTints(c.tints)||c.theme!==undefined&&(!themes.includes(c.theme)||c.theme==='custom'))throw Error('请指定有效的环境色')
    return c
  }
  if(c.op==='react'&&c.target==='actor'){checkReaction(c,world);return c}
  if(c.op==='resize'){
    if(c.reset!==undefined&&typeof c.reset!=='boolean'||c.reset!==true&&(!Number.isFinite(c.factor)||c.factor<=0||c.factor>10))throw Error('请指定伙伴的缩放倍数')
    return c
  }
  if(c.op==='theme'){
    if(!themes.includes(c.theme)||artDirection(c).theme!==c.theme)throw Error('请指定主题或完整的五色色板')
    return c
  }
  const o=world.find(o=>o?.type==='prop'&&o.id===c.target)
  if(!o)throw Error('请先选中一处景物')
  if(c.color!==undefined&&!color(c.color))throw Error('颜色需要六位十六进制色值')
  if(c.reset!==undefined&&typeof c.reset!=='boolean')throw Error('需要明确是否还原')
  if(c.factor!==undefined&&(!Number.isFinite(c.factor)||c.factor<=0||c.factor>10))throw Error('请使用正的缩放倍数')
  if(c.height!==undefined&&(!Number.isFinite(c.height)||c.height<=0||c.height>10))throw Error('请指定有效的高度倍数')
  if(c.anchor!==undefined){
    if(!Object.hasOwn(anchors,c.anchor)||!(c.op==='decorate'||c.op==='edit'&&c.part==='extra'))throw Error('请指定装饰的位置')
    if(c.anchor!=='top'&&!sideSlots(o))throw Error('这里没有足够的侧台空间，可以把装饰放在顶端')
  }
  if(c.op==='decorate'){
    if(!c.reset&&(!ornaments.includes(c.form)||c.form==='sculpt'&&!parts(c.parts).length))throw Error('装饰缺少有效造型')
    if(c.reset&&!o.extra)throw Error('这里还没有添加装饰')
    return c
  }
  if(!partsOf(o).includes(c.part))throw Error('这处景物没有这个部件')
  if(c.op==='react'){checkReaction(c,world);return c}
  if(c.speed!==undefined&&(!Number.isFinite(c.speed)||c.speed<0||c.speed>5))throw Error('动作速度应在 0～5 倍之间')
  if(!c.reset&&!c.color&&!c.anchor&&c.speed===undefined&&c.factor===undefined&&c.height===undefined)throw Error('请说明大小、高度、颜色、位置或转速')
  return c
}

export function revise(program,spec,c){
  validateEdit(c,spec.props)
  if(c.op==='react'&&c.target==='actor')return createReaction(program,spec,null,c)
  if(c.op==='tint'){
    const theme=c.theme||program.theme
    const tints={...(theme===program.theme?program.tints:{}),...c.tints}
    return {program:{...program,theme,tints},message:'已调整'+Object.keys(c.tints).map(i=>tintTargets[i]).join('和')}
  }
  if(c.op==='resize'){
    const actorScale=playerScale(c.reset?undefined:spec.actorScale*c.factor,spec.projection?.sources?.length)
    return {program:{...program,actorScale},message:'伙伴大小 · '+Math.round(actorScale*100)+'%'}
  }
  if(c.op==='theme'){
    const {theme,palette}=artDirection(c)
    return {program:{...program,theme,tints:undefined,palette:theme==='custom'?palette:undefined},message:'已切换到'+themeNames[theme]}
  }
  const item=spec.props.find(p=>p.id===c.target)
  const name=resolve(spec.props,identifier(item))===item?identifier(item):item.name
  if(resolve(spec.props,name)!==item)throw Error('请先为重名景物改名')
  if(c.op==='react')return createReaction(program,spec,item,c)
  const edits=list(program.edits).filter(e=>e?.name!==name||(c.op==='decorate'?
    e.part!=='extra'&&!/^add\d+$/.test(e.part):e.part!==c.part))
  if(c.op==='decorate'){
    const decorations=key(list(program.decorations),name)
    if(!c.reset)decorations.push({name,form:c.form,color:c.color,anchor:c.anchor,parts:c.form==='sculpt'?c.parts.slice(0,20):undefined})
    if((c.factor||c.height)&&!c.reset)edits.push({name,part:'extra',scale:clamp(c.factor,...limits('extra'),1),height:clamp(c.height,.3,3,1)})
    // A new sculpture can reuse add0, add1… for completely different parts.
    // Don't let the old ornament's rules transfer to them.
    const next={...program,decorations,edits}
    if(item.extra&&Array.isArray(program.reactions))next.reactions=reactionRows(program).filter(([, ,ref,part])=>
      ![item.name,item.sourceName].includes(ref)||!/^extra$|^add\d+$/.test(part))
    return {program:next,item,part:c.reset?'core':'extra',
      message:name+(c.reset?' · 已移除装饰':' · 已添加'+forms[c.form])}
  }
  const part=c.part,old=item.edits?.[part]||{scale:1,speed:1}
  const scale=clamp(old.scale*(c.factor??1),...limits(part),1)
  const speed=c.speed??old.speed,height=clamp((old.height??1)*(c.height??1),.3,3,1)
  if(!c.reset)edits.push({name,part,scale,height,speed,color:c.color||old.color})
  const changes=[],next={...program,edits}
  if(c.anchor){
    next.decorations=list(program.decorations).map(d=>resolve([item],d?.name)?{...d,anchor:c.anchor}:d)
    changes.push('已移到'+anchors[c.anchor])
  }
  if(c.reset)changes.push('已还原')
  else{
    if(c.factor!==undefined)changes.push(scale===old.scale?'已到缩放上限或下限':Math.round(scale*100)+'%')
    if(c.height!==undefined)changes.push(height===old.height?'已到高度限制':Math.round(height*100)+'%')
    if(c.color)changes.push('已改色')
    if(c.speed!==undefined)changes.push(speed===0?'暂停转动':speed+' 倍速')
  }
  const subject=c.height===undefined?partName(part,item):part==='flower'?'花茎高度':partName(part,item)+'高度'
  return {program:next,item,part,message:name+' · '+subject+' '+changes.join(' / ')}
}

// Resolve and stage the entire edit on a copy. Nothing in the running world
// is changed if a later step names an absent part or exceeds a limit.
export function reviseMany(program,spec,steps){
  if(!steps?.length||steps.length>12)throw Error('每次最多执行 12 步')
  const preview={...spec,props:spec.props.map(p=>({...p}))}
  const messages=[],targets=new Set()
  let all=false,resize=false,item,part
  for(const c of steps){
    if(!editOps.includes(c.op)||c.op==='undo')throw Error('请单独撤销，或组合可编辑的部件')
    const next=revise(program,preview,c)
    program=next.program
    if(next.item){
      item=spec.props.find(p=>p.id===next.item.id)
      part=next.part
      targets.add(item)
    }
    if(c.op==='resize'){
      resize=true
      preview.actorScale=playerScale(program.actorScale,preview.projection?.sources?.length)
    }
    if(c.op==='theme'||c.op==='tint')all=true
    setEdits(program,preview)
    if(c.op==='edit'&&!c.reset&&!next.item.edits?.[part])throw Error('未能修改'+next.item.name)
    messages.push(next.message)
  }
  return {program,item,part,targets:all?null:targets,resize,message:messages.join(' · ')}
}

const colorChange=new RegExp('(?:换成|改成|变成|涂成|刷成|换为|染成|设为|变为|调成|换个|用|变|改|涂|成|想要|要)(?:一个|一朵|亮|纯|淡|更|很|偏|点|一点|成|为|是|的|得| )*('+Object.keys(shades).sort((a,b)=>b.length-a.length).join('|')+')')
function shadeOf(q){
  const hex=q.match(/#[0-9a-f]{6}\b/i)?.[0]
  const value=q.match(colorChange)?.[1]||q.match(/^(.{1,2})色$/)?.[1]
  return hex||shades[value]
}
function factorOf(q){
  const big=/更大|变大|变得大|变的?更?大|放大|加大|长大|变粗|大一点|大点|大一?些|大一?圈|加倍|增大|扩大|巨大|特别大|bigger|larger|enlarge/i.test(q)
  const small=/更小|变小|缩小|调小|小一点|小点|小一?些|小一?圈|减小|缩成|小一半|smaller|shrink/i.test(q)
  const times=q.match(/(\d+(?:\.\d+)?|[一二两三四五半])\s*倍/)
  const numeric=times&&({一:1,二:2,两:2,三:3,四:4,五:5,半:.5}[times[1]]||Number(times[1]))
  if(small||big){
    const by=numeric===1?2:numeric||(/一半|加倍/.test(q)?2:/一点|些|点儿/.test(q)?1.24:1.62)
    return small&&by>1?1/by:by
  }
  if(numeric&&/大小|尺寸|比例|原来/.test(q))return numeric
}
// Parsing and checking must agree on which noun a multiplier refers to.
// Keep a shared predicate ("花和房屋都变高") intact, but split different
// predicates ("花缩小并把房屋变高") before measuring either change.
export function editClauses(text){
  const clauses=text.split(/[，,。！!；;\n]|然后|接着|同时(?=让|把|将|给)|并且|并把|并让|顺便|再让|再把|(?<=高|大|矮|小|倍|色|点|%)\s*、?\s*(?=房子|房屋|小屋|花朵|花也|花茎|花变|楼房|小楼)/).map(q=>q.trim()).filter(Boolean)
  for(let i=1;i<clauses.length;i++){
    if(!heightOf(clauses[i-1]))continue
    const q=clauses[i]
    if((housesPattern.test(q)||features.garden[2].test(q))&&/^(?:周围的?|旁边的?)?(?:房子|房屋|小楼|花|花朵|花茎)也?(?:调到|到|变成|设为)(?:原来的?)?[\d.一二三四两半]+\s*(?:倍|[%％])$/.test(q))
      clauses[i]='高度'+q
  }
  return clauses
}
export function heightOf(q){
  const up=/变(?:的|得)?(?:更|再|很|特别)?高|长高|更高|加高|拉高|增高|拔高|升高|提高.{0,4}高度|高一?点|高一?些|高一倍|高一截|高两倍|倍高|纵向拉伸|花茎.{0,6}(?:长一半|拉长)|taller|height/i.test(q)
  const down=/变(?:的|得)?(?:更|再)?矮|变低|更矮|降低.{0,4}高度|矮一|矮点|压低|压扁|缩短|shorter/i.test(q)
  const vertical=/(?:提高|降低)\s*(?:\d+(?:\.\d+)?\s*[%％]|一半)/.test(q)&&!/(?:速度|亮度|饱和度|透明度)/.test(q)
  if(!up&&!down&&!vertical&&!/高度/.test(q))return
  if(/(?:比.{0,5}|再)(?:长|高)一半/.test(q))return 1.5
  const times=q.match(/(\d+(?:\.\d+)?|[一二两三四五半])\s*倍/)
  const pct=q.match(/(\d+(?:\.\d+)?)\s*[%％]/)
  if(pct)return /变成|调到|设为|到原来/.test(q)?+pct[1]/100:1+(down||vertical&&q.includes('降低')?-1:1)*pct[1]/100
  if(vertical&&q.includes('一半'))return q.includes('降低')?.5:1.5
  const multiplier=times&&({一:2,二:2,两:2,三:3,四:4,五:5,半:.5}[times[1]]||Number(times[1]))
  if(!up&&!down&&!multiplier&&!/加倍|减半/.test(q))return
  const value=multiplier||(/一半|加倍|减半/.test(q)?2:/一点|些|点儿/.test(q)?1.25:1.65)
  return (down||/减半/.test(q))&&value>1?1/value:value
}
// Share the same units between direct controls, model-generated plans and
// checks on a completed game. An unqualified “taller” has no fixed ratio.
export function heightRequests(text,items){
  const requests=[]
  let subject=items.find(p=>p.selected)
  for(const q of editClauses(text)){
    const named=byReference(q,items.map(p=>({...p,selected:false})))
    if(named)subject=named
    if(/不要|不许|别让|不需要|不变|保持原|禁止|不用|不要再/.test(q))continue
    const height=heightOf(q)
    if(!height)continue
    const exact=/倍|半|[%％]/.test(q)
    for(const [part,re] of [['flower',features.garden[2]],['houses',housesPattern]]){
      if(!re.test(q))continue
      const matches=items.filter(p=>p.parts?.includes(part)||partsOf(p).includes(part))
      const target=subject&&matches.some(p=>p.id===subject.id)?subject.id:matches.length===1?matches[0].id:undefined
      if(matches.length)requests.push({part,height,exact,target})
    }
  }
  return requests
}
export function byReference(q,items){
  // Use a full source name ahead of a generic noun, and don't guess among twins.
  const side=v=>v.replace(/(左|右)(?:边|侧|面的?|方)的?/g,'$1')
  const ref=side(q)
  const scores=items.map(o=>{
    const names=[o.name,o.sourceName].filter(v=>typeof v==='string'&&v&&(q.includes(v)||/左|右/.test(v)&&ref.includes(side(v))))
    const noun=nouns[o.sourceKind]
    const score=names.length?10+Math.max(...names.map(v=>v.length)):noun&&q.includes(noun)?noun.length:0
    return {o,score}
  }).sort((a,b)=>b.score-a.score)
  if(!scores[0]?.score){
    const selected=items.find(o=>o.selected)
    if(selected)return selected
    const form=findForm(q)
    const options=form&&items.filter(p=>p.form===form)
    return options?.length===1?options[0]:undefined
  }
  const best=scores.filter(x=>x.score===scores[0].score)
  return best.length===1?best[0].o:best.find(x=>x.o.selected)?.o
}
export const reaction=(q,items)=>reactionCommand(q,items,byReference,featureOf,features,namedPiece)
export function editCommand(q,items){
  if(/^(?:请)?(?:撤销|撤回|回退|undo)(?:上一步|上次|刚才的修改|编辑|修改)?$/i.test(q))return {op:'undo'}
  const {theme}=themeFrom(q)
  const tints=tintsFrom(q)
  if(tints)return {op:'tint',tints,theme}
  if(theme&&(/世界|主题|风格|色调|画风|场景|环境|天空|换成|变成|切换|氛围/.test(q)||['末日','废土','深海','霓虹','赛博朋克','星夜'].includes(q)))return {op:'theme',theme}
  const props=items.filter(o=>o.type==='prop')
  let o=byReference(q,props)
  const houses=housesPattern.test(q)
  const request=!houses&&Object.values(features).find(f=>f[2].test(q))
  const height=heightOf(q),factor=height===undefined?factorOf(q):undefined,color=shadeOf(q)
  const speed=/别转|停转|停止旋转|停止转动|静止|停住/.test(q)?0:/转快|快一点|快点|加速|转得快|转的快|更快/.test(q)?2:
    /放慢|慢一点|慢点|减速|转得慢|转的慢|更慢/.test(q)?.4:/恢复转|继续转|开始转/.test(q)?1:undefined
  const reset=/还原|恢复原样|恢复大小|重置外观/.test(q)
  if((factor||height||reset)&&/(?:机器人|伙伴|主角|角色|小狐狸|小兔子|小猫|robot|avatar)/i.test(q)&&
    !request&&!houses&&!/(?:机器人|伙伴|主角|角色)(?:去|把|给|为|帮|的)/.test(q))return {op:'resize',factor:factor??height,reset}
  const add=/(?:加上|新增|再加|添加|增加|加一|种一|盖一|建一|长出|放一|摆一|种上|搭一|开一)/.exec(q)
  if(add){
    // Parse the support separately. "在花园上加一座蓝色风车" should not
    // add another garden or use the color from a source such as 白色键盘.
    const support=byReference(q.slice(0,add.index),props)
    const description=q.slice(add.index+add[0].length),form=findForm(description)
    if(!support||!ornaments.includes(form))return null
    return {op:'decorate',target:support.id,form,color:shadeOf(description)||adjectiveColor(description),factor,
      anchor:anchorOf(q.replace(support.sourceName||support.name,''))}
  }
  if(!o&&request){
    const options=props.filter(x=>featureOf(x)===request)
    if(options.length===1)o=options[0]
  }
  if(!o)return null
  const target=o.id,form=findForm(q)
  if(o.extra&&/删除|移除|去掉|拿掉/.test(q)&&(/装饰|刚加|刚放/.test(q)||form===o.extra.form))
    return {op:'decorate',target,reset:true}
  const move=q.match(/(?:移到|移至|移动到|放到|挪到|搬到|放在|挪去|调整到)(.+)/)
  if(o.extra&&move&&anchorOf(move[1])&&(/装饰|刚加|刚放|它/.test(q)||form===o.extra.form||o.selectedPart==='extra'))
    return {op:'edit',target,part:'extra',anchor:anchorOf(move[1])}
  if(!factor&&!height&&!color&&speed===undefined&&!reset)return null
  const exact=namedPiece(q,o)
  const extra=o.extra&&(featureOf(o.extra)===request||/装饰|刚加|刚放/.test(q))
  if(request&&request!==featureOf(o)&&!extra&&!exact){
    if(request===features.garden&&factor&&factor>1)return {op:'decorate',target,form:'garden',color,factor}
    return null
  }
  if(houses&&!hasHouses(o)&&!exact&&!['house','tower','citadel'].includes(o.form||o.kind))return null
  const part=exact||(houses?(hasHouses(o)?'houses':'core'):extra?'extra':request?.[0])||(/主体|整体|整座/.test(q)?'core':o.selectedPart||'core')
  return {op:'edit',target,part,factor,height,color,speed,reset}
}
