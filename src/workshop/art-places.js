import {soil} from './art-direction.js'
import * as T from 'three'
import { pi, tau, both, ink, brass, copper, light, tint, random, group, part, box, tube, orb, gem, ring, beam, stripe, bake, halo, shade } from './art-forms.js'

const snow='#f5faff', milk='#ffe8b5', ruby='#ff6455'
const biomes={
  forest:['#88c654','#4f9764','#21716a','#bbd65c'],
  night:['#647eb0','#4a558f','#6848a7','#a39ce7'],
  snow:['#dbf5ff','#92c0d9','#406d87','#ffffff'],
  sakura:['#b2d979','#739568','#d06491','#ffbad7'],
  desert:['#ffcb77','#d58656','#128b89','#f5aa45']
}
const cliffs={
  snow:['#d6f4ff','#a5daed','#7da6d1','#4a619e'],
  sakura:['#d39a90','#c87479','#915275','#703669'],
  desert:['#edac5f','#d36a32','#b64a36','#762e37']
}
function skin(g,x,y,z,r,n,c) {
  const obj=tube(g,x,y,z,r,r*.932,.066,c,n)
  return obj
}

function nearRoute(spec,x,z,margin=.32) {
  for (const {a,b,width} of spec.rail ? [...spec.links,spec.rail] : spec.links) {
    const dx=b.x-a.x,dz=b.z-a.z
    const t=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz)))
    if(Math.hypot(x-a.x-dx*t,z-a.z-dz*t)<(width?width*.5:1)+margin) return true
  }
  return false
}

// Ground decals and low plants stay below the character step height.
function meadow(p,item,spec,rand) {
  const [top,lip,deep,accent]=soil(spec,biomes[spec.theme])
  const {x,z,rx,rz}=item
  const inside=(u,v,m)=>item.outline.every(([a,b],i,pts)=>{
    const [c,d]=pts[(i+1)%pts.length]
    return (c-a)*(v+z-b)-(d-b)*(u+x-a)>=m*Math.hypot(c-a,d-b)
  })
  const flowers=[light,ruby,'#ffd853','#fcadd7','#fffdf5']
  for(let i=0;i<rx*rz*14;i++){
    const u=(2*rand()-1)*rx,v=(2*rand()-1)*rz
    if(!inside(u,v,.11)||nearRoute(spec,x+u,z+v,.06))continue
    const size=.04+rand()*.11
    const patch=tube(p,u,.003+rand()*.003,v,size,size,.005,
      tint(top,rand()<.5?deep:accent,rand()*.18+.06),6)
    patch.scale.set(1.6,1,.73)
    patch.rotation.y=rand()-.5
    if(spec.theme==='snow')continue
    if(i%3===0){
      for(const a of [-1,0,1]){
        const leaf=tube(p,u+a*.037,.037,v+a*.017,0,.026,.07+rand()*.106,lip,4)
        leaf.rotation.z=-a*.52
      }
    }
    if(spec.theme==='sakura'){
      for(const a of both)gem(p,u+a*.045,.026,v+a*.059,.048,a===1?'#ffc6dd':'#ff97bd').scale.set(1.8,.34,.91)
    }else if(rand()<.25)for(const a of both)gem(p,u+a*.035,.051,v+a*.057,.037,flowers[i%5])
  }
  for(const target of spec.props){
    const dx=target.x-x,dz=target.z-z,n=Math.hypot(dx,dz)
    if(!inside(dx,dz,0)||n<1.41) continue
    for(let d=n-target.r-.124;d>.286;d-=.31){
      const u=dx*d/n+(rand()-.5)*.121, v=dz*d/n+(rand()-.5)*.121
      if(!nearRoute(spec,x+u,z+v,.035)){
        const stone=tube(p,u,.011,v,.152,.142,.017,tint(milk,top,rand()*.41),8)
        stone.scale.set(1.466,1,.825)
        stone.rotation.y=Math.atan2(dx,dz)+(rand()-.5)*.37
      }
    }
  }
}

function rimPlant(p,x,z,theme,rand){
  if(theme==='snow'){
    const size=.098+rand()*.177
    gem(p,x,0,z,size,snow).scale.set(1.2,.754,1)
    if(rand()<.32){
      tube(p,x,.24,z,.003,.141,.42,'#37677c',6)
      tube(p,x,.316,z,.003,.127,.36,snow,6)
    }
    return true
  }
  if(theme==='desert'){
    if(rand()<.29){
      const h=.107+rand()*.152
      gem(p,x,h*.51,z,h*.58,'#19887f').scale.set(.72,1.178,.73)
      gem(p,x+.065,h*.746,z,.072,'#58af81')
      gem(p,x,h*1.188,z,.042,'#f14348')
    }else if(rand()<.54)gem(p,x,.019,z,.047+rand()*.084,'#c06436')
    return true
  }
  if(theme==='sakura'&&rand()<.38){
    const radius=.099+.118*rand()
    gem(p,x,.073,z,radius,'#ea78a3')
    for(const k of both)gem(p,x+k*radius*.807,.149,z,.784*radius,k===1?'#ffc6dc':'#fff1df')
    return true
  }
  return false
}

// Exactly the same polygon as the collider, including irregular shorelines.
// Color changes happen below the walkable surface, not in the navigation grid.
export function land(item,spec) {
  const g=group(),flora=group(g), theme=spec.theme
  const rand=random(spec.seed+Math.round(item.x*719+item.z*311))
  const pts=item.outline.map(([x,z])=>[x-item.x,z-item.z])
  if(pts.reduce((area,[x,z],i)=>area+x*pts[(i+1)%pts.length][1]-z*pts[(i+1)%pts.length][0],0)<0) pts.reverse()
  const [top,lip,deep,accent]=soil(spec,biomes[theme])
  const rock=cliffs[theme]||['#ca7d4d','#9e604a','#865361','#693a64']
  const page=item.shape==='page',base=spec.colors[0]
  const positions=[],colors=[]
  function triangle(a,b,c,color){
    positions.push(...a,...b,...c)
    for(const v of [a,b,c]) {
      const tone=new T.Color(color).multiplyScalar(1+v[1]*.167)
      colors.push(tone.r,tone.g,tone.b)
    }
  }
  const edge=(p,scale,y)=>[p[0]*scale,y,p[1]*scale]
  const layers=page ?
    [[0,1],[-.068,1,brass],[-.21,1,base],[-.235,.983,brass],[-.69,.979,milk],[-.714,.984,'#bc803e'],[-.98,.979,milk],[-1.03,.997,brass],[-1.22,1,base],[-2.3,.91,ink]] :
    [[0,1],[-.136,1,lip],[-.191,.974,accent],[-.44,.979,rock[0]],[-.821,.971,rock[1]],[-1.32,.987,rock[2]],[-2.3,.837,rock[3]]]
  for(let i=0; i<pts.length; i++){
    const p=pts[i],q=pts[(i+1)%pts.length]
    triangle([0,0,0],edge(q,1,0),edge(p,1,0),tint(top,base,.055))
    for(let j=1;j<layers.length;j++){
      const [y0,s0]=layers[j-1], [y,s,c]=layers[j]
      const a=edge(p,s0,y0),b=edge(q,s0,y0),d=edge(p,s,y),e=edge(q,s,y)
      const pigment=new T.Color(c).multiplyScalar(page ? 1 : .86+rand()*.19)
      triangle(a,b,e,pigment)
      triangle(a,e,d,page ? pigment : pigment.clone().multiplyScalar(.94))
    }
    // Tiny sedges and rosettes are intentionally below ankle height.
    const count=Math.max(1,Math.ceil(Math.hypot(q[0]-p[0],q[1]-p[1])/.21))
    for(let j=0;j<count;j++) {
      const u=(j+rand())/count,m=.89+rand()*.09
      const x=(p[0]+u*(q[0]-p[0]))*m, z=(p[1]+u*(q[1]-p[1]))*m
      if(nearRoute(spec,item.x+x,item.z+z))continue
      if(rimPlant(flora,x,z,theme,rand))continue
      if(rand()<.14){
        for(let k=0;k<3;k++){
          const size=rand()*.137+.11
          const leaf=gem(flora,x+rand()*.266-.13,.034,z+rand()*.266-.13,size,[lip,deep,accent][k])
          leaf.scale.y=.9
          leaf.rotation.y=rand()*6
          gem(flora,x,.11+size*.53,z,.047,light)
        }
      }else if(rand()<.32) {
        for(let v=0;v<3;v++){
          const flower=gem(flora,x+rand()*.23-.11,.09+rand()*.084,z+rand()*.23-.11,.042+rand()*.036,[light,ruby,'#ffd853','#fcadd7'][Math.floor(rand()*4)])
          flower.scale.y=.75
          const pos=flower.position
          tube(flora,pos.x,pos.y*.5,pos.z,.013,.016,pos.y,deep,4)
        }
      }else if(rand()<.55){
        const c=[lip,accent,deep,lip][Math.floor(rand()*4)],size=.039+rand()*.119
        gem(flora,x,.021,z,size,c).scale.set(1.6,.89,1)
        gem(flora,x+.075,.029,z+.077,size*.76,accent)
      }else{
        tube(flora,x,.052,z,.003,.047,.124,accent,4).rotation.z=rand()-.54
      }
      if(!page && rand()<.23){
        const [x0,,z0]=edge(p,1,-.1),[x1,,z1]=edge(q,1,-.1)
        const n=2+Math.floor(rand()*8)
        for(let k=0;k<n;k++)gem(flora,x0+(x1-x0)*u+.025*Math.sin(k),-.034-k*.081,z0+(z1-z0)*u,.091-k*.005,k%3?lip:deep)
      }
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geo.computeVertexNormals()
  part(g,geo,'#ffffff').material.vertexColors=true
  meadow(flora,item,spec,rand)
  if(page){
    const w=Math.min(.55,item.rx*.217), front=item.rz+.01
    box(flora,0,-.49,front,w,.764,.048,'#b51f4c')
    for(const side of both)box(flora,side*w*.391,-.49,front+.03,.019,.751,.015,brass)
    box(flora,0,-.583,front+.031,w*.365,w*.365,.028,brass).rotation.z=pi/4
  }
  bake(flora)
  return g
}

function tree(g,theme,color){
  const [, ,shade,accent]=biomes[theme]||biomes.night
  const leaf=tint(shade,color,.12)
  if(theme==='desert'){
    const c='#22ab84'
    for(const [x,h] of [[0,2.215],[.506,1.682],[-.527,1.378]]){
      const s=x?.212:.27
      tube(g,x,h*.5+.25,0,s,s,h-.5,c)
      orb(g,x,h,0,s,c)
      if(x)beam(g,[0,.5,0],[x,.67,0],s,c)
    }
    tube(g,0,.35,0,.272,.35,.7,c)
    for(let i=0;i<4;i++)gem(g,.09*i-.16,2.485,.113*Math.sin(i),.128,ruby)
    return
  }
  tube(g,0,.72,0,.111,.28,1.61,'#793243',7)
  if(theme==='sakura'){
    for(let i=0;i<6;i++){
      const a=tau*i/6,x=.545*Math.cos(a),z=.545*Math.sin(a)
      const y=1.477+.16*(i%3)
      beam(g,[0,.643,0],[x,y,z],.079,'#974039')
      const blossom=gem(g,x,y,z,.588,['#ff95b5','#ffd5de','#ffb5cb'][i%3])
      blossom.scale.set(1.22,.869,1.076)
      for(const s of both)gem(g,x+s*.23,y+.321,z,.215,'#ffd5e8')
    }
    orb(g,0,2.07,0,.635,'#ffbdcf')
  }else{
    for(let i=0;i<4;i++){
      const r=1.008-.164*i,h=1.083+i*.478
      const t=group(g,0,h,0)
      t.rotation.y=i*.65
      tube(t,0,0,0,.012,r,1.26,tint(leaf,accent,.038+i*.093),9).geometry.computeVertexNormals()
      if(theme==='snow')tube(t,0,.112,0,0,r*.875,1.116,snow,9)
      if(theme==='night')for(let k=0;k<9;k++){
        const a=k*tau/9
        gem(t,Math.sin(a)*r,-.563,Math.cos(a)*r,.058,k%2?light:'#7bf8ff',true)
      }
    }
  }
}
function coniferBase(g,color) {
  tube(g,0,.093,0,.97,1,.185,'#715674',12)
  tube(g,0,.175,0,1,.949,.079,color,12)
}

function cabin(g,color,theme) {
  const ridge=theme==='snow'?snow:tint(color,ink,.36)
  box(g,0,.718,0,1.44,1.43,1.263,milk,.051)
  box(g,0,1.392,0,1.001,1.001,1.23,milk).rotation.z=pi/4
  box(g,0,.168,0,1.486,.223,1.354,'#b45e35',.033)
  box(g,0,.472,.651,.41,.83,.068,'#8b4944',.04)
  orb(g,.105,.49,.704,.046,brass)
  tube(g,0,1.499,.644,.221,.221,.053,light,16,true).rotation.x=pi/2
  ring(g,0,1.499,.683,.203,.036,copper)
  for(const s of both){
    const roof=group(g,.431*s,1.729,0)
    roof.rotation.z=-s*pi/4
    box(roof,0,0,0,1.326,.151,1.66,ridge,.041)
    for(let j=0;j<8;j++)box(roof,0,.09,j*.21-.74,1.288,.106,.193,theme==='snow'?snow:color,.041)
    box(g,.469*s,.844,.652,.314,.442,.075,ink,.018)
    box(g,.469*s,.844,.699,.229,.345,.008,light,0,true)
    for(const z of both){
      box(g,.731*s,.815,.306*z,.063,.553,.322,copper)
      box(g,.767*s,.815,.306*z,.024,.446,.249,light,0,true)
      box(g,.789*s,.823,.306*z,.01,.045,.281,copper)
    }
  }
  box(g,0,1.194,0,1.497,.084,1.343,copper)
  box(g,.453,1.974,-.28,.251,.908,.247,'#813e45')
  box(g,.453,2.405,-.28,.314,.141,.307,ridge)
}
function tower(g,color,kind) {
  const beacon=kind==='lighthouse',wind=kind==='windmill'
  coniferBase(g,ink)
  tube(g,0,1.052,0,.468,.744,1.873,beacon?'#fff2d5':milk,12)
  for(let i=0;i<3;i++){
    const r=.7-i*.086
    tube(g,0,.519+i*.57,0,r,r+.028,beacon?.258:.094,color,12)
  }
  for(const s of both){
    box(g,s*.424,.88,.532,.125,.289,.115,ink,.031)
    box(g,s*.424,.91,.547,.097,.163,.125,light,.029,true)
  }
  tube(g,0,1.913,0,.706,.689,.179,ink,12)
  skin(g,0,2.03,0,.72,12,brass)
  if(wind){
    tube(g,0,2.348,0,.054,.776,.619,color,12)
    box(g,0,1.775,.519,.142,.146,.549,ink)
  }else if(beacon){
    tube(g,0,2.307,0,.359,.4,.482,light,12,true)
    for(let i=0;i<8;i++){
      const a=i*tau/8
      tube(g,.44*Math.sin(a),2.325,.44*Math.cos(a),.027,.027,.583,ink)
    }
    tube(g,0,2.64,0,.267,.622,.273,color)
    orb(g,0,2.851,0,.145,brass)
  }else{
    for(let i=0;i<9;i++){
      const a=tau*i/9
      tube(g,.537*Math.sin(a),2.364,.537*Math.cos(a),.05,.05,.674,brass,7)
    }
    tube(g,0,2.354,0,.55,.562,.596,color)
    orb(g,0,2.617,0,.654,tint(color,ink,.25)).scale.y=1.145
    skin(g,0,2.667,0,.704,24,brass)
    ring(g,0,3.362,0,.427,.026,brass).rotation.z=.552
    orb(g,0,3.437,0,.183,light,true)
  }
  box(g,0,.48,.716,.345,.617,.104,ink,.044)
  orb(g,.082,.554,.782,.042,brass)
}
function windmill(g,color){
  const a=group(g,0,1.773,.813)
  for(let i=0;i<4;i++){
    const blade=group(a)
    blade.rotation.z=i*pi/2
    box(blade,0,.743,0,.073,1.429,.069,copper)
    box(blade,.163,.937,0,.252,.945,.052,milk)
    for(let j=0;j<4;j++)box(blade,.145,.582+j*.25,.038,.335,.034,.043,color)
    box(blade,.278,.938,.03,.037,.968,.044,color)
  }
  orb(a,0,0,0,.155,brass)
  bake(a)
  return t=>{a.rotation.z=-t*.957}
}

function volcano(g,color){
  // An open caldera with individual faceted lava channels following its slopes.
  tube(g,0,.31,0,.883,1.09,.627,'#4d3859',11)
  tube(g,0,1.096,0,.435,.899,.997,tint(color,ink,.65),11)
  tube(g,0,1.56,0,.422,.472,.211,'#321d40')
  tube(g,0,1.667,0,.404,.403,.064,'#ff9252',14,true)
  ring(g,0,1.688,0,.315,.055,'#ffea61',true).rotation.x=pi/2
  for(let i=0;i<8;i++){
    const a=i*tau/8
    const seam=group(g)
    seam.rotation.y=a
    const flow=[[0,1.695,.373],[.057,1.46,.509],[-.056,1.184,.654],[.038,.832,.796]]
    if(i%2)flow.push([.136,.611,.891],[-.039,.073,1.082])
    stripe(seam,flow,.052,'#ed432c',true)
    stripe(seam,flow.map(([x,y,z])=>[x,y+.032,z+.036]),.021,'#ffc43a',true)
    gem(seam,.25,.339,.881,.205,'#563652')
  }
}
function eruption(g,id) {
  const amount=39,temp=new T.Object3D()
  const mesh=new T.InstancedMesh(new T.IcosahedronGeometry(1),new T.MeshBasicMaterial(),amount)
  mesh.raycast=()=>{}
  mesh.frustumCulled=false
  for(let j=0;j<amount;j++)mesh.setColorAt(j,new T.Color(['#fff4a0','#fa5531','#ff9545'][j%3]))
  g.add(mesh)
  return (t,s)=>{
    const age=t-s.eruptions[id]
    const lift=age>=0 && age<5 ? 1+Math.sin(pi*(age/5)**.64)*2.125 : .36
    for(let j=0;j<amount;j++){
      const a=j*2.4,u=(t*.994+j*.717)%1, r=.149+u*u*lift*.51
      temp.position.set(r*Math.sin(a),1.761+lift*(u+.36*Math.sin(pi*u)),r*Math.cos(a))
      temp.scale.setScalar(Math.min(.144,.087*lift)*(1-u))
      temp.updateMatrix()
      mesh.setMatrixAt(j,temp.matrix)
    }
    mesh.instanceMatrix.needsUpdate=true
  }
}
export function prop(item,spec){
  const g=group(),p=group(g), color=item.color||spec.colors[1]
  const {kind,r}=item
  g.scale.setScalar(r)
  if(kind==='tree') tree(p,spec.theme,color)
  else if(kind==='house') cabin(p,color,spec.theme)
  else if(kind==='volcano') volcano(p,color)
  else if(['tower','lighthouse','windmill'].includes(kind)) tower(p,color,kind)
  else if(kind==='crystal'){
    coniferBase(p,brass)
    for(let i=-1;i<=1;i++){
      const spire=group(p,i*.351,.215,0)
      spire.rotation.z=-i*.415
      const h=i===0?1.759:.985
      tube(spire,0,h*.48,0,.276,.343,h,color,6)
      tube(spire,0,h+.22,0,0,.276,.48,tint(color,snow,.65),6)
      tube(spire,0,h*.878,0,.285,.285,.056,light,6,true)
    }
  }else{
    gem(p,0,.445,.036,.988,color).scale.y=1.17
    for(const s of both)gem(p,s*.58,.205,-.35,.586,tint(color,ink,.26))
  }
  bake(p)
  shade(g,3.25)
  if(kind==='house')for(const s of both)halo(g,.44*s,.888,.757,1.164,brass)
  if(kind==='lighthouse')halo(g,0,2.429,.461,2.35,brass,.81)
  if(kind==='tower')halo(g,0,3.44,0,1.42,'#ffe784',.79)
  if(kind==='crystal')halo(g,0,1.772,.313,1.874,color,.7)
  if(kind==='volcano')halo(g,0,1.881,0,2.073,'#ff6e19',.63)
  if(kind==='windmill'||kind==='volcano'){
    const update=kind==='windmill'?windmill(g,color):eruption(g,item.id)
    g.userData.update=s=>update(s.t,s)
  }
  return g
}
