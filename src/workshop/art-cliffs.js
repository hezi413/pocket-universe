// The edge of the playable meadow is the hull used by Rapier. Only the strata
// below it taper and break into rock. All cliff vertices are local to the land.
import {soil,surfaceDetail} from './art-direction.js'
import * as T from 'three'
import {pi,both,ink,brass,light,tint,random,group,part,box,tube,orb,gem,ring,beam,stripe,bake,halo} from './art-forms.js'
import {link} from './art-transit.js'
import {distanceToProp} from './footprint.js'

const lawns={
  forest:['#9bce61','#62ae5f','#27785b','#ff7760'],
  night:['#799abf','#5879b4','#40418a','#ffb38d'],
  snow:['#bfdaf6','#81adc9','#4593af','#ff5c78'],
  desert:['#ffd678','#ef9f4a','#b95838','#48ced2'],
  sakura:['#c6df7c','#94bd64','#537e60','#ff89b4']
}
const strata={
  ridge:['#80a8ba','#476883','#28395f'],
  atoll:['#f1ce89','#d09068','#915778'],
  mesa:['#d99258','#b16354','#713e59']
}

function silhouette(g,pts,item,grass,rand,sky){
  const [top,moss,edge]=grass
  const stone=strata[item.motif]||strata.mesa
  const book=item.motif==='book',cover=tint(item.color||'#217967','#15506a',.4)
  const yaw=item.yaw||0
  // Elevation, radial scale, face pigment. The cream sandstone has a fine
  // rhythm of leaves, framed in the source cover colour on its exposed spine.
  const bedrock=book?[
    [-.22,1.008,brass],[-.34,1.008,cover],[-.38,.981,brass],
    [-.49,.981,'#ffe8ba'],[-.52,.982,'#cd895d'],[-.67,.978,'#ffde9f'],
    [-.70,.973,'#c67356'],[-.9,.982,'#ffebb4'],[-.94,.978,'#de9167'],
    [-1.04,.981,'#ffe5b8'],[-1.08,1.008,brass],[-1.21,1.008,cover]
  ]:[
    [-.36,.98,stone[0]],[-.65,.94,stone[1]],[-.77,.98,stone[0]],
    [-1.14,.95,stone[1]],[-1.36,.987,stone[2]]
  ]
  const base=sky?[[-1.65,.94,'#62578b'],[-2.06,.68,'#42376e'],[-2.48,0,'#392e65']]:
    [[-2.32,.91,ink]]
  const layers=[[0,1],[-.13,1,moss],[-.19,.992,edge],...bedrock,...base]
  const xyz=[],colors=[]
  function face(a,b,c,pigment,shade=1){
    xyz.push(...a,...b,...c)
    const color=new T.Color(pigment).multiplyScalar(shade)
    for(const p of [a,b,c])color.clone().multiplyScalar(1+p[1]*.19).toArray(colors,colors.length)
  }
  const rows=layers.map(([y,k],i)=>pts.map(([x,z])=>{
    if(k===0)return [0,y,0]
    const s=k+(book||i<3?0:(rand()-.5)*.068)
    return [s*x,y+(!book&&i>2?(rand()-.5)*.082:0),s*z]
  }))
  for(let i=0;i<pts.length;i++){
    const j=(i+1)%pts.length,[x,z]=pts[i],[u,v]=pts[j]
    face([0,0,0],rows[0][j],rows[0][i],top,.96+rand()*.04)
    const spine=book&&((z-v)*Math.cos(yaw)+(x-u)*Math.sin(yaw))>Math.hypot(x-u,z-v)*.79
    for(let k=1;k<layers.length;k++){
      const [a,b,c,d]=[rows[k-1][i],rows[k-1][j],rows[k][j],rows[k][i]]
      let paint=layers[k][2]
      if(spine&&k>=5&&k<=12)paint=k===7||k===11?brass:cover
      const lit=book?1:.82+rand()*.25
      face(a,b,c,paint,lit)
      face(a,c,d,paint,book?lit:lit*.91)
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geo.computeVertexNormals()
  part(g,geo,'#ffffff').material.vertexColors=true
}

// Put the hanging standard on a real front-facing edge, even on a slanted
// novel. A position inferred from rz alone could leave it floating in the air.
function ribbon(g,edges){
  const e=edges.reduce((a,b)=>a.front>b.front?a:b)
  const tag=group(g,e.x+.037*e.v,0,e.z-.037*e.u)
  tag.rotation.y=Math.atan2(e.v,-e.u)
  const w=Math.min(.62,Math.max(.28,e.length*.7))
  const red='#df3152'
  box(tag,0,-.49,0,w,.93,.046,red,.012)
  for(const s of both){
    box(tag,w*.397*s,-.49,.029,w*.042,.901,.012,brass)
    box(tag,w*.206*s,-.907,.006,w*.315,w*.315,.039,red).rotation.z=pi/4
  }
  box(tag,0,-.645,.031,w*.34,w*.34,.015,brass).rotation.z=pi/4
  box(tag,0,-.645,.045,w*.17,w*.17,.012,red).rotation.z=pi/4
  tube(tag,0,.01,-.026,.124,.16,.072,brass,8)
  gem(tag,0,.062,-.026,.081,'#ff6c5d').scale.y=.6
  return e
}

function onPath(world,x,z){
  return world.some(({a,b,width})=>{
    const dx=b.x-a.x,dz=b.z-a.z
    const t=T.MathUtils.clamp(((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz||1),0,1)
    return Math.hypot(x-a.x-t*dx,z-a.z-t*dz)<(width||1.8)/2+.18
  })
}

// Clip the inlay to the coast and subtract raised buildings. Each piece
// stays convex so a single fan can render it, even across a shared island.
function trim(poly,plane,sign=1){
  const kept=[]
  for(let i=0;i<poly.length;i++){
    const p=poly[i],q=poly[(i+1)%poly.length]
    const a=sign*plane(p),b=sign*plane(q)
    if(a>=0)kept.push(p)
    if((a>=0)!==(b>=0)){
      const f=a/(a-b)
      kept.push([p[0]+f*(q[0]-p[0]),p[1]+f*(q[1]-p[1])])
    }
  }
  return kept
}
function exclude(poly,planes){
  if(planes.some(plane=>poly.every(p=>plane(p)<=0)))return [poly]
  const pieces=[]
  for(const plane of planes){
    if(poly.length<3)break
    const out=trim(poly,plane,-1)
    if(out.length>=3)pieces.push(out)
    poly=trim(poly,plane)
  }
  return pieces
}

// The patterns are low enough to walk across without changing the collision
// surface. All coordinates below are fractions of the oriented source box.
function inlay(g,o,p,edges,targets,grass){
  const {w,d,object,form}=o
  const angle=o.yaw??o.sourceYaw??0,c=Math.cos(angle),s=Math.sin(angle)
  const toLand=([u,v])=>[p.x+c*u*w+s*v*d,p.z-s*u*w+c*v*d]
  const planes=edges.map(e=>([x,z])=>(z-e.z)*e.u-(x-e.x)*e.v-.16)
  const masks=targets.filter(t=>distanceToProp(p,t)<Math.hypot(w,d)/2+.15).map(t=>
    Array.from({length:t.box?4:12},(_,i)=>{
      const a=-(t.yaw||0)+i*pi/(t.box?2:6)
      const nx=Math.cos(a),nz=Math.sin(a)
      const r=t.box?(i%2?t.d:t.w)/2:t.r
      return ([x,z])=>r+.09-nx*(x-t.x)-nz*(z-t.z)
    }))
  const xyz=[],colors=[]
  function paint(pts,y,color){
    const clip=planes.reduce((poly,e)=>trim(poly,e),pts.map(toLand))
    if(clip.length<3)return
    const pieces=masks.reduce((polys,mask)=>polys.flatMap(poly=>exclude(poly,mask)),[clip])
    const rgb=new T.Color(color).toArray()
    for(const poly of pieces){
      const [x,z]=poly[0]
      for(let i=2;i<poly.length;i++){
        const [u,v]=poly[i-1],[a,b]=poly[i]
        const area=(u-x)*(b-z)-(v-z)*(a-x)
        if(Math.abs(area)<1e-7)continue
        if(area>0)xyz.push(x,y,z,a,y,b,u,y,v)
        else xyz.push(x,y,z,u,y,v,a,y,b)
        colors.push(...rgb,...rgb,...rgb)
      }
    }
  }
  const rect=(x,z,a,b,k=.04)=>[
    [x-a+k,z-b],[x+a-k,z-b],[x+a,z-b+k],[x+a,z+b-k],
    [x+a-k,z+b],[x-a+k,z+b],[x-a,z+b-k],[x-a,z-b+k]
  ]
  const oval=(x,z,a,b,n=24)=>Array.from({length:n},(_,i)=>[x+a*Math.cos(2*pi*i/n),z+b*Math.sin(2*pi*i/n)])
  const accent=o.accent||light,base=o.color||grass[0]
  const dark=tint(base,ink,.48),gold=tint(accent,'#ffce50',.72)
  const book=object==='book'||form==='book',tissue=object==='tissue'
  const round=o.round??(form==='atoll'&&!book&&!tissue)
  const border=k=>round?oval(0,0,k,k):rect(0,0,k,k,.045)
  const fill=tint(base,grass[0],book ? .38 : .23)
  paint(border(.5),.013,dark)
  paint(border(.477),.016,gold)
  paint(border(.459),.019,fill)
  if(round){
    // Tide pools in concentric mineral terraces.
    const colors=[tint(base,'#fcecbc',.65),'#57b5cf','#187fa7','#46e9db',light]
    colors.forEach((color,i)=>paint(oval(0,0,.39-.064*i,.39-.064*i,14),.022+i*.005,color))
  }else if(object==='keyboard'||object==='calculator'){
    const cols=T.MathUtils.clamp(Math.round(w/.53),4,15)
    const rows=T.MathUtils.clamp(Math.round(d/.53),2,6)
    for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){
      const x=.89*((i+.5)/cols-.5),z=.89*((j+.5)/rows-.5)
      const star=(i+3*j)%5===0
      paint(rect(x,z,.41/cols,.40/rows,.012),.028,star?ink:tint(base,'#9aacde',.44))
      if(star)paint(oval(x,z,.21/cols,.25/rows,4),.033,light)
    }
  }else if(object==='monitor'||object==='laptop'){
    // An illuminated meridian between a chain of stars on a dark plateau.
    paint(rect(0,0,.455,.455),.022,tint(base,'#13224d',.78))
    const points=Array.from({length:11},(_,i)=>[(i-5)*.079,.165*Math.sin(1.3*i)+.054*Math.sin(6*i)])
    for(let i=0;i<points.length;i++){
      const [x,z]=points[i]
      if(i){
        const [u,v]=points[i-1]
        paint([[u,v-.015],[x,z-.015],[x,z+.015],[u,v+.015]],.026,'#68dff9')
      }
      const r=i%3 ? .095 : .155
      paint(oval(x,z,Math.min(.035,r/w),Math.min(.14,r/d),i%3?4:12),.033,i%3?light:gold)
    }
  }else if(book){
    // A broad binding, gilt corners and a woven trail to a compass rose.
    paint(rect(-.352,0,.041,.459,.009),.022,dark)
    paint(rect(-.35,0,.009,.455,0),.025,gold)
    for(const side of both){
      paint(rect(-.35,.31*side,.078,.025,.01),.028,gold)
      paint(oval(.375,.365*side,.055,.055,4),.025,gold)
    }
    paint(rect(.265,-.318,.031,.154,0),.024,'#dc3857')
    for(const side of both)paint([[.265,-.166],[.265+side*.031,-.166],[.265+side*.031,-.118]],.026,'#dc3857')
    const r=.26*Math.min(w,d)
    for(const [k,y,color] of [[1,.025,gold],[.91,.028,dark]]){
      paint(oval(0,0,k*r/w,k*r/d),y,color)
    }
    for(let i=0;i<8;i++){
      const a=i*pi/4
      const ray=(da,len)=>[Math.cos(a+da)*r*len/w,Math.sin(a+da)*r*len/d]
      paint([[0,0],ray(-.32,.31),ray(0,i%2 ? .58 : 1.17),ray(.32,.31)],.031,i%2?gold:light)
    }
  }else{
    // Cloud banks on a folded plateau, or foreshortened mountain ridges.
    const cream=tint(base,'#fffaec',.8)
    const bank=tissue?[dark,tint(base,brass,.48),cream,'#fffef7']:[dark,tint(base,'#556989',.48),tint(base,grass[2],.4),tint(base,grass[0],.5)]
    const steps=tissue?18:8
    for(let j=0;j<bank.length;j++){
      const level=-.208+j*.14
      const height=i=>level+(tissue ? .054*Math.sin(i*1.1+j):.061*Math.cos(i*2.56+j))
      const x=i=>.845*(i/steps-.5)
      for(let i=0;i<steps;i++){
        paint([[x(i),height(i)],[x(i+1),height(i+1)],[x(i+1),.42],[x(i),.42]],.023+j*.005,bank[j])
      }
    }
    paint(oval(.257,-.301,.071,.078,12),.042,light)
  }
  if(!xyz.length)return
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geo.computeVertexNormals()
  const surface=part(g,geo,'#ffffff')
  surface.material.vertexColors=true
  surface.name='inlay'
}

// Set rows of walkable mosaic stones along the measured keyboard or keypad
// axis. Stop individual stones at the shoreline and at neighbouring buildings.
function mosaic(g,source,p,margin,targets,frame){
  const wide=source.object==='keyboard',screen=source.object==='monitor'
  const [l,t,r,b]=source.bbox||[0,0,500,400]
  const span=Math.max((r-l)*(frame?.w||20),(b-t)*(frame?.d||15))/1000
  const pitch=T.MathUtils.clamp(span/(wide?14:screen?16:8),.36,.63)
  const rows=wide?4:screen?1:3,cols=T.MathUtils.clamp(Math.round(span/pitch),5,screen?17:wide?15:9)
  const az=source.sourceYaw,c=Math.cos(az),s=Math.sin(az)
  const tile=tint(source.color,'#91acda',.36),edge=tint(tile,ink,.55)
  const floor=group(g,p.x,0,p.z)
  floor.rotation.y=az
  let count=0,last
  for(let i=0;i<rows;i++)for(let j=0;j<cols;j++){
    const x=(j-(cols-1)/2+(i%2)*.28)*pitch
    const z=screen?-1.48+.065*x*x:(i-(rows-1)/2)*pitch
    const q={x:p.x+x*c+z*s,z:p.z-x*s+z*c}
    if(margin(q)<.72*pitch||targets.some(o=>distanceToProp(q,o)<.4*pitch))continue
    if(screen){
      // The back edge of a wide display becomes an arc of star stones.
      // Their glowing constellation floats above the walking surface.
      const k=Math.abs(j-(cols-1)/2)
      const h=1.64+.22*Math.cos(j*2.58)+k*.085
      const star=[x,h,z]
      tube(floor,x,.022,z,.31,.33,.045,edge,6)
      ring(floor,x,.05,z,.236,.025,brass).rotation.x=pi/2
      beam(floor,[x,.05,z],star,.015,'#93e6fa',5,true)
      gem(floor,x,h,z,j%3 ? .095 : .145,j%3?'#91fcff':light,true).scale.y=1.67
      if(last?.index===j-1)beam(floor,last.point,star,.022,brass,6,true)
      last={index:j,point:star}
      count++
      continue
    }
    const rune=(i+j)%4===0
    box(floor,x,.014,z,.98*pitch,.019,.98*pitch,edge)
    box(floor,x,.03,z,.89*pitch,.023,.89*pitch,rune?ink:tile)
    if(rune){
      box(floor,x,.046,z,.44*pitch,.013,.44*pitch,brass).rotation.y=pi/4
      gem(floor,x,.055,z,.19*pitch,'#92e9ff',true).scale.y=.42
    }
    count++
  }
  return count
}

// Surface marks are deliberately flat. The inlaid compass is anchored to the
// photographed source even when several smaller items share its plateau.
function meadow(g,item,spec,edges,grass,rand){
  const [top,moss,leaf,bloom]=grass
  const local=o=>({x:o.x-item.x,z:o.z-item.z,r:o.r||0})
  const margin=p=>Math.min(...edges.map(e=>(p.z-e.z)*e.u-(p.x-e.x)*e.v))
  const distance=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z)
  const nodes=[],targets=(spec.props||[]).filter(o=>o.land===item.id).map(o=>({...o,...local(o)}))
  const source=spec.projection?.sources?.find(o=>o?.id===item.id)
  const measured=source?.type==='land'&&source.w>0&&source.d>0
  if(measured){
    const p=local(source)
    inlay(g.parent,source,p,edges,targets,grass)
    nodes.push({...p,box:!source.round,w:source.w,d:source.d,yaw:source.yaw,r:Math.min(source.w,source.d)/2})
  }
  for(const o of spec.projection?.sources||[]){
    if(!['keyboard','calculator','monitor'].includes(o.object))continue
    if(o===source?measured:!targets.some(t=>t.id===o.id&&!t.box))continue
    const p=local(o)
    if(mosaic(g,o,p,margin,targets,spec.projection.frame)&&o===source&&o.object!=='monitor')nodes.push({...p,r:1})
  }
  if(!nodes.length&&(source||item.motif==='book')){
    const p=source?local(source):{x:0,z:0}
    const r=Math.min(1.18,margin(p)*.66,...targets.map(o=>distanceToProp(p,o)-.16))
    if(r>.36){
      const rose=group(g,p.x,.012,p.z)
      rose.rotation.y=source?.sourceYaw??item.yaw??0
      rose.scale.setScalar(r)
      const sand=tint(top,brass,.49)
      tube(rose,0,0,0,.875,.875,.006,tint(top,moss,.37),24)
      for(const k of [.83,1])ring(rose,0,.003,0,k,.019,sand).rotation.x=pi/2
      for(let i=0;i<8;i++){
        const arm=group(rose)
        arm.rotation.y=i*pi/4
        const d=i%2 ? .43 : .69
        const ray=gem(arm,0,.011,d*.46,d*.56,i%2?sand:'#ffdf75')
        ray.scale.set(.36,.014,1.1)
        box(arm,0,.012,.91,.106,.009,.106,brass).rotation.y=pi/4
      }
      tube(rose,0,.024,0,.112,.112,.018,light,12)
      nodes.push({...p,r})
    }
  }
  for(const route of spec.links)for(const end of [route.a,route.b]){
    const p=local(end)
    if(margin(p)>0)nodes.push({...p,r:.29})
  }
  if(spec.spawn&&margin(local(spec.spawn))>0)nodes.push(local(spec.spawn))
  nodes.push(...targets)
  // Connect nearby landmarks with a winding, broken cobblestone trail.
  // It is just scenery and always stops at the edge of each structure.
  const joined=nodes.splice(0,1),paths=[]
  while(nodes.length){
    let a,b,d=Infinity
    for(const p of joined)for(const q of nodes){
      const n=distance(p,q)
      if(n<d){a=p;b=q;d=n}
    }
    nodes.splice(nodes.indexOf(b),1)
    joined.push(b)
    if(d<a.r+b.r+.45)continue
    const dx=(b.x-a.x)/d,dz=(b.z-a.z)/d
    const bend=(rand()-.5)*Math.min(d*.19,1.19)
    paths.push({a,b,width:.55})
    for(let k=a.r+.24;k<d-b.r-.11;k+=.292+rand()*.124){
      const off=Math.sin(k/d*pi)*bend+(rand()-.5)*.142
      const x=a.x+k*dx-off*dz,z=a.z+k*dz+off*dx
      if(margin({x,z})<.23||targets.some(o=>distanceToProp({x,z},o)<.13))continue
      const p=tube(g,x,.011,z,.173,.194,.011,tint(top,spec.palette?.[4]||'#ffe1ac',.47+rand()*.35),6)
      p.rotation.y=-Math.atan2(dz,dx)+rand()*.54-.27
      p.scale.set(.67+rand()*.29,1,.82+rand()*.47)
    }
  }
  // A handful of low flower beds break up large fields without adding
  // scenery tall enough to collide with the walker or hide its feet.
  const area=edges.reduce((sum,e)=>sum+(e.x*e.v-e.z*e.u)*e.length*.5,0)
  surfaceDetail(g,spec,rand,margin,targets,distanceToProp,area,edges)
  if(spec.theme==='ash'||spec.theme==='neon')return
  for(let i=0;i<Math.min(92,area*.49);i++){
    const e=edges[Math.floor(rand()*edges.length)]
    const t=(rand()-.5)*e.length,m=.44+rand()*.43
    const p={x:(e.x+t*e.u)*m,z:(e.z+t*e.v)*m}
    if(margin(p)<.4||onPath(paths,p.x,p.z)||joined.some(o=>distanceToProp(p,o)<.51))continue
    const bed=group(g,p.x,.008,p.z)
    bed.rotation.y=rand()*pi
    tube(bed,0,0,0,.244,.244,.004,tint(top,moss,.52),7).scale.x=1.63
    for(const s of both){
      const x=.134*s,z=rand()*.14-.07
      gem(bed,x,.045,z,.124,s<0?moss:leaf).scale.set(1.38,.55,1)
      if(rand()<.61){
        const c=rand()<.5?bloom:light
        for(let j=0;j<4;j++)gem(bed,x+.061*Math.cos(j*pi/2),.121,z+.061*Math.sin(j*pi/2),.059,c).scale.y=.65
        gem(bed,x,.151,z,.043,brass)
      }
    }
  }
}

export function cliff(item,spec){
  const g=group(),flora=group(g),rand=random(spec.seed+Math.round(item.x*831+item.z*379))
  const grass=soil(spec,lawns[spec.theme]||lawns.forest)
  const [top,moss,edge,bloom]=grass
  const pts=item.outline.map(([x,z])=>[x-item.x,z-item.z])
  if(pts.reduce((area,[x,z],i)=>area+x*pts[(i+1)%pts.length][1]-z*pts[(i+1)%pts.length][0],0)<0)pts.reverse()
  const sky=spec.projection?.geography==='sky'
  silhouette(g,pts,item,grass,rand,sky)
  const routes=spec.rail?[...spec.links,spec.rail]:spec.links
  const edges=pts.map(([x,z],i)=>{
    const [a,b]=pts[(i+1)%pts.length],length=Math.hypot(a-x,b-z)||1
    const u=(a-x)/length,v=(b-z)/length
    return {x:(x+a)/2,z:(z+b)/2,u,v,length,front: -u*Math.min(length,.85)+.04*(z+b)}
  })
  const tag=item.motif==='book'&&ribbon(flora,edges)
  meadow(flora,item,spec,edges,grass,rand)
  for(const e of edges){
    const n=Math.ceil(e.length/.205)
    for(let j=0;j<n;j++){
      const offset=((j+rand())/n-.5)*e.length
      const x=e.x+offset*e.u,z=e.z+offset*e.v
      // Scatter soft grass patches across this triangle of the plateau.
      for(let k=0;k<2;k++){
        const m=Math.sqrt(rand())*.88,r=.06+rand()*.13
        const leaf=tube(flora,x*m,.002+rand()*.003,z*m,r,r,.004,tint(top,moss,.14+rand()*.22),6)
        leaf.scale.set(1.32,1,.56)
        leaf.rotation.y=rand()*.77
      }
      if(e===tag&&Math.abs(offset)<.48||onPath(routes,item.x+x,item.z+z))continue
      const size=.077+rand()*.154,px=x-e.v*.07,pz=z+e.u*.07
      const c=rand()<.38?edge:moss
      const lush=Math.cos(5*x+3*z)+Math.sin(3*z-2*x)>-.5
      if(lush){
        const shrub=gem(flora,px,.028,pz,size,c)
        shrub.rotation.y=pi*rand()
        shrub.scale.y=.57+rand()*.42
      }else{
        for(const s of both)tube(flora,px+s*.03,.055,pz,0,.044,.118,moss,4).rotation.z=-s*.51
      }
      if(lush&&rand()<.31){
        for(const s of both){
          gem(flora,px+s*.085,size*.78,pz+rand()*.08,.071,s<0?light:bloom).scale.y=.74
        }
      }
      if(lush&&rand()<.26){
        const steps=2+Math.floor(rand()*8)
        for(let k=0;k<steps;k++){
          const wiggle=.024*Math.sin(k*1.6)
          gem(flora,x+e.v*.018+e.u*wiggle,-.05-k*.088,z-e.u*.018+e.v*wiggle,.112-k*.007,k%3?moss:edge)
        }
      }
      if(sky){
        if(rand()<.16){
          const r=.17+rand()*.28,h=.72+rand()*.97
          tube(flora,x*.976,-1.19-h*.5,z*.976,r,.005,h,rand()<.5?'#655894':'#51447d',5)
          if(rand()<.46)gem(flora,x*.976,-1.35-h,z*.976,.064,'#92e9ff',true)
        }
        continue
      }
      if(tag||rand()>.19)continue
      // Basalt spurs and low coral shelves sit below the walkable silhouette.
      const r=.13+rand()*.24
      const ridge=item.motif==='ridge',atoll=item.motif==='atoll'
      const rock=strata[item.motif]||strata.mesa
      const h=ridge ? .96+rand()*.52 : .37+rand()*.56
      const column=tube(flora,x+e.v*.092,-1.63+h*.5,z-e.u*.092,r*.66,r*1.12,h,rock[j%3],6)
      column.rotation.y=rand()*pi
      if(atoll||ridge)for(const s of both){
        const crystal=tube(flora,x+e.v*.18+s*.05,h-1.56,z-e.u*.18,.005,r*.37,.15+rand()*.34,atoll?bloom:'#9eebff',5)
        crystal.rotation.z=s*.38
      }
    }
  }
  bake(flora)
  return g
}

function span(item){
  const {a,b}=item
  const root=group(null,(a.x+b.x)*.5,0,(a.z+b.z)*.5)
  root.rotation.y=-Math.atan2(b.z-a.z,b.x-a.x)+(item.reverse?pi:0)
  return {root,len:Math.hypot(b.x-a.x,b.z-a.z),w:item.width}
}

function starway(item){
  const {root,len,w}=span(item)
  const n=Math.max(2,Math.ceil(len/.48))
  for(let i=0;i<n;i++){
    const at=len*((i+.5)/n-.5)
    box(root,at,-.06,0,len/n*.945,.144,w,i%2?'#53cbbf':'#508aca',.046)
    if(i%3===1)box(root,at,.018,0,.15,.012,.15,light,0,true).rotation.y=pi/4
  }
  for(const side of both){
    const z=side*w*.49
    box(root,0,-.092,z,len,.18,.1,'#5355a5')
    box(root,0,.014,z,len,.042,.045,'#85ffee',0,true)
    for(let i=0;i<=n;i+=2){
      const x=(len-.13)*(i/n-.5)
      gem(root,x,.043,z,.087,brass)
      tube(root,x,.155,z,0,.075,.217,'#cbffff',5,true)
    }
  }
  return bake(root)
}

export function crossing(item,spec){
  if(!item.pencil)return spec?.projection?.geography==='sky'?starway(item):link(item)
  const {root,len,w}=span(item)
  const n=Math.max(1,Math.round(len/.294)),pitch=len/n
  const boards=['#ffc46e','#ed9b48','#f5b65f','#ffcf83']
  for(let i=0;i<n;i++){
    const x=pitch*(i+.5)-len/2
    box(root,x,-.052,0,pitch*.966,.128,w,boards[i%4],.014)
    for(const s of both)tube(root,x,.017,w*.37*s,.024,.024,.012,ink,6)
  }
  // Two lacquered hexagonal girders, graphite nibs aimed at the far bank.
  // Work in length fractions for short links so the ferrules never cross.
  const radius=Math.min(.233,w*.172,len*.103),half=len/2
  const rear=-half+radius*1.72,front=half-radius*3.53
  const lacquer=tint(item.color||'#ffb005','#ffac00',.28)
  for(const side of both){
    const z=side*(w*.5+radius*.22)
    function bar(start,end,bottom,top,color,segments=6){
      const part=tube(root,(start+end)*.5,.082,z,radius*top,radius*bottom,end-start,color,segments)
      part.rotation.z=-pi/2
    }
    bar(-half,rear,1,1,'#fb6382',16)
    bar(rear,rear+radius*1.4,1.075,1.075,'#93b2c3',16)
    for(const t of [0,.205,1.04,1.31])bar(rear+t*radius,rear+(t+.1)*radius,1.12,1.12,brass,16)
    bar(rear+radius*1.4,front,1,1,lacquer)
    bar(front,half-radius*1.186,1,.33,'#ffdf9a',12)
    bar(half-radius*1.186,half,.33,.014,ink,10)
    const studs=Math.max(1,Math.round((front-rear-radius*1.4)/1.66))
    let last
    for(let i=0;i<=studs;i++){
      const x=rear+radius*1.4+(front-rear-radius*1.4)*i/studs
      bar(x-.04,x+.04,1.04,1.04,brass)
      const h=i===0||i===studs ? .478 : .405
      tube(root,x,h/2,z,.044,.066,h,'#883f3d',7)
      tube(root,x,h,z,.069,.066,.06,brass,8)
      orb(root,x,h+.064,z,.065,light,true)
      if(last){
        stripe(root,[[last.x,last.h,z],[(last.x+x)*.5,.316,z],[x,h,z]],.02,'#864331')
      }
      last={x,h}
    }
  }
  return bake(root)
}

export function ghostCrossing(item){
  const {root,len,w}=span(item),stands=group(root),beads=group(root)
  const n=Math.max(3,Math.round(len/.35))
  for(let i=1;i<n;i++)gem(beads,len*(i/n-.5),.089,0,.046,light,true)
  for(const side of both){
    const x=side*(len*.5-.13)
    ring(stands,x,.052,0,w*.305,.027,'#ffdf6a',true).rotation.x=pi/2
    ring(stands,x,.049,0,w*.223,.014,light,true).rotation.x=pi/2
    for(const rail of both){
      const z=rail*w*.477
      tube(stands,x,.109,z,.063,.111,.218,ink,8)
      tube(stands,x,.223,z,.098,.078,.06,brass,8)
      gem(stands,x,.36,z,.125,'#ffe79a',true).scale.y=1.37
      halo(root,x,.365,z,.84,brass,.62)
    }
  }
  bake(stands)
  bake(beads)
  const guide=group(root)
  for(const s of both)beam(guide,[-.109,0,s*.144],[.081,0,0],.033,'#fff39b',6,true)
  const glow=halo(root,0,.15,0,.83,'#ffd34a')
  root.userData.update=({t})=>{
    guide.position.set((len-.43)*((t*.48)%1-.5),.16+.051*Math.sin(t*7),0)
    glow.position.copy(guide.position)
    beads.position.y=.031*Math.sin(t*4)
  }
  return root
}
