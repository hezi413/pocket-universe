// A photograph describes real silhouettes on one continuous surface. Keep its
// image-space observations alongside the derived, navigable tabletop layout.
import {clamp,pick,color,label,list,parts} from './values.js'
import {distanceToProp} from './footprint.js'

// Nominal width, depth, height, primary pigment, round footprint. The actual
// size depends on the observed box. A tall object's pixel height isn't depth.
const shapes={
  bottle:[1.65,1.65,4.65,'#e84245',1], calculator:[3.7,2.2,.36,'#242635'],
  keyboard:[6.4,2.45,.34,'#f1e9df'], monitor:[7.6,1.65,4.25,'#252738'],
  tissue:[3.25,2,1.32,'#f6d287'], jar:[1.66,1.66,1.27,'#ff87ac',1],
  tube:[3.6,.93,.88,'#ffce34'], figure:[1.05,.86,1.8,'#373642'],
  pen:[3.75,.32,.32,'#216d86'],book:[4.35,3.35,.66,'#488d94'],
  mug:[2.2,2.2,2.15,'#f0995e',1],mouse:[1.55,2.1,.69,'#eeeeed'],
  plant:[2.15,2.15,2.48,'#57ad73',1],speaker:[1.8,1.8,1.75,'#464357',1],
  phone:[1.9,3.6,.23,'#305b73'],laptop:[5.55,3.85,3.05,'#7d8595'],
  headphones:[2.8,2.42,1.07,'#3d4a65'],box:[2.8,2.1,1.36,'#e0a260'],
  lamp:[1.85,1.85,3.8,'#f7a450',1],clock:[2.2,1.45,2.2,'#59aec2'],
  clip:[1.5,.61,.13,'#e58756'],eraser:[1.65,.88,.46,'#f9cab5'],custom:[2.2,1.8,1.8,'#efbd77']
}
export const objectTypes=Object.keys(shapes)
export const spells={spring:'涌泉',orbit:'星轨',garden:'花园',kites:'纸翼',pulse:'声波',city:'微城',lantern:'天灯',fireflies:'萤群'}
const tall=new Set(['bottle','jar','plant','monitor','figure','lamp','mug','speaker','clock'])
const aliases={cup:'mug',pencil:'pen',screen:'monitor',tissues:'tissue',paperclip:'clip',toy:'figure',cream:'tube'}
const magic=Object.keys(spells)
// Some models omit the final parts list. Resolve compound names first, e.g.
// a pencil holder, notebook computer or cat mug is not a loose pencil or toy.
const silhouettes=[
  [/笔筒|笔桶|笔插|(?:pen|pencil) (?:pot|cup|holder)/i,'mug','pencils'],
  [/笔记本电脑|笔电|笔记型电脑|laptop/i,'laptop'],
  [/台灯|臺燈|阅读灯|桌灯|lamp/i,'lamp'],
  [/计算器|计算机按键|calculator/i,'calculator'],
  [/纸巾|抽纸|面巾纸|tissue/i,'tissue'],
  [/水瓶|饮料瓶|矿泉水|塑料瓶|保温瓶|玻璃瓶|bottle/i,'bottle'],
  [/杯子|茶杯|咖啡杯|马克杯|水杯|玻璃杯|保温杯|瓷杯|\b(?:mug|cup)\b/i,'mug'],
  [/键盘|keyboard/i,'keyboard'],[/显示器|屏幕|monitor/i,'monitor'],
  [/耳机|headphones/i,'headphones'],[/鼠标|mouse/i,'mouse'],
  [/手机|phone/i,'phone'],[/时钟|闹钟|座钟|clock/i,'clock'],
  [/音箱|音响|speaker/i,'speaker'],[/花盆|盆栽|绿植|多肉|plant/i,'plant'],
  [/护手霜|牙膏|软管|tube/i,'tube'],[/罐子|圆罐|瓶盖罐|\bjar\b/i,'jar'],
  [/笔记本|记事本|书本|书籍|本子|book/i,'book'],
  [/回形针|曲别针|paper ?clip/i,'clip'],[/橡皮|eraser/i,'eraser'],
  [/铅笔盒|文具盒|收纳盒|纸箱|快递盒|\bbox\b/i,'box'],
  [/钢笔|铅笔|圆珠笔|签字笔|中性笔|记号笔|水彩笔|马克笔|荧光笔|毛笔|\b(?:pen|pencil|marker)\b/i,'pen'],
  [/机器人|机甲|robot|mecha/i,'figure'],
  [/狐狸|小狐|\bfox\b/i,'figure','fox'],
  [/猫咪|小猫|橘猫|招财猫|猫仔|猫玩偶|[黑白花橙]猫|\b(?:kitten|cat)\b/i,'figure','kitten'],
  [/玩偶|公仔|手办|人偶|figurine/i,'figure']
]
function inferObject(name,aspect,hasParts){
  const noun=label(name,'')
  const match=silhouettes.find(([re])=>re.test(noun))
  if(match)return {object:match[1],variant:hasParts?undefined:match[2]}
  if(hasParts)return {object:'custom'}
  // Use a rough silhouette only when no recognizable noun is available.
  if(aspect>5)return {object:'pen'}
  if(aspect>2)return {object:'eraser'}
  if(aspect<.58)return {object:'bottle'}
  return {object:'jar'}
}
export function observe(row,index,seed){
  const [type,name,x0,y0,x1,y1,angle,main,accent,spell,model]=list(row)
  if(![x0,y0,x1,y1].every(Number.isFinite)||x1<=x0||y1<=y0)throw Error('实物需要 0～1000 的有效左上、右下坐标')
  const bbox=[x0,y0,x1,y1].map(n=>clamp(n,0,1000))
  const [l,t,r,b]=bbox
  if(r-l<3||b-t<3)throw Error('实物边框太小，请使用 0～1000 的坐标')
  const pieces=parts(typeof model?.[0]==='string'?row.slice(10):model).slice(0,12)
  const aspect=(r-l)*1.5/(b-t)
  const requested=objectTypes.includes(type)?type:
    typeof type==='string'&&Object.hasOwn(aliases,type)?aliases[type]:'custom'
  // Recognition sets size and footprint, while a supplied mesh still wins
  // visually. For instance, a cup and saucer can use a unique parts list.
  const inferred=requested==='custom'?inferObject(name,aspect,pieces.length>0):null
  const object=inferred?.object??requested
  const geometryKind=requested==='custom'&&pieces.length?'custom':object
  // Specialize broad model categories without changing the selected shape.
  let variant=inferred?.variant
  if(geometryKind==='figure')variant=inferObject(name,aspect,false).variant
  if(geometryKind==='box'&&/纸巾|抽纸|面巾纸|tissue/i.test(label(name,'')))variant='tissue'
  const [width,depth,height,pigment,circular]=shapes[object]
  let yaw=-clamp(angle,-180,180,0)*Math.PI/180
  // A phone, book or pen may be lying sideways. The box resolves a missing
  // quarter turn without changing a front-facing screen's approximate yaw.
  if(!tall.has(object)&&Math.abs(yaw)<.55){
    if((width>depth&&aspect<.78)||(depth>width&&aspect>1.34))yaw-=Math.PI/2
  }
  const a=Math.abs(Math.cos(yaw)),s=Math.abs(Math.sin(yaw))
  const observed=tall.has(object)?(r-l)*.0215/width:
    Math.hypot((r-l)*.0215,(b-t)*.014)/Math.hypot(width*a+depth*s,depth*a+width*s)
  const scale=clamp(.36+.64*observed,.57,object==='monitor'?1.17:1.43)
  const w=width*scale,d=depth*scale,h=Math.min(5.3,height*scale)
  // Slightly favour the base for standing objects and keep screens behind peripherals.
  const u=(l+r)/2,v=t+(b-t)*(object==='monitor' ? .45 : tall.has(object) ? .68 : .5)
  return {type:'prop',id:'prop'+index,kind:'desk',object,geometryKind,name:label(name,'物件'+(index+1)),
    bbox,w,d,h,yaw,r:Math.min(w,d)/2,round:!!circular,parts:pieces,variant,
    x:(u-500)*.022,z:(v-500)*.014,
    color:color(main,pigment),accent:color(accent,'#fff4ce'),
    spell:magic.includes(spell)?spell:magic[((seed>>>0)+index)%magic.length]}
}
// Half extent on an arbitrary axis in the same local frame as the collider.
function extent(o,angle){
  if(o.round)return o.r
  const diff=o.yaw-angle
  return (Math.abs(Math.cos(diff))*o.w+Math.abs(Math.sin(diff))*o.d)*.5
}
function overlaps(a,b,gap){
  if(a.round||b.round)return (a.round?distanceToProp(a,b)-a.r:distanceToProp(b,a)-b.r)<gap
  for(const axis of [a.yaw,a.yaw+Math.PI/2,b.yaw,b.yaw+Math.PI/2]){
    const projected=Math.abs((a.x-b.x)*Math.cos(axis)-(a.z-b.z)*Math.sin(axis))
    if(projected>=extent(a,axis)+extent(b,axis)+gap)return false
  }
  return true
}
function place(item,placed,front){
  // Prefer the measured position. Only search outwards when two boxes overlap.
  let best,loss=Infinity
  for(const k of [1,.84,.66,.5]){
    const q={...item,w:k*item.w,d:k*item.d,h:k*item.h,r:k*item.r}
    const ex=extent(q,0),ez=extent(q,Math.PI/2)
    const cx=clamp(q.x,-10.65+ex,10.65-ex),cz=clamp(q.z,-6.68+ez,front-ez)
    for(let i=0;i<46;i++){
      const step=i*.31
      if((1-k)*4+step>loss+Math.hypot(cx-item.x,cz-item.z)+.01)break
      const n=i?Math.max(12,i*6):1
      for(let j=0;j<n;j++){
        q.x=cx+step*Math.cos(j*2*Math.PI/n)
        q.z=cz+step*Math.sin(j*2*Math.PI/n)
        if(Math.abs(q.x)+ex>10.651||q.z-ez< -6.681||q.z+ez>front+.001)continue
        const score=(1-k)*4+Math.hypot(q.x-item.x,q.z-item.z)
        if(score>=loss||placed.some(p=>overlaps(q,p,.87)))continue
        loss=score;best={...q}
      }
    }
    if(loss<.01)break
  }
  return best
}
export function layoutDesk(program,seed){
  const warnings=[],objects=list(program.objects)
  if(!objects.length||objects.length>16)throw Error('桌面需要 1～16 件可辨认的实物')
  const surface=pick(typeof program.table==='string'?program.table:program.table?.[0],['wood','mat','glass','paper'])
  const defaultPaint={wood:'#b7794a',mat:'#38676a',glass:'#83bfc7',paper:'#f1ddb5'}
  const desk={surface,color:color(program.table?.[1],defaultPaint[surface])}
  const lands=[{id:'land0',type:'land',name:'桌面',x:0,z:0,rx:11.5,rz:7.5,outline:[[-11.5,-7.5],[11.5,-7.5],[11.5,7.5],[-11.5,7.5]]}]
  const [,,kind,speed,paint]=list(program.route)
  const rail=kind?{id:'rail',name:'桌沿线',type:'rail',kind:pick(kind,['steam','tram','custom','boat']),
    speed:clamp(speed,1.5,5,3.8),color:color(paint,'#098e91'),body:parts(program.body),a:{x:-8,z:5.4},b:{x:8,z:5.4}}:null
  if(rail?.kind==='custom'&&!rail.body.length)throw Error('custom 载具需要 body 零件数组')
  const source=objects.map((row,i)=>observe(row,i,seed))
  const estimates=source.filter((o,i)=>objects[i][0]==='custom'&&!o.parts.length)
  if(estimates.length)warnings.push('按轮廓估算造型，可在实物图中校正 · '+estimates.map(o=>o.name).join('、'))
  // Dense or perspective views need room between objects, rather than large
  // corrections that move small items across the desk.
  const density=source.reduce((area,o)=>area+(o.w+.87)*(o.d+.87),0)
  const fit=Math.min(1,Math.sqrt((rail?132:172)/density))
  for(const o of source)for(const dimension of ['w','d','h','r'])o[dimension]*=fit
  const extra=['house','tree','tower','lighthouse','volcano','rock','crystal','windmill','sculpt']
  for(const row of list(program.extras).slice(0,7)){
    const [kind,name,u,v,radius,paint,model]=list(row),pieces=parts(model)
    if(!extra.includes(kind)||kind==='sculpt'&&!pieces.length||![u,v].every(Number.isFinite))continue
    const r=clamp(radius,.4,1.34,.77)
    source.push({kind,id:'prop'+source.length,type:'prop',name:label(name,kind),x:(clamp(u,0,1000)-500)*.022,z:(clamp(v,0,1000)-500)*.014,
      r,w:2*r,d:2*r,h:2*r,yaw:0,round:true,parts:pieces,color:color(paint,'#ee8561')})
  }
  const props=[],seen=new Set()
  const original=source.map(o=>({x:o.x,z:o.z}))
  // Share the displacement of tightly grouped items rather than pushing a
  // small pen or figurine all the way past its much larger neighbours.
  const real=source.slice(0,objects.length)
  for(let pass=0;pass<18;pass++){
    for(let i=0;i<real.length;i++){
      const a=real[i],ax=extent(a,0),az=extent(a,Math.PI/2)
      a.x=clamp(.93*a.x+.07*original[i].x,-10.65+ax,10.65-ax)
      a.z=clamp(.93*a.z+.07*original[i].z,-6.68+az,(rail?4.05:6.68)-az)
      for(let j=0;j<i;j++){
        const b=real[j]
        if(!overlaps(a,b,.89))continue
        let d=Infinity,x,z
        for(const axis of [a.yaw,a.yaw+Math.PI/2,b.yaw,b.yaw+Math.PI/2]){
          const u=Math.cos(axis),v=-Math.sin(axis),delta=(a.x-b.x)*u+(a.z-b.z)*v
          const overlap=extent(a,axis)+extent(b,axis)+.89-Math.abs(delta)
          if(overlap<d){
            d=overlap
            x=u*(Math.sign(delta)||1);z=v*(Math.sign(delta)||1)
          }
        }
        const fraction=Math.sqrt(b.w*b.d)/(Math.sqrt(a.w*a.d)+Math.sqrt(b.w*b.d))
        a.x+=d*fraction*x;a.z+=d*fraction*z
        b.x-=d*(1-fraction)*x;b.z-=d*(1-fraction)*z
      }
    }
  }
  const priority=o=>o.kind==='desk'?o.w*o.d:0
  for(const item of [...source].sort((a,b)=>priority(b)-priority(a))){
    const p=place(item,props,rail?4.05:6.68)
    if(!p)throw Error('物品过密，请缩小或减少小件')
    const observed=original[Number(item.id.slice(4))]
    if(item.kind==='desk'&&Math.hypot(p.x-observed.x,p.z-observed.z)>2.7)warnings.push('避让后调整了'+p.name+'的位置')
    if(seen.has(p.name))p.name+='·'+(props.length+1)
    seen.add(p.name)
    props.push(p)
  }
  props.sort((a,b)=>Number(a.id.slice(4))-Number(b.id.slice(4)))
  let spawn={x:-8.86,z:6.6}
  if(!rail){
    let score=Infinity
    for(let x=-10.8;x<11;x+=.4)for(let z=-6.8;z<7;z+=.4){
      const clearance=Math.min(...props.map(o=>distanceToProp({x,z},o)))
      const cost=Math.hypot(x,z-1.7)-Math.min(clearance,1.8)
      if(clearance>.67&&cost<score){spawn={x,z};score=cost}
    }
  }
  return {desk,lands,links:[],rail,props,spawn,warnings}
}
