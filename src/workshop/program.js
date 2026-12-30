// Pure compiler shared by browser, model validator and offline benchmarks.
// Positions are tabletop coordinates. All identifiers are assigned here.
import {clamp,pick,color,label,list,parts,events,avatars,playerScale} from './values.js'
import {project} from './projection.js'
import {artDirection} from './direction.js'
import {editOps,validateEdit,setEdits} from './edits.js'
import {planMissions,canEnter,checkDelivery} from './adventure.js'
import {bindGame,gameDefinition} from './game.js'
export {events,avatars}
const point=(x,z)=>({x,z})
const dist=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z)
const tau=Math.PI*2
const kinds=['tree','rock','house','tower','windmill','lighthouse','crystal','volcano','sculpt']
export function decode(text){
  if(typeof text!=='string'||text.length>32000)throw Error('需要简短的 JSON 对象')
  try{return JSON.parse(text.slice(text.indexOf('{'),text.lastIndexOf('}')+1))}
  catch{throw Error('场景指令不完整')}
}
export function validateCommand(c,world){
  if(c?.op==='plan'){
    if(!Array.isArray(c.steps)||!c.steps.length||c.steps.length>12)throw Error('操作计划需要 1～12 步')
    for(const step of c.steps){
      if(!step||step.op==='plan'||step.op==='undo'||step.op==='none')throw Error('计划中有不支持的步骤')
      validateCommand(step,world)
    }
    return c
  }
  if(editOps.includes(c?.op))return validateEdit(c,world)
  if(c?.op==='wait'){
    if(!Number.isFinite(c.seconds)||c.seconds<.1||c.seconds>30)throw Error('每次等待 0.1～30 秒')
    return c
  }
  if(c?.op==='exit')return c
  if(c?.op==='tap'){
    if(!world.some(p=>p.id===c.target&&p.tappable))throw Error('这里没有轻触事件')
    return c
  }
  if(c?.op==='use'){
    const place=world.find(p=>p.id===c.target)
    if(!place?.verbs?.length||c.verb&&!place.verbs.includes(c.verb))throw Error('请从景物的 verbs 中选择动作')
    return c
  }
  if(c?.op==='deliver'){checkDelivery(c,world);return c}
  if(!c||![...events,'interact','enter','jump','stop','auto','go','bind','none'].includes(c.op))throw Error('不支持这个动作')
  if(c.enabled!==undefined&&typeof c.enabled!=='boolean')throw Error('开关需要布尔值')
  if(c.target!==undefined&&typeof c.target!=='string')throw Error('目标需要物体标识')
  if(c.op==='enter'&&!world.some(o=>o?.type==='prop'&&o.id===c.target&&(canEnter(o)||o.enterable)))throw Error('这处景物没有入口')
  if(c.op==='interact'&&!world.some(o=>o?.type==='prop'&&o.id===c.target))throw Error('请指定要互动的景物')
  if(c.op==='go'&&(!c.target||!world.some(o=>o?.id===c.target)))throw Error('目标不存在')
  if(c.op==='activate'&&!world.some(o=>(['desk','landmark'].includes(o?.kind)||o?.switch)&&o.id===c.target))throw Error('请指定桌面实物')
  if(c.op==='bind'&&(![...events,'clear'].includes(c.event)||!world.some(o=>o?.type==='prop'&&o.id===c.target)))throw Error('请指定景物和联动动作')
  return c
}
function contour({x,z,rx,rz,shape}){
  const count=({triangle:3,hex:6,page:20,oval:24})[shape],exp=shape==='page'?.38:1
  const round=v=>Math.abs(v)<1e-9?0:Math.sign(v)*Math.pow(Math.abs(v),exp)
  return Array.from({length:count},(_,i)=>{
    const a=tau*i/count-Math.PI/2
    return [x+round(Math.cos(a))*rx,z+round(Math.sin(a))*rz]
  })
}
function inside(land,p,r){
  return land.outline.every(([x,z],i,pts)=>{
    const [a,b]=pts[(i+1)%pts.length]
    return (a-x)*(p.z-z)-(b-z)*(p.x-x)>=r*Math.hypot(a-x,b-z)
  })
}
function frame(a,b){
  const len=dist(a,b),u=(b.x-a.x)/len,v=(b.z-a.z)/len
  return {at:(s,t)=>point(a.x+s*u-t*v,a.z+s*v+t*u),len}
}
function distanceToSegment(p,a,b){
  const dx=b.x-a.x,dz=b.z-a.z,k=clamp(((p.x-a.x)*dx+(p.z-a.z)*dz)/(dx*dx+dz*dz),0,1)
  return Math.hypot(p.x-a.x-k*dx,p.z-a.z-k*dz)
}
function place(land,wanted,valid){
  if(valid(wanted))return wanted
  let best,score=Infinity
  for(let i=-12;i<=12;i++)for(let j=-12;j<=12;j++){
    const p=point(land.x+i*land.rx/12,land.z+j*land.rz/12),d=dist(p,wanted)
    if(d<score&&valid(p)){best=p;score=d}
  }
  return best
}
function layoutIslands(program){
  if(!program||typeof program.title!=='string'||!Array.isArray(program.lands)||program.lands.length<2||program.lands.length>6)throw Error('需要标题和 2～6 块陆地')
  const warnings=[],colors=['#2f9c88','#e77240','#ffe6a0'].map((c,i)=>color(program.colors?.[i],c))
  const route=[...list(program.route)],body=parts(program.body),sculpt=parts(program.sculpt)
  const lands=program.lands.map((row,i)=>{
    const [name,x,z,rx,rz,form]=list(row)
    if(![x,z,rx,rz].every(Number.isFinite))throw Error('陆地坐标无效')
    const station=i===route[0]||i===route[1]
    const land={type:'land',id:'land'+i,name:label(name,'陆地'+(i+1)),x:clamp(x,-9,9),z:clamp(z,-5.5,5.5),
      rx:clamp(rx,station?2.85:form==='triangle'?2.9:1.65,5),rz:clamp(rz,station?2.85:form==='triangle'?2.85:1.65,4),
      shape:pick(form,station?['oval','page','hex']:['oval','hex','page','triangle'])}
    return {...land,outline:contour(land)}
  })
  for(let i=1;i<lands.length;i++)if(lands.slice(0,i).some(l=>dist(l,lands[i])<1.5))throw Error('请分开陆地中心')
  const pair=(i,j)=>Number.isInteger(i)&&Number.isInteger(j)&&i!==j&&lands[i]&&lands[j]
  let rail=null,rails=[],destinations=[]
  if(route.length){
    let [i,j,kind,speed,c]=route
    if(!pair(i,j))throw Error('车站需要两个有效的陆地索引')
    if(dist(lands[i],lands[j])<4){
      j=lands.map((_,k)=>k).filter(k=>Math.min(lands[k].rx,lands[k].rz)>=2.6&&lands[k].shape!=='triangle').sort((a,b)=>dist(lands[i],lands[b])-dist(lands[i],lands[a]))[0]
      if(!pair(i,j)||dist(lands[i],lands[j])<4)throw Error('车站需在两座相距至少 4 的陆地上')
      warnings.push('车站过近，终点已调整至'+lands[j].name)
      route[1]=j
    }
    if(kind==='custom'&&!body.length)warnings.push('车身为空，使用蒸汽机车')
    const [a,b]=[i,j].map(k=>point(lands[k].x,lands[k].z))
    const {at,len}=frame(a,b)
    rail={type:'rail',id:'rail',name:'轨道',a,b,speed:clamp(speed,1.5,5,3.6),color:color(c,colors[0]),
      kind:pick(kind,body.length?['steam','tram','boat','custom']:['steam','tram','boat']),body}
    rails=[{a:at(-1.6,0),b:at(len+1.6,0),width:1.32}]
    destinations=[at(-.86,1.2),at(len-.86,1.2)]
  }
  const links=[],pairs=new Set()
  function connect(i,j,width){
    if(!pair(i,j))return false
    const key=[i,j].sort().join('-')
    if(pairs.has(key))return false
    pairs.add(key)
    const {at,len}=frame(lands[i],lands[j])
    const parallel=rail&&route.slice(0,2).sort().join('-')===key
    const off=parallel?(i===route[0]?-1.64:1.64):0
    // Only the lip of the bridge rests on land. Keeping full centre-to-centre
    // decks would reserve most of small islands and hide their main landmark.
    function lip(k,dir){
      let s=0
      while(s+.18<len*.38&&inside(lands[k],at((dir>0?0:len)+dir*(s+.18),off),.72))s+=.18
      return s
    }
    links.push({type:'link',id:'bridge'+links.length,name:lands[i].name+' · '+lands[j].name,
      a:at(lip(i,1),off),b:at(len-lip(j,-1),off),width:clamp(width,.85,1.6,1.2)})
    return true
  }
  for(const [i,j,w] of list(program.links).slice(0,9).map(list))connect(i,j,w)
  // A ride is a valid connection. Add only missing links, never a compulsory bypass.
  const reachable=new Set([0])
  while(reachable.size<lands.length){
    const before=reachable.size
    for(const key of [...pairs,...(rail?[route.slice(0,2).join('-')]:[])]){
      const [i,j]=key.split('-').map(Number)
      if(reachable.has(i)||reachable.has(j)){reachable.add(i);reachable.add(j)}
    }
    if(before===reachable.size){
      const i=lands.findIndex((_,k)=>!reachable.has(k))
      const j=[...reachable].sort((a,b)=>dist(lands[a],lands[i])-dist(lands[b],lands[i]))[0]
      connect(i,j,1.3);warnings.push('补齐了孤立陆地的通路')
    }
  }
  const props=[],roads=[...links,...rails],first=lands[0]
  const spawn=rail?destinations[0]:point(first.x,first.z)
  const protectedPoints=[spawn,...destinations]
  for(const row of list(program.props).slice(0,18)){
    const [kind,name,i,dx,dz,r,c]=list(row)
    const modelParts=Array.isArray(row?.[7])?parts(row[7]):sculpt
    if(!Number.isInteger(i)||!lands[i]||!kinds.includes(kind)||(kind==='sculpt'&&!modelParts.length))throw Error('检查景物类型、陆地索引和雕塑零件')
    const l=lands[i],wanted=point(l.x+clamp(dx,-5,5,0),l.z+clamp(dz,-5,5,0))
    let radius=clamp(r,.32,1.45,.62),p
    for(const scale of [1,.78,.55]){
      const rr=radius*scale
      p=place(l,wanted,q=>inside(l,q,rr*.85)&&protectedPoints.every(t=>dist(q,t)>rr+.65)&&
        props.every(o=>dist(o,q)>rr+o.r+.35)&&roads.every(t=>distanceToSegment(q,t.a,t.b)>rr+t.width/2+.1))
      if(p){radius=rr;break}
    }
    if(!p){warnings.push('空间不足，略过'+label(name,kind));continue}
    props.push({...p,type:'prop',id:'prop'+props.length,kind,name:label(name,kind),r:radius,color:color(c,colors[1]),parts:kind==='sculpt'?modelParts:[]})
  }
  if(!props.length)throw Error('未找到可放置景物的空间')
  return {lands,links,props,rail,spawn,warnings}
}
export function compile(program,seed=1){
  if(typeof program?.title!=='string')throw Error('需要世界名称')
  const layout=program.objects?project(program,seed):layoutIslands(program)
  const {props,rail,links,warnings}=layout
  setEdits(program,layout)
  const colors=['#2f9c88','#e77240','#ffe6a0'].map((c,i)=>color(program.colors?.[i],c))
  const when={}
  for(const [name,op] of list(program.when).slice(0,18).map(list)){
    const prop=typeof name==='string'&&name&&props.find(p=>p.name===name||p.sourceName===name)
    const action=typeof op==='string'?op.replace(/^toggle */i,'').toLowerCase():''
    if(layout.projection?.portals.includes(prop?.id))continue
    if(action==='bridge'&&links.some(o=>o.name===name))continue
    const available=action==='activate'?prop?.switch||['desk','landmark'].includes(prop?.kind):action==='ride'?rail:action==='bridge'?links.length:action==='erupt'?props.some(o=>o.kind==='volcano'):true
    if(prop&&events.includes(action)&&available)when[prop.id]=action
    else warnings.push('忽略无效联动 '+label(name,'未命名'))
  }
  const avatar={kind:pick(typeof program.avatar==='string'?program.avatar:program.avatar?.[0],avatars),color:color(program.avatar?.[1],'#ffbe55')}
  const {projection}=layout
  // Describe only interactions the compiler actually installed. Free-form
  // model prose can mention nonexistent keys, hidden paths or objectives.
  let story=label(program.story,'点选景物，或带伙伴去别处看看。',65)
  if(projection){
    const hints=[]
    if(projection.bridgeId)hints.push('点两岸间的虚线搭起笔桥，帮伙伴过岸')
    const gate=props.find(o=>projection.portals.includes(o.id))
    if(gate)hints.push('点「'+gate.name+'」让伙伴穿过星门')
    const verbs={rain:'切换降雨',flood:'改变潮汐',erupt:'引发喷发',bridge:'改变通路',ride:'前往车站',activate:'唤醒机关'}
    const seen=new Set()
    for(const o of props){
      const op=when[o.id]||(o.kind==='volcano'?'erupt':null)
      if(!op||seen.has(op))continue
      hints.push('点「'+o.name+'」'+verbs[op])
      seen.add(op)
    }
    if(!hints.length&&rail)hints.push('点「乘车」前往另一座站台')
    if(!hints.length)hints.push('带伙伴去「'+(props[0]||layout.lands[0]).name+'」看看')
    story=hints.slice(0,2).join('。')+'。'
  }
  const spec={title:label(program.title,'口袋宇宙'),story,colors,seed:seed>>>0,
    ...artDirection(program),avatar,...layout,missions:planMissions(program,layout),
    actorScale:playerScale(program.actorScale,projection?.sources?.length),
    when,water:-1.35,rain:program.rain===true}
  if(program.game)bindGame(spec,gameDefinition(program.game,spec))
  return spec
}
