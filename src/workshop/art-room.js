import {landmark} from './art-projection.js'
import {dress} from './art-edits.js'
import {brass,light,pi,tau,both,group,box,tube,ring,gem,orb,tint,beam,bake,halo} from './art-forms.js'

const iron='#23233b',lapis='#3e4c68',copper='#bd7348',cream='#f5d9ac'
const hoop=(g,x,y,z,r,c,lit=false,d=.025)=>{
  const o=ring(g,x,y,z,r,d,c,lit)
  o.rotation.x=pi/2
  return o
}
// Each authored machine gets a matching wall bay and a lit connection to
// its own socket. Keep wires flush with the floor and reliefs outside the
// playable rectangle. They are scenery, never obstacles or click targets.
function gallery(g,p,room,props,sculpt){
  const trim=tint(room.paint,iron,.42),width=8.54/props.length
  const updates=[]
  box(p,0,.33,-3.535,9.79,.66,.27,iron)
  box(p,0,.64,-3.495,9.8,.082,.313,brass)
  box(p,0,2.528,-3.73,9.86,.17,.45,iron)
  box(p,0,2.637,-3.73,9.86,.055,.45,brass)
  for(let i=0;i<=props.length;i++){
    const x=(i-props.length/2)*width
    box(p,x,1.62,-3.491,.244,2.21,.325,trim,.035)
    for(const y of [.79,2.42])box(p,x,y,-3.49,.342,.102,.395,copper)
    box(p,x,1.604,-3.314,.066,1.386,.035,cream,0,true)
    gem(p,x,2.8,-3.491,.152,brass).scale.y=1.76
  }
  for(const [i,o] of props.entries()){
    const x=(i-(props.length-1)/2)*width,c=tint(o.color,'#e0fff8',.26)
    const r=Math.min(.77,width*.375)
    box(p,x,1.59,-3.551,width-.35,1.71,.123,iron,.063)
    box(p,x,1.59,-3.48,width-.48,1.537,.032,tint(o.color,iron,.68))
    ring(p,x,1.602,-3.414,r,.04,brass)
    ring(p,x,1.602,-3.414,r*.89,.016,c,true)
    if(room.frieze?.length){
      const model=sculpt(room.frieze,r*.79)
      const holder=group(g,x,1.55,-3.39)
      holder.scale.z=.25
      holder.add(model)
      const root=model.children[0]
      const height=Math.max(...room.frieze.map(part=>part.y+part.size[1]*.5))
      holder.scale.y=Math.min(1,1.24/(height*root.scale.y))
      model.position.y=-.5*(height*root.scale.y+root.position.y)
      updates.push(s=>model.userData.update(s))
    }else gem(p,x,1.6,-3.348,r*.42,c,true).scale.y=1.65
    for(const sign of both){
      for(let j=0;j<(width/2-r-.37)/.156;j++){
        const h=.16+(.5+.5*Math.sin(j*1.85+i))*1.06
        box(p,x+sign*(r+.16+j*.156),1.59,-3.422,.062,h,.043,j%3?c:o.color,0,true)
      }
    }
    const path=[[o.x,o.z],[o.x,(o.z-3.26)*.5],[x,(o.z-3.26)*.5],[x,-3.48]]
    for(let k=1;k<path.length;k++){
      const [a,b]=path[k-1],[u,v]=path[k]
      if(Math.hypot(a-u,b-v)<.002)continue
      beam(p,[a,.018,b],[u,.018,v],.046,iron)
      beam(p,[a,.058,b],[u,.058,v],.014,c,6,true)
      gem(p,u,.045,v,.065,c,true)
    }
    hoop(p,o.x,.051,o.z,.775,c,true,.019)
    hoop(p,o.x,.04,o.z,.866,brass,false,.015)
    for(let j=0;j<24;j++){
      const a=j*tau/24
      box(p,o.x+.917*Math.sin(a),.026,o.z+.917*Math.cos(a),.04,.031,j%3?.051:.159,j%3?copper:c,0,!(j%3)).rotation.y=a
    }
    const mote=gem(g,0,0,0,.063,light,true),lumen=halo(g,x,1.6,-3.19,r*3.2,c)
    updates.push(s=>{
      const active=s.game?.last?.id===o.id,speed=s.game?.won?1.5:active?.9:.35
      const progress=((s.t*speed+i*.23)%1)*3,n=Math.floor(progress),f=progress-n
      const [a,b]=path[n],[u,v]=path[n+1]
      mote.position.set(a+(u-a)*f,.108,b+(v-b)*f)
      lumen.material.opacity=(s.game?.won?.49:active?.25:.095)+.06*Math.sin(s.t*4+i)
    })
  }
  for(const s of both){
    for(let j=0;j<7;j++){
      const x=s*(1.12+.471*j)
      box(p,x,.022,3.024,.17,.017,.17,j%2?brass:trim).rotation.y=pi/4
    }
    for(let j=0;j<3;j++)box(p,s*(.394-j*.125),.024,2.621+j*.249,.52,.02,.064,light,0,true).rotation.y=-s*.62
  }
  bake(p)
  g.userData.update=s=>{for(const fn of updates)fn(s)}
  return g
}
// A walkable floor needs a clear view of the symbols. The skyline remains
// visible behind a row of arches. Their lights echo the state of each pad.
function arcade(g,p,room,props,sculpt){
  const stations=[...props].sort((a,b)=>a.x-b.x),span=9.38/stations.length
  const updates=[],stone=tint(room.paint,iron,.73)
  box(p,0,.23,-3.65,9.94,.48,.48,stone,.072)
  box(p,0,.48,-3.64,9.98,.075,.5,brass)
  for(let i=0;i<=stations.length;i++){
    const x=i*span-4.69
    tube(p,x,1.22,-3.63,.143,.221,1.8,stone,8)
    for(const y of [.6,.76,1.93,2.09])tube(p,x,y,-3.63,.245,.245,.077,brass,8)
    box(p,x,1.33,-3.454,.061,1.03,.048,cream,0,true)
    gem(p,x,2.38,-3.63,.16,brass).scale.y=2
  }
  for(const [i,o] of stations.entries()){
    const x=(i+.5)*span-4.69,r=span*.5,c=tint(o.color,light,.25)
    const at=(k,z,dy)=>[x+r*Math.cos(k*pi/16),2.1+dy+1.09*Math.sin(k*pi/16),z]
    for(let k=0;k<16;k++){
      beam(p,at(k,-3.65,0),at(k+1,-3.65,0),.148,stone,7)
      beam(p,at(k,-3.515,0),at(k+1,-3.515,0),.025,c,5,true)
      if(k%2)gem(p,...at(k,-3.65,.19),.06,brass)
    }
    const r0=Math.min(.72,r*.6)
    ring(p,x,1.69,-3.62,r0,.036,brass)
    ring(p,x,1.69,-3.62,r0*.81,.019,c,true)
    const seal=group(g,x,1.69,-3.51)
    gem(seal,0,0,0,r0*.36,o.color,true).scale.y=1.7
    if(room.frieze?.length){
      const model=sculpt(room.frieze,r0*.65)
      seal.add(model)
      model.scale.y=.44
      model.position.y=-r0*.45
      updates.push(s=>model.userData.update(s))
    }
    const glow=halo(g,x,1.69,-3.38,3.8,c)
    updates.push(s=>{
      const active=s.game.marks.has(o.id)||s.game.last?.id===o.id
      seal.rotation.y=s.t*(active?1.25:.43)
      seal.position.y=1.69+.076*Math.sin(s.t*1.76+i)
      glow.material.opacity=(s.game.won?.79:active?.51:.1)+.07*Math.sin(2.5*s.t+i)
    })
    for(const sign of both)for(let n=0;n<4;n++){
      const d=(n+1)*r*.165
      tube(p,x+sign*d,.58,-3.58,.052,.041,.25+.215*Math.sin(n*1.82+i),n%2?brass:c,6)
    }
  }
  for(let i=0;i<3;i++){
    const rim=hoop(p,0,.016,0,2.92+.06*i,i===1?brass:stone,false,.018)
    rim.scale.x=1.41
  }
  for(let i=0;i<48;i++){
    const a=tau*i/48
    box(p,3.96*Math.sin(a),.028,2.82*Math.cos(a),.062,.032,.062,i%4?copper:cream).rotation.y=pi/4
  }
  bake(p)
  g.userData.update=s=>{for(const update of updates)update(s)}
  return g
}
function floor(spec,sculpt){
  const {room,props}=spec
  const g=group(),p=group(g)
  const trim=tint(room.paint||lapis,iron,.56),glaze=room.custom?props[0].color:spec.palette?.[4]||'#7cf5ff'
  // The playable rectangle matches both the opaque floor and the edge bodies.
  box(p,0,-.388,0,9.94,.69,7.54,iron,.15)
  box(p,0,-.212,0,9.99,.072,7.59,brass,.034)
  box(p,0,-.503,0,9.99,.044,7.59,copper)
  for(let i=0;i<12;i++)for(let j=0;j<9;j++){
    const c=(i+j)%2?'#465777':'#536280'
    box(p,(i-5.5)*.8,-.04,(j-4)*.8,.787,.08,.787,room.custom?tint(c,room.paint,.63):c,.018)
  }
  for(const side of both){
    box(p,4.52*side,.014,0,.043,.015,6.74,brass)
    box(p,0,.014,side*3.34,9.1,.015,.043,brass)
    box(p,side*4.89,.47,0,.19,1.04,7.36,trim)
    box(p,side*4.89,1.02,0,.25,.12,7.4,copper)
    for(let i=0;i<5;i++){
      const z=3.56-i*1.78,h=1.1+Math.max(0,i-2)*.64
      box(p,side*4.87,h/2,z,.33,h,.33,iron)
      box(p,side*4.87,h,z,.39,.087,.39,brass)
      gem(p,side*4.87,h+.174,z,.113,glaze,true).scale.y=1.57
    }
  }
  if(room.custom&&props.some(o=>o.pad))return arcade(g,p,room,props,sculpt)
  box(p,0,1.25,-3.74,9.87,2.5,.28,trim)
  if(room.custom)return gallery(g,p,room,props,sculpt)
  for(let k=-3;k<=3;k++){
    const x=k*1.37
    box(p,x,1.52,-3.565,1.03,1.716,.09,iron,.086)
    box(p,x,1.53,-3.514,.838,1.497,.029,tint(iron,glaze,.165))
    for(let i=-1;i<=1;i++){
      box(p,x+i*.253,1.5,-3.49,.027,1.15,.032,glaze,0,true)
      box(p,x,1.51+i*.51,-3.45,.904,.056,.073,brass)
    }
    for(const sign of both)box(p,x+sign*.578,1.29,-3.518,.092,2.58,.25,lapis)
  }
  box(p,0,2.57,-3.699,10,.21,.47,copper,.033)
  box(p,0,2.692,-3.666,10.08,.065,.53,brass)
  for(let j=0;j<4;j++)hoop(p,0,.018,0,.89+j*.076,j%2?brass:iron)
  for(let i=0;i<24;i++){
    const a=tau*i/24
    box(p,1.345*Math.sin(a),.032,1.345*Math.cos(a),.062,.018,i%3?.116:.22,i%3?cream:brass).rotation.y=a
  }
  // Inlaid conductors run from each prism to the core.
  const rays=[]
  for(const o of props.slice(0,3)){
    for(const side of both){
      const dx=o.x?0:.117*side,dz=o.z?0:.117*side
      beam(p,[o.x+dx,.021,o.z+dz],[dx,.021,dz],.036,copper,6)
    }
    const line=group(g)
    beam(line,[o.x,.048,o.z],[0,.048,0],.057,o.color,7,true)
    beam(line,[o.x,.883,o.z],[0,1.08,0],.021,o.color,7,true)
    rays.push(bake(line))
  }
  for(const sign of both){
    const x=sign*3.08
    for(let i=-3;i<=3;i++){
      const h=1.33+Math.sin(i*1.66)*.55
      tube(p,x+i*.25,h*.5,-3.33,.08,.08,h,copper,9)
      for(const y of [h*.28,h])tube(p,x+i*.25,y,-3.33,.11,.11,.052,brass,9)
    }
    for(let j=0;j<3;j++){
      const z=-3.47+j*.095
      beam(p,[x+sign*.81,.208+j*.125,z],[x,-.12,z],.062,iron,6)
    }
  }
  bake(p)
  g.userData.update=()=>rays.forEach((ray,i)=>{ray.visible=room.state.turns[i]%4===0})
  return g
}

function station(o,{room}){
  const hub=o.station==='hub'
  const g=group(),base=group(g),p=group(g),r=o.r,c=o.color
  tube(base,0,.095,0,r*.9,r,.19,iron,12)
  tube(base,0,.2,0,r*.98,r*.98,.065,copper,12)
  tube(base,0,.363,0,r*.7,r*.86,.326,lapis,12)
  tube(base,0,.554,0,r*.9,r*.9,.063,brass,12)
  for(let i=0;i<12;i++){
    const a=tau*i/12
    gem(base,Math.sin(a)*r*.812,.37,Math.cos(a)*r*.812,.04,c,true).scale.y=1.6
  }
  bake(base)
  const flare=halo(g,0,1,0,1.75,c)
  if(hub){
    for(let i=0;i<3;i++)ring(p,0,0,0,.585+i*.063,.026,i%2?brass:c,!!(i%2)).rotation.x=i*pi/3
    gem(p,0,0,0,.363,c,true).scale.y=1.467
    bake(p)
    const charge=group(g)
    for(let i=0;i<3;i++)hoop(charge,0,i*.21,0,.44+i*.105,i%2?brass:c,true)
    bake(charge)
    g.userData.update=s=>{
      const {solved}=room.state
      p.position.y=(solved?1.86:1.225)+.072*Math.sin(s.t*2)
      p.rotation.set(s.t*.4,s.t*(solved?2.3:.48),.146)
      flare.position.y=p.position.y
      flare.material.opacity=solved?.98:.14+room.lit*.15
      charge.visible=solved
      charge.position.y=.65+.092*Math.sin(s.t*3)
    }
  }else{
    const heading=Math.atan2(-o.x,-o.z)
    for(const sign of both){
      const crystal=tube(p,0,.892+sign*.174,0,.026,.255,.35,c,6,true)
      if(sign<0)crystal.rotation.x=pi
    }
    hoop(p,0,.89,0,.271,brass,false,.038)
    box(p,0,.91,.425,.1,.062,.397,light,0,true)
    tube(p,0,.91,.722,.006,.183,.347,light,4,true).rotation.x=pi/2
    bake(p)
    const aligned=group(g)
    hoop(aligned,0,.091,0,.619,c,true)
    hoop(aligned,0,.094,0,.673,light,true,.012)
    bake(aligned)
    p.rotation.y=heading+room.state.turns[o.index]*pi/2
    g.userData.update=s=>{
      const t=room.state.turns[o.index]
      p.rotation.y+=(heading+t*pi/2-p.rotation.y)*.22
      p.position.y=.045*Math.sin(s.t*3+o.index)
      aligned.visible=t%4===0
      flare.material.opacity=aligned.visible?.83:.32
    }
  }
  return g
}
function floorPad(o,spec,sculpt){
  const g=group(),rim=group(g),cap=group(g),c=tint(o.color,light,.24)
  box(rim,0,.018,0,1.53,.046,1.53,iron,.03)
  box(rim,0,.042,0,1.46,.036,1.46,brass,.02)
  box(rim,0,.062,0,1.39,.021,1.39,o.color,.01,true)
  box(cap,0,.082,0,1.31,.062,1.31,tint(o.color,iron,.6),.03)
  for(const x of both)for(const z of both){
    box(cap,.52*x,.119,.52*z,.083,.024,.083,c,0,true).rotation.y=pi/4
  }
  hoop(cap,0,.124,0,.584,c,true,.021)
  bake(rim)
  const core=sculpt(o.parts,.537)
  // Flatten the generated relief without changing its XZ outline. A pressure
  // plate has a trigger area only and must stay flush with the player's feet.
  const model=core.children[0],height=Math.max(...o.parts.map(row=>row.y+row.size[1]/2))
  core.scale.y=.065/Math.max(.16,model.position.y+height*model.scale.y)
  core.position.y=.12
  cap.add(core)
  const flare=halo(g,0,.21,0,2.92,o.color)
  const wave=hoop(g,0,.17,0,.68,c,true,.029)
  g.userData.update=s=>{
    core.userData.update(s)
    const down=s.game.triggers.has(o.id),last=s.game.last
    const age=last?.id===o.id?s.game.clock-last.t:Infinity
    cap.position.y+=(Number(down)*-.046-cap.position.y)*.3
    wave.visible=age<.82
    if(wave.visible){wave.scale.setScalar(1+age*.65);wave.position.y=.18+age*.38}
    flare.material.opacity=down?.68:.18+.072*Math.sin(2*s.t)
  }
  dress(g,core,o,spec,sculpt)
  return g
}
export function roomModel(o,spec,sculpt){
  if(o.type==='atmosphere'){
    const g=group()
    g.userData.extents={x:0,z:0,w:5.14,d:3.64}
    return g
  }
  if(o.type==='land')return spec.room.plant?conservatory(spec):floor(spec,sculpt)
  if(o.pad)return floorPad(o,spec,sculpt)
  if(o.station==='custom'){
    const g=group(),p=group(g)
    tube(p,0,.096,0,.565,.612,.192,iron,10)
    tube(p,0,.196,0,.594,.594,.036,brass,10)
    tube(p,0,.252,0,.49,.56,.078,o.color,10,true)
    tube(p,0,.315,0,.54,.55,.061,iron,10)
    bake(p)
    const core=sculpt(o.parts,.66)
    core.position.y=.351
    g.add(core)
    const flash=halo(g,0,1.16,0,2.56,o.color)
    const wave=hoop(g,0,.402,0,.647,tint(o.color,light,.59),true,.024)
    g.userData.update=s=>{
      core.userData.update(s)
      const last=s.game?.last
      const age=last?.id===o.id?s.game.clock-last.t:Infinity
      const level=Math.max(0,1-age*.67)
      flash.material.opacity=.098+.79*level+(s.game?.won?.28:0)
      wave.visible=!!(level||s.game?.won)
      wave.position.y=.37+(level?1-level:(s.t*.63)%1)*1.21
    }
    dress(g,core,o,spec,sculpt)
    return g
  }
  if(o.type==='prop')return o.sensor?flowerKey(o,spec):station(o,spec)
}

function conservatory(spec){
  const root=group(),p=group(root),{room}=spec
  const stems='#236058',floor='#124653',oak='#673b42',glow='#baff91'
  box(p,0,-.3,0,9.95,.58,7.56,iron,.14)
  box(p,0,-.231,0,10,.085,7.61,brass,.04)
  box(p,0,-.071,0,9.82,.142,7.42,floor,.063)
  for(let k=-10;k<=10;k++)box(p,k*.457,.008,0,.42,.016,7.22,k%2?'#255060':'#265768')
  for(const sign of both){
    const x=sign*4.124
    box(p,x,.25,0,1.12,.48,7.405,oak,.082)
    box(p,x,.484,0,1.18,.092,7.438,brass,.023)
    box(p,x,.53,0,1.05,.04,7.346,stems)
    for(let k=0;k<11;k++){
      const z=3.26-k*.65
      const tall=.46+.15*Math.sin(k*6.92)
      tube(p,x,.62,z,.29,.19,.29,k%2?copper:cream,8)
      tube(p,x,.775,z,.304,.304,.056,cream,8)
      for(let j=-1;j<=1;j++){
        const leaf=gem(p,x+j*.109,.853+.082*(j===0),z,.178,j?'#429d78':'#70b55c')
        leaf.scale.y=tall*3.1;leaf.rotation.z=-j*.688
      }
    }
    box(p,0,.018,sign*2.76,6.93,.019,.047,brass)
    box(p,sign*3.427,.018,0,.047,.019,5.56,brass)
  }
  // Ribbed greenhouse glass, with a central flower derived from this landmark.
  box(p,0,.369,-3.517,9.6,.758,.282,stems)
  box(p,0,.764,-3.517,9.69,.087,.41,brass)
  for(let i=-4;i<=4;i++){
    const x=i*1.135,y=2.18+.788*Math.cos(i*.436)
    beam(p,[x,.78,-3.55],[x,y,-3.55],.047,brass,8)
    if(i<4)beam(p,[x,y,-3.55],[x+1.135,2.18+.788*Math.cos((i+1)*.436),-3.55],.047,brass)
    gem(p,x,y+.086,-3.55,.073,glow,true)
    for(let k=0;k<6;k++){
      const leaf=gem(p,x+.1*Math.sin(k*2+i),.92+.143*k,-3.467,.071,k%2?'#7bd687':'#4ed8a2')
      leaf.scale.x=1.75;leaf.rotation.z=k*2+i
    }
  }
  bake(p)
  const o={...room.plant,x:0,z:0,extra:null,reactions:null,r:1}
  const plant=landmark(o,spec)
  const holder=group(root,0,.49,-3.07)
  holder.add(plant)
  holder.userData.update=plant.userData.update
  dress(holder,plant,o,spec)
  const buds=group(root)
  for(const sign of both)for(let i=0;i<11;i++){
    const x=sign*4.124,z=3.26-.65*i,y=1.16+.12*Math.sin(6.92*i)
    for(let k=0;k<6;k++){
      const a=tau*k/6
      gem(buds,x+.148*Math.sin(a),y,z+.148*Math.cos(a),.103,i%2?'#ff678b':'#fff699',true)
    }
    orb(buds,x,y+.055,z,.109,brass)
  }
  bake(buds)
  root.userData.update=s=>{
    plant.userData.update(s)
    holder.scale.setScalar(.78+room.lit*.024)
    buds.visible=room.state.solved
  }
  return root
}
function flowerKey(o,{room}){
  const root=group(),p=group(root)
  box(p,0,.025,0,o.w,.048,o.d,iron,.02)
  box(p,0,.052,0,o.w-.04,.052,o.d-.03,copper,.027)
  bake(p)
  const cap=group(root)
  const tile=box(cap,0,.081,0,o.w-.094,.083,o.d-.095,cream,.043)
  const trim=group(cap)
  for(const s of both){
    box(trim,0,.133,s*.678,1.64,.012,.02,brass)
    box(trim,s*.81,.133,0,.021,.014,1.34,brass)
  }
  for(let i=0;i<6;i++){
    const angle=i*tau/6
    const leaf=gem(trim,.233*Math.sin(angle),.136,.233*Math.cos(angle),.142,'#ca6892')
    leaf.scale.set(.746,.144,1.17);leaf.rotation.y=angle
  }
  tube(trim,0,.139,0,.137,.137,.027,brass,12)
  bake(trim)
  const light=halo(cap,0,.17,0,1.68,'#ffec5a')
  root.userData.update=s=>{
    const on=!!(room.state.lights&(1<<o.index))
    tile.material.color.set(on?'#ffef9d':'#36687f')
    tile.material.emissive.set(on?'#c26615':'#0a1234')
    tile.material.emissiveIntensity=on?.68:.37
    trim.scale.setScalar(on?1:.89)
    light.visible=on
    light.material.opacity=.38+.076*Math.sin(s.t*4+o.index)
    const contact=Math.abs(s.actor.x-o.x)<.92&&Math.abs(s.actor.z-o.z)<.774&&!s.actor.airborne
    cap.position.y=contact?-.063:0
  }
  return root
}
