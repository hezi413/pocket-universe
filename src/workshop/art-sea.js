import {flecks} from './art-direction.js'
import * as T from 'three'
import {tau,group,place,random,part,brass,orb,gem,tube,beam,bake} from './art-forms.js'

// Rounded shoreline of a floating diorama. Size is derived from the actual
// terrain so a compact world does not float in an oversized rectangle of sea.
function basin(spec){
  const pts=spec.lands.flatMap(l=>l.outline)
  const xs=pts.map(p=>p[0]),zs=pts.map(p=>p[1])
  // Keep an off-centre photo off-centre. Reframing around the detected
  // objects used to turn even a lone cup in a corner into a central island.
  const frame=spec.projection?.frame
  const x=frame?.x??(Math.min(...xs)+Math.max(...xs))*.5, z=frame?.z??(Math.min(...zs)+Math.max(...zs))*.5
  let w=Math.max(Math.max(...xs)-x,x-Math.min(...xs),frame?frame.w/2:0)+(frame ? .73 : 1.39)
  let d=Math.max(Math.max(...zs)-z,z-Math.min(...zs),frame?frame.d/2:0)+(frame ? .86 : 1.53)
  let k=1
  for(const [px,pz] of pts) k=Math.max(k,(((px-x)/w)**4+((pz-z)/d)**4)**.25+.095)
  w*=k; d*=k
  const points=[]
  for(let i=0;i<128;i++){
    const angle=i*tau/128, a=Math.cos(angle),b=Math.sin(angle),scale=(a**4+b**4)**(-.25)
    points.push([w*scale*a,d*scale*b])
  }
  return {x,z,w,d,points}
}
function panel(points,side){
  const pos=[],st=[]
  for(let i=0;i<points.length;i++){
    const [x,z]=points[i],[a,b]=points[(i+1)%points.length]
    if(side){
      pos.push(x,1,z, a,1,b, a,0,b, a,0,b, x,0,z, x,1,z)
      st.push(i,1, i+1,1, i+1,0, i+1,0, i,0, i,1)
    }else{
      pos.push(0,0,0,a,0,b,x,0,z)
      st.push(0,0,a,b,x,z)
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(st,2))
  geo.computeVertexNormals()
  return geo
}

function drizzle(p,size,seed) {
  const rng=random(seed),count=510
  const pos=new Float32Array(count*6), geo=new T.BufferGeometry()
  const attr=new T.BufferAttribute(pos,3).setUsage(T.DynamicDrawUsage)
  const starts=Array.from({length:count},()=>[rng()*2-1,rng()*2-1,rng()])
  geo.setAttribute('position',attr)
  const rain=place(p,new T.LineSegments(geo,new T.LineBasicMaterial({color:'#b8eaff',transparent:true,opacity:.68,depthWrite:false})))
  rain.frustumCulled=false
  return s=>{
    rain.visible=s.rain
    if(!s.rain)return
    for(let i=0;i<count;i++){
      const [u,v,r]=starts[i],h=1-((s.t*(1.055+r*.622)+r)%1)
      const x=u*size.w+h*.83,z=v*size.d,y=h*7.5+Math.max(s.water,0)
      pos.set([x,y,z,x+.042,y+.291,z],i*6)
    }
    attr.needsUpdate=true
  }
}
function drift(g,size,{theme,seed}){
  if(theme!=='sakura'&&theme!=='snow')return
  const petals=theme==='sakura',rand=random(seed^7697)
  const count=petals?96:180
  const geo=petals?new T.CircleGeometry(.071,7):new T.IcosahedronGeometry(.031)
  const mat=new T.MeshBasicMaterial({color:petals?'#ffcbe3':'#f6fdff',side:T.DoubleSide})
  const field=place(g,new T.InstancedMesh(geo,mat,count)),pose=new T.Object3D()
  field.frustumCulled=false
  const points=Array.from({length:count},()=>[rand()*2-1,rand()*2-1,rand()])
  return s=>{
    field.visible=!s.rain
    if(s.rain)return
    for(let i=0;i<count;i++){
      const [a,b,j]=points[i],u=(s.t*(.13+.042*j)+j)%1
      const rad=s.t*2.68+i
      pose.position.set(a*size.w+.533*Math.sin(rad)+u,(1-u)*6.4+.023,b*size.d+.37*Math.cos(rad))
      pose.rotation.set(rad*.75,rad*.52,rad)
      const r=(.502+j)*Math.min(1,8*u,7*(1-u))
      pose.scale.set(r,petals?r*.49:r,r)
      pose.updateMatrix()
      field.setMatrixAt(i,pose.matrix)
    }
    field.instanceMatrix.needsUpdate=true
  }
}
function foam(surface,lands,uniforms,size) {
  const positions=[],st=[]
  for(const land of lands){
    const edge=(p,d)=>[land.x+(p[0]-land.x)*d-size.x,.004,land.z+(p[1]-land.z)*d-size.z]
    for(let i=0;i<land.outline.length;i++){
      const a=land.outline[i],b=land.outline[(i+1)%land.outline.length]
      const d0=edge(a,.93),d1=edge(a,1.12),d2=edge(b,1.12),d3=edge(b,.93)
      positions.push(...d0,...d2,...d1,...d0,...d3,...d2)
      st.push(i,0,i+1,1,i,1,i,0,i+1,0,i+1,1)
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(st,2))
  const material=new T.ShaderMaterial({uniforms,vertexShader,depthWrite:false,transparent:true,fragmentShader:`
    varying vec2 p;
    uniform float t;
    uniform vec3 foamColor;
    void main(){
      float line = p.y+.035*sin(p.x*6.28+1.2*t)+.075*cos(3.14*p.x-t);
      float edge = step(abs(line-.58),.047) + .67*step(abs(line-.846),.026);
      gl_FragColor=vec4(foamColor,.32*(1.-p.y)+.52*edge);
    }`})
  return place(surface,new T.Mesh(geo,material))
}
const vertexShader=`
  varying vec2 p;
  void main(){
    p=uv;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }`
const waves=`
  varying vec2 p;
  uniform float veil;
  uniform vec2 size;
  uniform float t;
  uniform float rain;
  uniform vec3 tint;
  uniform vec3 coast;
  void main(){
    vec2 norm=p/size;
    float r=length(norm*norm);
    float wave=sin(p.y*7.+sin(p.x*1.3-t)*.62+t*1.33)+sin(p.x*2.2+p.y*6.6-t*.87);
    vec3 color=mix(tint,coast,smoothstep(.4,1.,r));
    color+=.033*step(.1,wave)+.11*step(1.36,wave)+.245*step(1.86,wave);
    color+=.13*smoothstep(.976,.99,r);
    color+=.19*step(.89,sin(99.*r+sin(p.x*3.)*.53+t))*smoothstep(.87,.98,r);
    color=mix(color,color*vec3(.4,.65,.88),rain*.65);
    vec2 cell=floor(1.6*p);
    float age=fract(t+fract(sin(dot(cell,vec2(12.37,17.11)))*1124.));
    float ring=abs(length(fract(1.6*p)-.5)-age*.412);
    color+=vec3(.3,.4,.4)*step(ring,.024)*rain*(1.-age);
    gl_FragColor=vec4(color,veil);
  }`
const depths=`
  varying vec2 p;
  uniform float veil;
  uniform float t;
  uniform vec3 coast;
  void main(){
    float light=sin(1.374*p.x+p.y+t*.4)+sin(2.746*p.x-p.y*2.)+sin(4.12*p.x-p.y);
    vec3 color=mix(vec3(.05,.096,.24),coast*vec3(.744,.756,.905),pow(p.y,1.5));
    color+=vec3(.017,.032,.045)*light*p.y;
    color+=.087*step(.93,sin(17.*p.y+sin(p.x*.54+t*.65)));
    gl_FragColor=vec4(color,veil);
  }`

// The floating islands share the same tide simulation as the archipelago.
// Clouds and orbiting rock fragments are decorative and stay below the route.
function clouds(g,size,seed){
  const rand=random(seed+311),pieces=[]
  const count=Math.max(7,Math.round((size.w+size.d)/2))
  for(let i=0;i<count;i++){
    const angle=(i+.36*rand())*tau/count
    const x=size.w*Math.cos(angle)*.92,z=size.d*Math.sin(angle)*.92
    const puff=group(g,x,-1.82-rand()*.72,z)
    const y=puff.position.y
    for(let j=-2;j<=2;j++){
      const r=.68-.19*Math.abs(j)+rand()*.2
      const cloud=orb(puff,j*.52,.16*r,rand()*.48,r,j===0?'#fff6e0':'#e0e4ff')
      cloud.scale.set(1.25,.72,.88)
    }
    orb(puff,0,-.15,0,1,'#b5b4f8').scale.set(1.88,.246,.65)
    const k=.56+rand()*.54
    bake(puff)
    pieces.push((t,visibility)=>{
      puff.position.y=y+Math.sin(i+t*.55)*.114
      puff.position.x=x+.522*Math.sin(i+t*.21)
      puff.scale.setScalar(k*visibility)
      puff.visible=visibility>.01
    })
    const stone=group(g,x*.83,-1.68,(size.d+.32)*Math.sin(angle+.38))
    const r=.165+rand()*.275
    tube(stone,0,0,0,r,r*.18,r*1.61,'#695ead',5)
    tube(stone,0,.92*r,0,.82*r,r,r*.26,'#89e4de',5)
    gem(stone,.12,-1.36*r,0,.28*r,'#adeaff',true)
    bake(stone)
    pieces.push((t,visibility)=>{
      stone.position.y=-1.57+.27*Math.sin(i*3+t)
      stone.rotation.y=t*.31+i
      stone.scale.setScalar(visibility)
      stone.visible=visibility>.01
    })
  }
  // A distant flight of paper gulls over the rear rim.
  const birds=Array.from({length:5},(_,i)=>{
    const bird=group(g)
    for(const side of [-1,1]){
      beam(bird,[0,0,0],[side*.17,.094,0],.034,'#fffce1',5,true)
      beam(bird,[side*.17,.094,0],[side*.275,.068,0],.021,'#fffce1',5,true)
    }
    bake(bird)
    bird.position.z=-size.d+.46*(i%2)
    return bird
  })
  return (t,visibility)=>{
    for(const animate of pieces)animate(t,visibility)
    birds.forEach((bird,i)=>{
      bird.position.x=size.w*.59*Math.sin(t*.186)+.623*(i-2)
      bird.position.y=1.12+.223*Math.sin(t*.5+i*.71)-Math.abs(i-2)*.158
      bird.scale.y=.73+.54*Math.sin(t*5+i)
    })
  }
}

export function atmosphere(spec) {
  const size=basin(spec),g=group(null,size.x,0,size.z)
  const sky=spec.projection?.geography==='sky'
  const air=sky&&!spec.palette&&clouds(g,size,spec.seed)
  const tide=sky?group(g):g
  const surface=panel(size.points,false),skirt=panel(size.points,true)
  const tint={snow:[.26,.54,.79],desert:[.036,.471,.423],night:[.117,.157,.48],sakura:[.43,.273,.629]}
  const coast={snow:[.696,.928,.973],desert:[.346,.848,.709],sakura:[.929,.607,.741]}
  const rgb=c=>new T.Color(c).convertLinearToSRGB().toArray()
  if(spec.palette){
    const [,sun,,sea]=spec.palette
    tint[spec.theme]=rgb(sea)
    coast[spec.theme]=rgb(sea).map((v,i)=>v*.47+rgb(sun)[i]*.53)
  }
  const uniforms={
    foamColor:{value:new T.Vector3(...(spec.palette?rgb(spec.palette[4]):[.59,1,1]))},
    t:{value:0},rain:{value:0},size:{value:new T.Vector2(size.w,size.d)},
    tint:{value:new T.Vector3(...(tint[spec.theme]||[.036,.434,.682]))},
    coast:{value:new T.Vector3(...(coast[spec.theme]||[.09,.78,.84]))}
  }
  const fade={value:1}
  const shader=fragmentShader=>new T.ShaderMaterial({uniforms:{...uniforms,veil:fade},vertexShader,fragmentShader,transparent:sky})
  const top=place(tide,new T.Mesh(surface,shader(waves)))
  const foamLines=foam(top,spec.lands,uniforms,size)
  const walls=place(tide,new T.Mesh(skirt,shader(depths)),0,-2.35,0)
  if(!sky)for(const [y,scale,h,c] of [[-2.396,1.004,.047,brass],[-2.541,1,.147,'#513b56'],[-2.624,.99,.085,brass]]){
    part(g,skirt,c,0,y,0).scale.set(scale,h,scale)
  }
  const weather=drizzle(g,size,spec.seed)
  const airborne=flecks(g,size,spec)||drift(g,size,spec)
  g.userData.update=s=>{
    uniforms.t.value=s.t
    uniforms.rain.value=s.rain?1:0
    if(sky){
      const rise=T.MathUtils.smoothstep(s.water,spec.water??-1.35,-.65)
      air?.(s.t,1-rise)
      fade.value=rise*(1-.37*T.MathUtils.smoothstep(s.water,-.18,.05))
      tide.visible=fade.value>0
    }
    top.position.y=s.water
    foamLines.visible=s.water<0&&fade.value>.54
    walls.scale.y=2.35+s.water
    weather(s)
    airborne?.(s)
  }
  g.userData.extents={x:size.x,z:size.z,w:size.w,d:size.d}
  return g
}
