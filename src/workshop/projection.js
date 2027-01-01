// Photo coordinates describe relationships. The world is made of navigable
// terrain and mechanisms; the input boxes live only in the correspondence map.
import {observe} from './desk.js'
import {distanceToProp,gapBetween,gapToSegment} from './footprint.js'
import {photoTilt,proportions,resized,fitsShore} from './proportions.js'
import {clamp,color,label,list,parts,pick} from './values.js'

export const nouns={
  bottle:'水瓶',calculator:'计算器',monitor:'显示器',keyboard:'键盘',tube:'软管',tissue:'纸巾包',
  jar:'罐子',figure:'玩偶',pen:'笔',book:'书本',mug:'杯子',mouse:'鼠标',plant:'盆栽',speaker:'音箱',
  phone:'手机',laptop:'笔记本电脑',headphones:'耳机',box:'方盒',lamp:'台灯',clock:'时钟',clip:'回形针',
  eraser:'橡皮',custom:'自定义实物'
}
export const forms={
  book:'层页悬崖',mesa:'苔原高地',ridge:'锯齿山脉',atoll:'珊瑚环礁',bridge:'跨岸桥',
  spire:'涌泉高塔',citadel:'千窗城',observatory:'观星台',grove:'巨树森林',shrine:'古神殿',
  mill:'风之磨坊',forge:'齿轮工坊',beacon:'引航灯塔',garden:'花海',crystal:'晶簇',
  guardian:'守护石像',arch:'星门',volcano:'火山',sculpt:'自由造型'
}
const natural=['book','mesa','ridge','atoll']
const geographies=['isles','valley','sky','rift']
const choices={
  book:['book','book','shrine','book'],pen:['beacon','mill','observatory','bridge'],
  mug:['spire','garden','observatory','spire'],keyboard:['citadel','ridge','forge','citadel'],
  bottle:['volcano','spire','beacon','volcano'],calculator:['forge','shrine','citadel','observatory'],
  monitor:['observatory','ridge','arch','shrine'],speaker:['shrine','mill','arch','crystal'],
  jar:['garden','atoll','shrine','spire'],plant:['grove','garden','grove','grove'],
  mouse:['crystal','guardian','beacon','atoll'],tube:['ridge','garden','mill','beacon'],
  clip:['arch','crystal','arch','mill'],figure:['guardian','guardian','shrine','guardian'],
  tissue:['mesa','garden','grove','book'],box:['ridge','mesa','citadel','forge'],
  clock:['observatory','forge','beacon','mill'],lamp:['beacon','grove','spire','beacon'],
  phone:['shrine','forge','observatory','mesa'],laptop:['citadel','mesa','forge','citadel'],
  headphones:['arch','grove','arch','shrine'],eraser:['crystal','mesa','garden','forge']
}
const defaults=['grove','crystal','beacon','mill']
const dist=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z)
const mean=(a,k)=>a.reduce((n,o)=>n+o[k],0)/a.length
const slot=i=>geographies[(i>>>0)%4]
const isPlace=o=>natural.includes(o.form)
const invent=(o,i)=>(choices[o.object]||defaults)[(i>>>0)%4]
const known=k=>typeof k==='string'&&Object.hasOwn(forms,k)
// One photo frame, shared by all themes, the orthographic camera and both maps.
// Reserve extra depth to compensate for the vertical foreshortening in the view.
export {photoTilt}
function photoFrame(program){
  const aspect=clamp(program.photoAspect,.5,2.2,4/3)
  const ratio=aspect*Math.sin(photoTilt)
  const w=clamp(22*ratio,12,24)
  return {x:0,z:0,w,d:w/ratio}
}
function measure(program,seed,frame=photoFrame(program)){
  const rows=list(program.objects)
  if(rows.length<1||rows.length>16)throw Error('照片需要 1～16 件可辨认的实物')
  return rows.map((row,i)=>{
    const raw=observe(row,i,seed)
    const [l,t,r,b]=raw.bbox
    // Place upright objects towards the foot of their visible outline. A
    // bottle across the whole frame should stand in front of the keyboard.
    const upright=({bottle:.86,jar:.68,figure:.68,plant:.62,speaker:.65,lamp:.76})[raw.object]
    // A cropped screen along the top is mostly a background silhouette.
    const cropped=raw.object==='monitor'&&t===0&&b<170
    const foot=cropped ? .23 : upright&&(b-t)/(r-l)>1.23 ? upright : .5
    const u=(l+r)/2,v=t+(b-t)*foot
    const x=(u/1000-.5)*frame.w,z=(v/1000-.5)*frame.d
    const fallback=invent(raw,seed)
    const form=known(row[9])?row[9]:Object.keys(forms).find(k=>
      typeof row[9]==='string'&&row[9].split(/[^a-z]+/i).includes(k))||
      (row[9]==='page-strata cliff'?'book':fallback==='bridge'?'beacon':fallback)
    const angle=Number.isFinite(row[6])?-clamp(row[6],-180,180)*Math.PI/180:raw.yaw
    return {...raw,...proportions(raw,frame,angle),x,z,u,v,i,sourceName:raw.name,form,worldName:label(row[10],''),
      parts:form==='sculpt'?parts(row[11]):[],size:Math.sqrt((r-l)*(b-t))}
  })
}

// Alternative readings of the *same* measured boxes, including manual corrections.
// This is a local remix, separate from a fresh model request.
export function remix(program,seed,current){
  const places=measure(program,seed)
  const next=(geographies.indexOf(current)+1)%4
  const geography=slot(next),designed=new Set()
  const hasAxis=o=>places.some(a=>onAxis(a,o)<-1.4)&&places.some(a=>onAxis(a,o)>1.4)
  // Choose the next composition from this inventory, not a saved map. Avoid
  // filling a dense photograph with copies of a single landmark.
  let state=seed>>>0
  for(const o of places)state=Math.imul(state^Math.round(o.x*71+o.z*317+o.size),16777619)
  const pickOne=a=>a[(state=Math.imul(state,1664525)+1013904223>>>0)%a.length]
  const objects=places.map(o=>{
    const pool=choices[o.object]||defaults
    let f=invent(o,next)
    if(f==='bridge'&&(!hasAxis(o)||designed.has(f)))f='beacon'
    if((designed.has(f)&&f!=='arch')||f===o.form&&o.form!=='book'&&o.form!=='arch'){
      const fresh=pool.filter(k=>!designed.has(k)&&k!=='bridge'&&k!==o.form)
      if(fresh.length)f=pickOne(fresh)
    }
    const name=unique(f==='bridge'?'金羽笔桥':forms[f],designed)
    designed.add(f)
    return [...program.objects[o.i].slice(0,9),f,name]
  })
  const theme=pickOne(['night','forest','sakura','desert','snow'].filter(k=>k!==program.theme))
  const title=({night:'星河',forest:'翡翠',sakura:'绯樱',desert:'赤沙',snow:'霜月'})[theme]+
    ({valley:'花谷',isles:'群礁',sky:'浮空城',rift:'断崖'})[geography]+' · '+pickOne(objects)[10]
  const when=[]
  for(const row of objects){
    const event=({spire:'flood',shrine:'rain',volcano:'erupt',mill:'rain'})[row[9]]
    if(event)when.push([row[10],event])
  }
  return {title,theme,geography,remixPhase:geography,objects,when,avatar:program.avatar,photoAspect:program.photoAspect,
    ...(program.route?{route:program.route,body:program.body}:{})}
}
function unique(name,set){
  let result=name
  for(let i=2;set.has(result);i++)result=name.slice(0,13)+'·'+i
  set.add(result)
  return result
}

function hull(points){
  const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
  const side=pts=>{
    const out=[]
    for(const p of pts){
      while(out.length>1&&cross(out.at(-2),out.at(-1),p)<.00001)out.pop()
      out.push(p)
    }
    return out.slice(0,-1)
  }
  const sorted=points.sort((a,b)=>a[0]-b[0]||a[1]-b[1])
  return [...side(sorted),...side(sorted.reverse())]
}
function shape(o,scale){
  const page=o.box||['book','ridge','mesa'].includes(o.form)
  const rx=scale*Math.max(2.25,o.w/2+1.33)
  const rz=scale*Math.max(2.18,o.d/2+1.33)
  const n=page?24:o.form==='atoll'?14:12
  const round=Math.min(rx,rz)*.36
  return Array.from({length:n},(_,i)=>{
    const a=(i+.5)*Math.PI*2/n,c=Math.cos(a),s=Math.sin(a)
    const x=page?Math.sign(c)*(rx-round)+round*c:rx*c
    const z=page?Math.sign(s)*(rz-round)+round*s:rz*s
    return [o.x+x*Math.cos(o.yaw)+z*Math.sin(o.yaw),o.z-x*Math.sin(o.yaw)+z*Math.cos(o.yaw)]
  })
}
// Prefer a pair along the measured pen axis, on opposite sides of its midpoint.
function onAxis(o,pen){
  return (o.x-pen.x)*Math.cos(pen.yaw)-(o.z-pen.z)*Math.sin(pen.yaw)
}
// Find a split that preserves silhouettes. A wide screen may be further
// from its neighbours by centre distance while leaving no space for a shore.
function extent(o,x,z){
  if(!o.box)return (o.r||0)*.81
  const c=Math.cos(o.yaw),s=Math.sin(o.yaw)
  return .405*(o.w*Math.abs(c*x-s*z)+o.d*Math.abs(s*x+c*z))
}
function splitBanks(points){
  let best=-Infinity,banks
  for(let i=0;i<36;i++){
    const x=Math.cos(i*Math.PI/36),z=Math.sin(i*Math.PI/36)
    const sorted=points.map(o=>{
      const mid=o.x*x+o.z*z,r=extent(o,x,z)
      return {o,mid,lo:mid-r,hi:mid+r}
    }).sort((a,b)=>a.mid-b.mid)
    for(let j=sorted.length-2;j>0;j--)sorted[j].lo=Math.min(sorted[j].lo,sorted[j+1].lo)
    let edge=-Infinity
    for(let j=1;j<sorted.length;j++){
      edge=Math.max(edge,sorted[j-1].hi)
      const gap=sorted[j].lo-edge
      const score=gap+.65*Math.min(j,sorted.length-j)/sorted.length
      if(score>best){
        best=score
        banks=[sorted.slice(0,j),sorted.slice(j)].map(g=>g.map(p=>p.o))
      }
    }
  }
  return banks
}
function cluster(points,pen,count,regions){
  // The model may group adjacent observations. Reject a plan that would
  // tear nearby landmarks apart to join opposite corners of the image.
  if(!pen&&count>1&&Array.isArray(regions)&&regions.length===points.length&&
      regions.every(n=>Number.isInteger(n)&&n>=0&&n<=6)){
    const ids=[...new Set(regions)]
    const groups=ids.map(id=>points.filter((_,i)=>regions[i]===id))
    if(groups.length>=2&&groups.length<=6&&groups.every(g=>g.every(o=>g.every(q=>Math.hypot(o.u-q.u,o.v-q.v)<580))))return groups
  }
  if(pen){
    const sorted=points.slice().sort((a,b)=>onAxis(a,pen)-onAxis(b,pen))
    const mid=clamp(sorted.filter(o=>onAxis(o,pen)<0).length,1,points.length-1)
    return [sorted.slice(0,mid),sorted.slice(mid)]
  }
  if(count===2)return splitBanks(points)
  const anchors=[points.slice().sort((a,b)=>Number(isPlace(b))-Number(isPlace(a))||b.size-a.size)[0]]
  while(anchors.length<count){
    const score=o=>Math.min(...anchors.map(q=>dist(q,o)))+(isPlace(o)?2:0)
    anchors.push(points.filter(o=>!anchors.includes(o)).sort((a,b)=>score(b)-score(a))[0])
  }
  const groups=anchors.map(a=>[a])
  for(const o of points){
    if(anchors.includes(o))continue
    const near=anchors.reduce((a,b)=>dist(o,b)<dist(o,a)?b:a)
    groups[anchors.indexOf(near)].push(o)
  }
  return groups
}
// Find a straight cut through the empty strip between two sets of photo
// positions. Test edge normals as well as point pairs (closest hull features).
function divide(a,b){
  let best={gap:-Infinity}
  const test=(x,z)=>{
    const n=Math.hypot(x,z)
    if(n<.0001)return
    x/=n;z/=n
    const dot=o=>o.x*x+o.z*z
    // A line between two centres can still cut a long keyboard in half.
    // Score the strip left between the oriented silhouettes themselves.
    const hi=Math.max(...a.map(o=>dot(o)+extent(o,x,z))),lo=Math.min(...b.map(o=>dot(o)-extent(o,x,z)))
    if(lo-hi>best.gap)best={x,z,mid:(lo+hi)/2,gap:lo-hi}
  }
  for(let i=0;i<72;i++)test(Math.cos(i*Math.PI/36),Math.sin(i*Math.PI/36))
  for(const o of [...a,...b])if(o.box)for(let i=0;i<4;i++){
    const angle=i*Math.PI/2-o.yaw
    test(Math.cos(angle),Math.sin(angle))
  }
  for(const u of a)for(const v of b)test(v.x-u.x,v.z-u.z)
  for(const set of [a,b])for(const u of set)for(const v of set)test(v.z-u.z,u.x-v.x)
  return best
}
function cut(pts,{x,z,mid},side,bank){
  const kept=[]
  const depth=([u,v])=>side*(u*x+v*z-mid)-bank
  for(let i=0;i<pts.length;i++){
    const a=pts[i],b=pts[(i+1)%pts.length],da=depth(a),db=depth(b)
    if(da>=0)kept.push(a)
    if((da>=0)!==(db>=0)){
      const t=da/(da-db)
      kept.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t])
    }
  }
  return hull(kept)
}
function landforms(groups,geography,pen,rail,names){
  // Sharing a shore costs less than moving the contents of the photograph.
  // Merge the closest non-separable clusters before computing the coastlines.
  const requested=groups.length,minGap=1.25
  while(groups.length>(rail||pen?2:1)){
    let pair,least=minGap
    for(let i=0;i<groups.length;i++)for(let j=0;j<i;j++){
      const {gap}=divide(groups[j],groups[i])
      if(gap<least){least=gap;pair=[j,i]}
    }
    if(!pair)break
    const [j,i]=pair
    groups[j].push(...groups.splice(i,1)[0])
  }
  if(requested>2&&groups.length===1){
    const banks=splitBanks(groups[0])
    if(divide(...banks).gap>=minGap)groups=banks
  }
  let crossing
  if(pen){
    const x=Math.cos(pen.yaw),z=-Math.sin(pen.yaw)
    const dot=o=>x*o.x+z*o.z
    const lo=Math.max(...groups[0].map(dot)),hi=Math.min(...groups[1].map(dot))
    const mid=clamp(dot(pen),lo,hi)
    crossing={x,z,mid,gap:hi-lo}
  }
  // A required vehicle or crossing needs two usable banks. Only points in
  // the cut itself yield to it. Their original image coordinates stay intact.
  if(groups.length===2&&(rail||pen)){
    const line=crossing||divide(...groups)
    if(!Number.isFinite(line.gap)||line.gap<0)Object.assign(line,{x:1,z:0,mid:mean(groups.flat(),'x')})
    for(const [i,group] of groups.entries())for(const o of group){
      const side=i?1:-1
      const delta=Math.max(0,(rail?3.46:1.91)-side*(o.x*line.x+o.z*line.z-line.mid))
      o.x+=side*delta*line.x;o.z+=side*delta*line.z
    }
  }
  const lands=groups.map((members,i)=>{
    const anchor=members.find(isPlace)||members[0]
    const motif=isPlace(anchor)?anchor.form:['atoll','mesa','ridge'][(i+groups.length)%3]
    const spreadX=Math.max(...members.map(p=>p.x))-Math.min(...members.map(p=>p.x))
    const spreadZ=Math.max(...members.map(p=>p.z))-Math.min(...members.map(p=>p.z))
    const density=Math.sqrt(members.length*6/((4+spreadX)*(4+spreadZ)))
    const scale=Math.max(density,rail?1.38:groups.length===1&&members.length<=3?1.42:1)
    const outline=hull(members.flatMap(o=>shape(o,scale)))
    const x=mean(members,'x'),z=mean(members,'z')
    return {type:'land',id:'land'+i,x,z,outline,members,anchor,motif,shape:motif==='book'?'page':'oval',
      yaw:anchor.yaw,color:anchor.color,name:unique(isPlace(anchor)?anchor.worldName||forms[motif]:anchor.worldName.replace(/[台城塔岛门崖]$/,'')+'洲',names)}
  })
  for(let i=0;i<lands.length;i++)for(let j=0;j<i;j++){
    const a=lands[j],b=lands[i],line=crossing||divide(a.members,b.members)
    const bank=clamp((line.gap-(pen?3.38:1.66))/2,.54,pen?1.3:geography==='sky'?1.16:.85)
    a.outline=cut(a.outline,line,-1,bank)
    b.outline=cut(b.outline,line,1,bank)
  }
  for(const l of lands){
    l.rx=Math.max(...l.outline.map(p=>Math.abs(p[0]-l.x)))
    l.rz=Math.max(...l.outline.map(p=>Math.abs(p[1]-l.z)))
  }
  return lands
}
function contains(l,p,margin){
  return l.outline.every(([a,b],i,pts)=>{
    const [x,z]=pts[(i+1)%pts.length]
    return (x-a)*(p.z-b)-(z-b)*(p.x-a)>=margin*Math.hypot(x-a,z-b)
  })
}
function segment(p,{a,b}){
  const dx=b.x-a.x,dz=b.z-a.z
  const t=clamp(((p.x-a.x)*dx+(p.z-a.z)*dz)/(dx*dx+dz*dz),0,1)
  return Math.hypot(p.x-a.x-t*dx,p.z-a.z-t*dz)
}
function roads(lands,pen,route,body){
  let rail=null
  if(route.length){
    const [from,to,kind,speed,paint]=route
    const a=lands[from]||lands[0]
    const b=lands[to]&&lands[to]!==a?lands[to]:lands.filter(o=>o!==a).sort((x,y)=>dist(y,a)-dist(x,a))[0]
    if(!b||dist(a,b)<4)throw Error('车辆需要分开的两处站点')
    const copy=({x,z})=>({x,z})
    rail={type:'rail',id:'rail',name:'云间线',kind:pick(kind,['steam','tram','boat','custom']),
      speed:clamp(speed,1.5,5,3.8),color:color(paint,'#098e91'),body:parts(body),a:copy(a),b:copy(b)}
    if(rail.kind==='custom'&&!rail.body.length)throw Error('custom 载具需要 body 零件数组')
  }
  const pencil=pen?.object==='pen'
  const links=[],reached=new Set([lands[0]])
  // Cheapest spanning connections avoid crossing the ocean in a fixed loop.
  while(reached.size<lands.length){
    let edge
    for(const a of reached)for(const b of lands)if(!reached.has(b)&&(!edge||dist(a,b)<edge.d))edge={a,b,d:dist(a,b)}
    const {a,b,d}=edge
    const dx=(b.x-a.x)/d,dz=(b.z-a.z)/d
    // Choose the bridge mouth around the photographed landmarks. The
    // original centre-to-centre line is often directly over the largest one.
    const width=pen?1.47:1.24
    let best
    const desired=pen?(pen.z-a.z)*dx-(pen.x-a.x)*dz:0
    for(let j=0;j<=40;j++){
      const off=j===0&&pen?desired:(j%2?1:-1)*Math.floor((j+1)/2)*.24
      const at=t=>({x:a.x+dx*t-dz*off,z:a.z+dz*t+dx*off})
      if(!contains(a,at(0),.42)||!contains(b,at(d),.42))continue
      const lip=(land,start,dir)=>{
        let k=0
        while(k+.1<d-.1&&contains(land,at(start+dir*(k+.1)),.69))k+=.1
        return at(start+dir*k)
      }
      const span={a:lip(a,0,1),b:lip(b,d,-1)}
      let loss=Math.abs(off-desired)*(pen?2:.12)
      if(rail&&segment(a,rail)<.01&&segment(b,rail)<.01)loss+=Math.abs(off+1.61)*4
      for(const p of [...a.members,...b.members]){
        const conflict=width/2+.16-(isPlace(p)?segment(p,span)-.5:gapToSegment(p,span))
        if(conflict>0)loss+=conflict*3
        // A bridge directly behind a tower vanishes in the initial view.
        // Sample its projected vertical axis in the ground plane.
        if(!p.box&&!isPlace(p)&&p.h>3.5){
          const reach=p.h/Math.tan(photoTilt)
          const overlap=Math.max(...[.25,.5,.75].map(t=>
            p.r+width/2-segment({x:p.x,z:p.z-t*reach},span)))
          if(overlap>0)loss+=overlap*1.6
        }
      }
      if(!best||loss<best.loss)best={...span,loss}
    }
    if(!best)throw Error('没有可连接的岸边')
    links.push({type:'link',id:'bridge'+links.length,name:pen?.worldName||a.name+' · '+b.name,
      a:best.a,b:best.b,width,pencil,open:!pencil,
      color:pen?.color,sourceName:pen?.sourceName})
    reached.add(b)
  }
  return {links,rail}
}
function arrange(lands,links,rail,pen,extras,frame,names,warnings){
  const props=[],protectedPoints=[],bySource=[]
  if(rail){
    const {a,b}=rail,d=dist(a,b),u=(b.x-a.x)/d,v=(b.z-a.z)/d
    for(const p of [a,b])protectedPoints.push({x:p.x-u*.86-v*1.2,z:p.z-v*.86+u*1.2})
  }
  const free=q=>protectedPoints.every(p=>distanceToProp(p,q)>.76)&&props.every(o=>gapBetween(o,q)>.85)&&
    links.every(l=>gapToSegment(q,l)>l.width/2+.12)&&(!rail||gapToSegment(q,rail)>1.11)
  function put(land,o,extra=false,future=[]){
    let best,score=Infinity
    // Keep the measured aspect and axis at all scales. Reserve space for
    // later small objects, so they aren't pushed off their source by a city.
    const cost=extra ? .85 : 1.4
    const reserved=future.map(f=>({...resized(f,.56),x:f.x,z:f.z}))
    for(const k of [1,.92,.84,.75,.66,.56,.46,.36,.26,.18]){
      const q=resized(o,k)
      for(let j=0;j<39;j++){
        // Keep a small mechanism usable even in a crowded strip of the photo.
        const tiny=extra?0:Math.max(0,.68-k)*Math.min(2.65,o.h*2.4)
        const offset=j*.115,loss=offset+Math.max(0,offset-.46)*1.95+(1-k)*cost+tiny
        if(loss>=score)break
        const count=j?j*5:1
        for(let i=0;i<count;i++){
          const a=i*2*Math.PI/count
          q.x=o.x+Math.cos(a)*offset;q.z=o.z+Math.sin(a)*offset
          if(!fitsShore(land,q,.67)||!free(q))continue
          let penalty=0
          for(const f of reserved){
            const missing=.79-gapBetween(f,q)
            if(missing>0)penalty+=Math.min(1.45,missing)*.88
          }
          if(loss+penalty<score){best={...q};score=loss+penalty}
          if(!penalty)break
        }
      }
    }
    if(!best){
      if(extra){warnings.push('留出通道，未放置附加景物 '+o.worldName);return}
      throw Error('景物挤占通道，请减少密集物件或换用 valley')
    }
    const kind=['volcano','sculpt','tree','house','lighthouse','windmill','rock','tower'].includes(o.form)?o.form:'landmark'
    const item={...best,id:'prop'+props.length,type:'prop',kind,form:o.form,parts:o.parts||[],name:unique(o.worldName,names),
      sourceName:o.sourceName,color:o.color,accent:o.accent,land:land.id}
    props.push(item)
    return item
  }
  function record(o,p){
    const x=p.a?(p.a.x+p.b.x)/2:p.outline?o.x:p.x,z=p.a?(p.a.z+p.b.z)/2:p.outline?o.z:p.z
    const yaw=p.a?-Math.atan2(p.b.z-p.a.z,p.b.x-p.a.x):p.yaw??0
    const w=p.a?dist(p.a,p.b):p.w||o.w,d=p.width||p.d||o.d
    bySource[o.i]={...o,id:p.id,name:p.name,type:p.type,kind:p.kind,form:p.form||o.form,x,z,w,d,
      yaw:p.outline?o.yaw:yaw,h:p.outline?0:p.h||0,box:!!p.a||o.box,round:!p.a&&o.round,r:p.r||o.r,
      scale:p.type==='prop'?w/o.w:1}
  }
  if(pen)record(pen,links[0])
  for(const l of lands){
    if(isPlace(l.anchor)&&l.anchor.i!==undefined){
      l.sourceName=l.anchor.sourceName
      record(l.anchor,l)
    }
    const pending=l.members.filter(o=>o.i!==undefined&&!bySource[o.i]).sort((a,b)=>b.size-a.size)
    for(const [index,o] of pending.entries()){
      if(isPlace(o)){
        o.form=({book:'shrine',atoll:'garden',mesa:'grove',ridge:'citadel'})[o.form]
      }
      record(o,put(l,o,false,pending.slice(index+1)))
    }
  }
  for(const row of list(extras).slice(0,7)){
    const [kind,name,u,v,r,paint,model]=list(row),pieces=parts(model)
    if(![u,v].every(Number.isFinite)||!['sculpt','tree','house','tower','lighthouse','windmill','volcano','crystal','rock'].includes(kind)||kind==='sculpt'&&!pieces.length)continue
    const p={x:(u/1000-.5)*frame.w,z:(v/1000-.5)*frame.d}
    const near=lands.reduce((a,b)=>dist(a,p)<dist(b,p)?a:b)
    const d=dist(near,p)
    if(d>4){
      p.x=near.x+(p.x-near.x)*4/d
      p.z=near.z+(p.z-near.z)*4/d
    }
    const radius=clamp(r,.36,1.3,.75)
    put(near,{...p,form:kind,worldName:label(name,'奇观'),color:color(paint,'#ffc663'),parts:pieces,
      box:false,round:true,w:2*radius,d:2*radius,r:radius,yaw:0},true)
  }
  const l=lands[0]
  let spawn=protectedPoints[0],loss=Infinity
  if(!spawn){
    for(let x=-l.rx;x<=l.rx;x+=.26)for(let z=-l.rz;z<=l.rz;z+=.26){
      const p={x:l.x+x,z:l.z+z}
      if(!contains(l,p,.6)||props.some(o=>distanceToProp(p,o)<.76))continue
      const cost=Math.hypot(x,z-.82)+(links.some(link=>segment(p,link)<.66)?1:0)
      if(cost<loss){loss=cost;spawn=p}
    }
  }
  if(!spawn||!lands.some(a=>contains(a,spawn,.21)))throw Error('没有给伙伴预留安全起点')
  return {props,sources:bySource,spawn}
}

export function project(program,seed){
  const frame=photoFrame(program),observations=measure(program,seed,frame)
  const warnings=[],names=new Set(),route=list(program.route)
  let pen
  for(const o of observations){
    if(o.form==='bridge'){
      if(!pen&&observations.length>=3)pen=o
      else o.form='beacon'
    }
    if(o.form==='sculpt'&&!o.parts.length)o.form=invent(o,1)
    o.worldName=o.worldName||forms[o.form]
  }
  const points=observations.filter(o=>o!==pen)
  let geography=geographies.includes(program.geography)?program.geography:slot(seed)
  if(pen&&geography!=='sky')geography='rift'
  if(route.length&&geography==='valley')geography='rift'
  if(points.length===1&&!route.length)geography='valley'
  let count=geography==='valley'?1:geography==='rift'?2:Math.min(points.length,Math.max(2,Math.round(Math.sqrt(points.length)*1.36)))
  if(route.length)count=Math.max(2,count)
  if(count>points.length){
    const p=points[0]
    points.push({x:p.x>0?p.x-9:p.x+9,z:p.z,size:200,bbox:[0,0,250,300],worldName:'远岸',form:'mesa',yaw:0,w:3,d:3,color:'#7dcac8'})
  }
  if(geography==='sky'&&!route.length&&points.length<=5)count=points.length
  // A nearly overlapping inventory has no reliable separation axis.
  if(!pen&&!route.length&&points.every(a=>points.every(b=>dist(a,b)<1.6))){
    count=1;geography='valley'
  }
  const groups=cluster(points,pen,count,program.regions)
  const lands=landforms(groups,geography,pen,!!route.length,names)
  if(lands.length===1&&geography==='rift')geography='valley'
  const {links,rail}=roads(lands,pen,route,program.body)
  const {props,sources,spawn}=arrange(lands,links,rail,pen,program.extras,frame,names,warnings)
  for(const o of sources){
    const entity=[...lands,...links,...props].find(p=>p.id===o.id)
    entity.sourceKind=o.object
  }
  const arches=props.filter(p=>p.form==='arch')
  const portals=arches.length>=2?arches.slice(0,2).map(o=>o.id):[]
  const pencil=links.find(l=>l.pencil)
  const projection={geography,frame,sources,bridgeId:pencil?.id||null,portals,
    startId:lands[0].id,goalId:pencil?lands[1].id:null}
  for(const l of lands){delete l.members;delete l.anchor}
  return {lands,links,rail,props,spawn,projection,warnings}
}
