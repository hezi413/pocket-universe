import {clamp,dist,mix,pad,terrain,local,low,high,sample} from './map.js'
import {berth,crossing,ferryPosition,otherBank} from './ferry.js'

export const DT=1/60
export const FAST=.48, SLOW=.13, EBB=-.42
export const names={ridge:'山路',bridge:'笔桥',island:'跳岛',jump:'直跳',walk:'步行',boat:'乘船'}
const speed=1.18
export const waterAt=(s,t=0)=>clamp(s.water+s.rate*t,low,high)
export function createWorld(map=sample()){
  const s={map,water:low,rate:0,g:12,energy:55,clock:0,
    pos:local(map.L,.86,.44),dir:.59,visited:[],log:[],memory:[],plan:null,active:null,
    job:'explore',why:'',delay:0,walking:false,charging:false,flight:null,fall:null}
  rethink(s,'初次抵达')
  return s
}
function log(s,event){
  s.log.unshift({time:s.clock,event})
  s.log.length=Math.min(s.log.length,32)
}
function remember(s,label){
  if(s.visited.includes(label))s.visited.splice(s.visited.indexOf(label),1)
  s.visited.push(label)
}
function objective(s){
  const m=s.map,t=terrain(m)
  if(s.rate>0||s.water>=-.04){
    return {id:'safe',name:'前往高地',target:local(m.R,-.85,.28)}
  }
  if(s.energy<35||((s.job==='charge'||s.reserve)&&s.energy<92))
    return {id:'charge',name:'补充能量',target:t.station}
  if (s.visitBank && m.boat) {
    const right = s.visitBank === 'R'
    return {id:'explore',name:'探索对岸',place:right?'高地':'庭院',
      target:right ? local(m.R,-1.42,.43) : local(m.L,-.44,.71)}
  }
  const places=[
    ['庭院',local(m.L,-.44,.71)],['瞭望台',local(m.L,1.69,-.6)],
    ['花圃',local(m.L,.44,1.03)],['高地',local(m.R,-1.42,.43)]
  ]
  // Least recently visited places first. Islands are evaluated for feasibility below.
  if(m.island)places.unshift(['新岛',m.island])
  const rank=([name])=>s.visited.indexOf(name)
  const [place,target]=places.sort((a,b)=>rank(a)-rank(b)).find(([name,p])=>!s.ignore?.includes(name)&&dist(p,s.pos)>.16)||places[0]
  return {id:'explore',name:'探索'+place,place,target}
}
function leg(a,b,kind,g,edge=null){
  const len=dist(a,b),jump=kind==='jump'
  const disc=5.5**2-2*g*(b.y-a.y)
  const duration=jump?(5.5+Math.sqrt(Math.max(0,disc)))/g:
    Math.max(.001,Math.hypot(len,b.y-a.y)/(kind==='bridge'?.81:speed))
  const short=jump&&(disc<0||len>duration*3.58+.0001)
  return {a,b,kind,g,edge,duration,short,range:duration*3.58,len}
}
export function position(e,time,level){
  if (e.kind==='board'||e.kind==='sail'||e.kind==='land') return ferryPosition(e,time,level)
  const k=clamp(time/e.duration,0,1),p=mix(e.a,e.b,e.short?Math.min(k,e.range*k/e.len):k)
  if(e.kind==='jump')p.y=e.a.y+5.5*time-e.g*time*time/2
  if(k>=1&&!e.short)return {...e.b,...(!e.b.bank?{road:e.edge}:{})}
  if(e.edge)p.road=e.edge
  else p.bank=e.a.bank
  return p
}
function score(s,legs,kind,blocked=''){
  let cost=0,reason=blocked,risk=null,riskTime=null
  for(const e of legs){
    if(e.short&&!reason){
      reason='跳距不足';risk=position(e,e.duration);riskTime=cost+e.duration
    }
    // Height is linear on land and concave in flight. Minimum clearance can
    // only occur at an endpoint or at the instant the rising water caps out.
    const cap=s.rate>0?(high-s.water)/s.rate-cost:-1
    for(const dt of [0,cap,e.duration]){
      if(reason||dt<0||dt>e.duration)continue
      const p=position(e,dt)
      if(p.y<waterAt(s,cost+dt)+.025){
        reason='将被淹';risk=p;riskTime=cost+dt
      }
    }
    cost+=e.duration
  }
  return {kind,legs,cost,reason,risk,riskTime,ok:!reason}
}
function routes(s,target){
  const m=s.map,t=terrain(m),g=s.g,out=[]
  const paths={ridge:t.ridge,bridge:[t.pl,t.pr]}
  const add=(lst,a,b,k='walk',edge=null)=>{
    if(dist(a,b)>.00001||Math.abs(a.y-b.y)>.001)lst.push(leg(a,b,k,g,edge))
  }
  const road=(lst,k,from,to)=>{
    const path=paths[k],inc=from<to?1:-1
    for(let i=from;i!==to;i+=inc)add(lst,path[i],path[i+inc],k,{kind:k,index:Math.min(i,i+inc)})
  }
  // When interrupted mid-route, compare following it and walking back to either bank.
  const starts=[]
  if(s.pos.road){
    const {kind:k,index:i}=s.pos.road,path=paths[k]
    if(m.island&&target.bank==='R'&&k==='ridge'){
      const l=[]
      add(l,s.pos,m.island,'jump');add(l,m.island,t.right,'jump');add(l,t.right,target)
      out.push(score(s,l,'island'))
    }
    for(const bank of ['L','R']){
      const j=bank==='L'?i:i+1,end=bank==='L'?0:path.length-1,l=[]
      add(l,s.pos,path[j],k,s.pos.road);road(l,k,j,end)
      starts.push({p:path[end],pre:l,via:k})
    }
  }else starts.push({p:s.pos,pre:[],via:'walk'})
  for(const {p,pre,via} of starts){
    if(p.bank===target.bank){
      const ls=[...pre];add(ls,p,target);out.push(score(s,ls,via));continue
    }
    if(p.bank==='I'||target.bank==='I'){
      const l=[...pre],o=p.bank==='I'?target:p,b=o.bank==='L'?t.left:t.right
      if(p.bank==='I'){add(l,p,b,'jump');add(l,b,target)}
      else {add(l,p,b);add(l,b,target,'jump')}
      const returnLeg=leg(target,b,'jump',g)
      out.push(score(s,l,'island',target.bank==='I'&&returnLeg.short?'无法返回':''));continue
    }
    const fromL=p.bank==='L'
    if (m.boat?.bank===p.bank) {
      const legs = [...pre]
      add(legs,p,berth(m,p.bank).shore)
      const start = legs.reduce((sum,e)=>sum+e.duration,0)
      const trip = crossing(s,p.bank,start)
      legs.push(...trip)
      add(legs,trip.at(-1).b,target)
      out.push(score(s,legs,'boat'))
    }
    for(const k of ['bridge','ridge']){
      if(k===via)continue
      const path=paths[k],end=path.length-1,l=[...pre]
      const a=fromL?0:end,b=fromL?end:0
      add(l,p,path[a]);road(l,k,a,b);add(l,path[b],target)
      out.push(score(s,l,k,k==='bridge'&&!t.supports.every(Boolean)?'未搭稳':''))
    }
    for(const k of ['jump','island']){
      const l=[...pre],a=fromL?t.left:t.right,b=fromL?t.right:t.left
      add(l,p,a)
      if(k==='island'&&m.island){
        add(l,a,m.island,'jump');add(l,m.island,b,'jump')
      }else add(l,a,b,'jump')
      add(l,b,target)
      out.push(score(s,l,k,k==='island'&&!m.island?'待画岛':''))
    }
  }
  const sorted=out.sort((a,b)=>Number(b.ok)-Number(a.ok)||a.cost-b.cost)
  return sorted.filter((r,i)=>sorted.findIndex(q=>q.kind===r.kind)===i)
}
export function predict(s,target=objective(s).target){return routes(s,target)}
function drop(s,cause){
  if(s.fall)return
  s.why=cause;s.fall={v:0,t:0};s.flight=null;s.plan=null;s.active=null;s.walking=false
  s.aboard=false
  log(s,cause+'，落水后从高地救起')
}
export function rethink(s,event=''){
  if(event)log(s,event)
  if(s.fall)return
  if(s.flight||s.aboard){s.pending=true;return}
  const {map:m,pos:p}=s
  if(p.road?.kind==='bridge'&&s.penChanged){
    s.penChanged=false
    const {pl,pr,supports}=terrain(m)
    const k=clamp(((p.x-pl.x)*(pr.x-pl.x)+(p.z-pl.z)*(pr.z-pl.z))/(dist(pl,pr)**2),0,1)
    if(!supports.every(Boolean)||dist(p,mix(pl,pr,k))>.13)return drop(s,'脚下的笔被移走了')
  }
  s.penChanged=false
  if(p.bank==='I'&&(!m.island||dist(p,m.island)>m.island.r))return drop(s,'脚下的平台消失了')
  s.ignore=[]
  let goal=objective(s),options=routes(s,goal.target)
  if(!options[0].ok&&goal.place==='新岛'){
    s.ignore=['新岛']
    s.memory.push('新岛暂不可达')
    goal=objective(s);options=routes(s,goal.target)
  }
  const chosen=options.find(r=>r.ok)
  const old=s.plan
  if(old&&s.active&&event)log(s,'原计划已更新，已走 '+(s.clock-old.start).toFixed(1)+' 秒')
  s.plan={goal,options,chosen,start:s.clock}
  s.job=goal.id
  s.active=chosen?{i:0,t:0}:null
  s.charging=false;s.walking=false;s.delay=0
  const short=options.find(x=>x.kind==='bridge')
  if(!chosen)s.why='没有安全路线，帮我挪笔或画岛吧'
  else if(chosen.kind==='boat')s.why=short?.reason==='将被淹'?'桥会被淹，我坐船去高地':'坐船过去更快'
  else if(options.some(r=>r.kind==='boat'&&r.ok))s.why=names[chosen.kind]+'比坐船快'
  else if(goal.id==='safe'){
    s.why=({ridge:short?.reason==='将被淹'?(s.water>.1?'低桥已被淹，沿山路继续走':'低桥会被淹，我走高处'):'沿山路去高地',
      bridge:'趁桥面还安全，赶快通过',jump:'现在可以直接跳到高地',
      island:'经小岛跳过去更快',walk:'水位上涨，先去高处'})[chosen.kind]
  }else if(goal.id==='charge')s.why='电量低了，我要去充电'
  else s.why=goal.place==='新岛'?'有新陆地，去看看吧':'去'+goal.place+'看看'
  if(chosen&&chosen.kind!=='walk')s.why+=' · '+chosen.cost.toFixed(1)+' 秒'
  if(s.memory.length>12)s.memory.shift()
  for(const r of options.filter(q=>!q.ok&&q.reason!=='待画岛')){
    const msg=names[r.kind]+' / '+r.reason
    if(!s.memory.includes(msg))s.memory.push(msg)
  }
  log(s,goal.name+' / '+(chosen?names[chosen.kind]+'，预计 '+chosen.cost.toFixed(1)+' 秒':'暂无安全路线'))
  if(!chosen||!chosen.legs.length)arrive(s)
}
function arrive(s){
  const {goal,chosen,start}=s.plan
  s.active=null;s.walking=false
  if(!chosen)return
  if(s.pos.bank===s.visitBank)s.visitBank=null
  log(s,goal.name+'，预计 '+chosen.cost.toFixed(1)+' 秒，实际 '+(s.clock-start).toFixed(1)+' 秒')
  if(goal.id==='safe')s.why='高地很安全，等水退了再出发'
  if(goal.id==='charge'){s.why='正在补充能量';s.charging=true;s.reserve=true}
  if(goal.id==='explore'){
    remember(s,goal.place)
    s.why='记住了'+goal.place+'的位置';s.delay=1.35
  }
}
export function edit(s,key,value,label){
  if(key==='sculpture'){
    s.map.sculpture=value
    log(s,label||'调整雕塑')
    return
  }
  if (key==='boat' && s.aboard) return
  if (key==='boat') s.visitBank=value ? otherBank(value.bank) : null
  if(key==='rate'){
    if(value>0&&s.job==='charge')s.reserve=true
    s.rate=value
  }else if(key==='g')s.g=value
  else {
    if(key==='pen')s.penChanged=true
    s.map[key]=value
  }
  rethink(s,label||'调整环境')
}
function advance(s,dt){
  let remain=dt
  while(s.active&&remain>1e-9){
    const run=s.active,legs=s.plan.chosen.legs,e=legs[run.i]
    const delta=Math.min(remain,e.duration-run.t)
    run.t+=delta;remain-=delta
    s.aboard=e.kind==='board'||e.kind==='sail'||e.kind==='land'
    s.walking=e.kind!=='jump'&&!s.aboard
    s.dir=Math.atan2(e.b.x-e.a.x,e.b.z-e.a.z)
    s.flight=e.kind==='jump'?e:null
    s.pos=position(e,run.t,s.water)
    if(run.t>=e.duration-1e-8){
      s.pos=position(e,e.duration,s.water);s.flight=null
      if(e.kind==='sail'){
        s.map.boat={...s.map.boat,bank:otherBank(s.map.boat.bank)}
        log(s,'渡船靠岸')
      }
      if(e.kind==='land')s.aboard=false
      if(s.pending&&!s.aboard){
        s.pending=false;rethink(s,'落地后重新判断');return
      }
      run.t=0
      if(++run.i===legs.length){arrive(s);return}
    }
  }
}
export function step(s,dt=DT){
  s.clock+=dt
  const prev=s.water
  s.water=waterAt(s,dt)
  if(s.fall){
    s.fall.v+=dt*s.g;s.pos.y-=dt*s.fall.v
    if((s.fall.t+=dt)>1.35){
      s.fall=null;s.pending=false;s.pos=local(s.map.R,-.85,.28)
      rethink(s,'已被救回高地')
    }
    return
  }
  if(s.charging)s.energy=Math.min(100,s.energy+dt*16)
  else if(s.active)s.energy=Math.max(0,s.energy-dt*2.52)
  if(s.active)advance(s,dt)
  if(s.pos.y<s.water-.015){drop(s,'水淹到了脚下');return}
  if(s.rate<0&&prev>=-.04&&s.water<-.04){rethink(s,'水位回落，恢复日常活动');return}
  if(s.job==='charge'&&s.charging&&s.energy>=92){
    s.reserve=false;rethink(s,'充电完成')
  }else if(s.job==='explore'&&s.energy<35&&!s.flight&&!s.aboard){
    rethink(s,'需要补能')
  }else if(s.delay>0&&(s.delay-=dt)<=0)rethink(s)
}
export function command(text){
  if(/不要|停止|别|取消/.test(text))return null
  if(/退水|退潮|水位下降|水退|降低水位|落潮/.test(text))return EBB
  if(/涨水|涨潮|水位上涨|水上涨|水位升高|水涨/.test(text))return /慢/.test(text)?SLOW:FAST
  return null
}
