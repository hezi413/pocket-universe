import * as T from 'three'
import {bake,box,group,orb,pi,place,random,tau,tint} from './art-forms.js'

const W=23,D=15
const styles={
  wood:['#c78957','#573349','#f7be6c',.52],
  paper:['#f1ddb5','#695363','#ebac59',.9],
  mat:['#38676a','#23324a','#e99863',.9],
  glass:['#83bfc7','#344872','#95f0ef',.24]
}

// Paint in tabletop units once, including registration lines and knots. A
// mipmapped texture lets the fine grain recede naturally at oblique angles.
function finish(surface,color,seed){
  const width=1024,height=672,bytes=new Uint8Array(width*height*4)
  const rand=random(seed^141),rgb=new T.Color(color).getHex()
  const red=rgb>>16,green=rgb>>8&255,blue=rgb&255
  const cuts=Array.from({length:5},()=>({x:rand()*18-9,z:rand()*1.8-.9,phase:rand()*13}))
  const knots=new Float32Array(width/4+1)
  const byte=v=>Math.max(0,Math.min(255,v))
  for(let j=0;j<height;j++){
    const z=(j+.5)/height*D-D/2,band=Math.floor((z+D/2)/3)
    const cut=cuts[band],row=z-3*(band-2),dz=row-cut.z
    // The grain varies slowly along its length. Sample at quarter resolution
    // along that axis only so the knots keep their fine transverse lines.
    if(surface==='wood')for(let i=0;i<knots.length;i++){
      const x=(i*4+.5)/width*W-W/2,a=cut.phase,dx=x-cut.x,k=dx*dx*.53+dz*dz*9
      const grain=row+.076*Math.sin(x*.52+a+row)+.032*Math.sin(x*.97+a*.43)+.28/(1+k)
      const thread=Math.sin(grain*36+3*Math.sin(grain*9+x*.063)+a)
      knots[i]=.024*Math.sin(11*grain+a)+.018*Math.sin(49*grain)-.071*Math.max(0,thread)**6
        +.017*Math.sin(a)-(.12+.09*Math.cos(k*8))/(1+k*4)
    }
    for(let i=0;i<width;i++){
      const x=(i+.5)/width*W-W/2,edge=Math.min(W/2-Math.abs(x),D/2-Math.abs(z))
      let tone=1-.048*Math.min(1,.3/edge),light=(rand()-.5)*5
      if(surface==='wood'){
        const k=i>>2
        tone+=T.MathUtils.lerp(knots[k],knots[k+1],(i%4)*.25)
        if(row<-1.475)tone-=.136
        else if(row>1.475)light+=8
      }else if(surface==='mat'){
        const u=Math.abs(x*2-Math.round(x*2)),v=Math.abs(z*2-Math.round(z*2))
        if(edge>.36&&Math.min(u,v)<.023)light+=Math.max(u,v)<.09?27:10
        if(Math.abs(edge-.18)<.018&&Math.cos(44*(x+z))>-.26)light+=52
      }else if(surface==='paper'){
        if(edge>.44&&Math.hypot(x*2-Math.round(x*2),z*2-Math.round(z*2))<.065)tone-=.17
        if(Math.abs(x+10)<.022&&edge>.24)tone-=.13
        light*=2
      }else{
        const a=x+z*.7
        light+=27*Math.exp(-((a+5)**2)/8)+11*Math.exp(-((a-7)**2)/4)
        if(Math.abs(a+2.2)<.18)light+=14
      }
      if(surface!=='mat'&&Math.abs(edge-.235)<.018)light+=surface==='paper'?-30:33
      const n=(j*width+i)*4
      bytes[n]=byte(red*tone+light)
      bytes[n+1]=byte(green*tone+light)
      bytes[n+2]=byte(blue*tone+light)
      bytes[n+3]=255
    }
  }
  const texture=new T.DataTexture(bytes,width,height)
  texture.colorSpace=T.SRGBColorSpace
  texture.generateMipmaps=true
  texture.magFilter=T.LinearFilter
  texture.minFilter=T.LinearMipmapLinearFilter
  texture.anisotropy=4
  texture.needsUpdate=true
  return texture
}

export function tableGround(spec){
  const {surface='wood',color}=spec.desk
  const [base,trim,gold,roughness]=styles[surface]
  const root=group(),casework=group(root)
  const top=box(root,0,-.21,0,W,.42,D,'#ffffff',.14)
  const {position,uv}=top.geometry.attributes
  for(let i=0;i<position.count;i++)uv.setXY(i,.5+position.getX(i)/W,.5+position.getZ(i)/D)
  top.material.map=finish(surface,color||base,spec.seed)
  top.material.roughness=roughness
  // Rolled lip, brass reveal, recessed apron, and a stepped lower moulding.
  const walnut=tint(trim,'#bd562d',.25),dark=tint(trim,'#191432',.8)
  for(const [y,h,inset,c] of [
    [-.421,.076,.08,gold],[-.492,.085,.19,dark],[-.829,.649,.25,trim],
    [-1.166,.105,.16,walnut],[-1.226,.052,.2,gold],[-1.305,.13,.23,dark]
  ])box(casework,0,y,0,W-inset*2,h,D-inset*2,c,Math.min(.092,h*.42))
  for(const side of [-1,1]){
    for(const x of [-7.23,0,7.23]){
      // One face has pulls. The reverse has three plain inset panels.
      box(casework,x,-.837,side*7.247,7.1,.56,.072,dark,.034)
      box(casework,x,-.837,side*7.28,7.014,.481,.09,walnut,.043)
      if(side<0)continue
      for(const dx of [-.48,.48]){
        orb(casework,x+dx,-.83,7.342,.127,dark).scale.z=.55
        orb(casework,x+dx,-.83,7.37,.096,gold).scale.z=.6
        box(casework,x+dx,-.83,7.407,.093,.095,.136,gold,.036)
      }
      box(casework,x,-.83,7.456,1.089,.102,.086,gold,.041)
    }
    box(casework,side*11.262,-.837,0,.095,.48,13.82,walnut,.047)
    for(const end of [-1,1]){
      const x=side*10.34,z=end*6.43
      box(casework,x,-1.425,z,1.12,.182,1.12,trim,.08)
      box(casework,x,-1.54,z,.93,.093,.93,gold,.042)
      box(casework,x,-1.64,z,.81,.141,.81,dark,.062)
      box(casework,side*10.966,-.83,end*7.27,.156,.52,.12,gold,.048)
    }
  }
  bake(casework)
  return root
}

function particles(root,{seed,theme}){
  const rand=random(seed^7924)
  const starts=Array.from({length:410},()=>[rand()-.5,rand()-.5,rand()])
  const moving=(n,geometry)=>geometry.setAttribute('position',
    new T.BufferAttribute(new Float32Array(n*3),3).setUsage(T.DynamicDrawUsage))
  const rain=place(root,new T.LineSegments(moving(starts.length*2,new T.BufferGeometry()),
    new T.LineBasicMaterial({color:'#c5efff',transparent:true,opacity:.73,depthWrite:false})))
  const dust=place(root,new T.Points(moving(57,new T.BufferGeometry()),new T.PointsMaterial({
    size:2,sizeAttenuation:false,transparent:true,opacity:.68,depthWrite:false,
    color:theme==='snow'?'#ffffff':theme==='sakura'?'#ffe6ef':'#fff2b8'
  })))
  rain.frustumCulled=dust.frustumCulled=false
  return s=>{
    rain.visible=!!s.rain
    dust.visible=!s.rain
    const attr=(s.rain?rain:dust).geometry.attributes.position
    const fast=s.rain,falling=theme==='snow'||theme==='sakura'
    for(let i=0;i<(fast?starts.length:attr.count);i++){
      const [u,v,a]=starts[i],f=(a+s.t*(fast?1+a*.63:.1+a*.033))%1
      const h=fast||falling?1-f:f
      const x=u*W+(fast?h*.75:.34*Math.sin(i+s.t)),z=v*D,y=Math.max(0,s.water)+h*6+.03
      if(fast){
        attr.setXYZ(i*2,x,y,z)
        attr.setXYZ(i*2+1,x+.04,y+.32,z)
      }else attr.setXYZ(i,x,y,z)
    }
    attr.needsUpdate=true
  }
}

export function tableAtmosphere(spec){
  const root=group(),weather=particles(root,spec)
  const uniforms={clock:{value:0},rain:{value:0},wet:{value:0},depth:{value:0}}
  // The tabletop is dry by default. As the level rises a shallow transparent
  // film collects on the surface, with independent rain impacts and a meniscus.
  const film=place(root,new T.Mesh(new T.BoxGeometry(W,1,D),new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms,
    vertexShader:`
      varying vec2 p;
      varying float topFace;
      void main(){
        p=position.xz;
        topFace=normal.y;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 p;
      varying float topFace;
      uniform float clock,rain,wet,depth;
      void main(){
        vec2 insets=vec2(11.5,7.5)-abs(p);
        float edge=min(insets.x,insets.y);
        if(length(max(.17-insets,0.))>.17)discard;
        vec2 cell=p*1.46;
        float n=fract(sin(dot(floor(cell),vec2(17.67,81.8)))*361.47);
        float t=fract(.95*clock+n)*2.1;
        float r=length(fract(cell)-.5+.16*vec2(cos(n*61.),sin(n*61.)));
        float ripple=(1.-smoothstep(.013,.039,abs(r-t*.31)))*max(0.,1.-t)*rain;
        float wave=sin(p.y*8.+sin(1.2*p.x-clock)*1.5+clock)+sin(p.x*1.83+p.y*9.-clock);
        float glint=smoothstep(1.76,1.97,wave)*depth;
        float rim=(1.-smoothstep(.03,.12,edge))*depth;
        float a=.37*depth+.08*wet+.08*rain;
        vec3 color=mix(vec3(.03,.43,.65),vec3(.17,.85,.92),.4+.19*wave);
        if(topFace<.5){color=vec3(.1,.655,.83);a=depth*.8;}
        else{
          color=mix(color,vec3(.87,1.,1.),min(1.,ripple*1.4+glint+.62*rim));
          a+=ripple*.63+glint*.24+rim*.22;
        }
        gl_FragColor=vec4(color,min(.91,a));
      }`
  })))
  film.visible=false
  root.userData.extents={x:0,z:0,w:W/2,d:D/2}
  root.userData.update=s=>{
    uniforms.clock.value=s.t
    uniforms.rain.value=s.rain?1:0
    uniforms.wet.value=T.MathUtils.clamp((s.water+1.35)/1.35,0,1)
    uniforms.depth.value=T.MathUtils.clamp(s.water/.25,0,1)
    film.visible=!!s.rain||s.water>-1.35
    film.scale.y=Math.max(.006,s.water)
    film.position.y=film.scale.y/2
    weather(s)
  }
  return root
}

const skies={
  forest:['#0a1133','#2a337d','#7069c1','#ffc5af','#564b9b','#182144','#7be9fa'],
  night:['#070b26','#171856','#4b4a9b','#79c8ef','#453779','#151634','#ac8dfd'],
  snow:['#0b1635','#144475','#478db1','#affaeb','#4864a0','#1c2251','#70ffcc'],
  desert:['#1d1133','#492757','#ae586a','#ffcb85','#a35167','#351e49','#ffc482'],
  sakura:['#1d143a','#462768','#a35598','#ffd0c1','#925899','#291d4d','#ff92d1']
}
export function paintTableSky(canvas,w,h,{theme,seed}){
  canvas.width=w
  canvas.height=h
  const ctx=canvas.getContext('2d'),pal=skies[theme]||skies.forest,rng=random(seed^421)
  const unit=Math.min(w,h)
  const sky=ctx.createLinearGradient(0,0,0,h)
  ;[0,.2,.37,.55,.74,1].forEach((v,i)=>sky.addColorStop(v,pal[i]))
  ctx.fillStyle=sky
  ctx.fillRect(0,0,w,h)
  function glow(x,y,rx,ry,color){
    ctx.save()
    ctx.translate(x,y)
    ctx.scale(rx,ry)
    const gradient=ctx.createRadialGradient(0,0,0,0,0,1)
    gradient.addColorStop(0,color)
    gradient.addColorStop(1,color.slice(0,7)+'00')
    ctx.fillStyle=gradient
    ctx.fillRect(-1,-1,2,2)
    ctx.restore()
  }
  glow(w*.15,h*.36,w*.53,h*.27,pal[6]+'5c')
  glow(w*.89,h*.41,w*.56,h*.29,'#ff98dd4e')
  // Wide banks of colour at the horizon leave a quiet centre for the desk.
  for(let j=0;j<5;j++){
    const base=h*(.55+j*.075)
    const g=ctx.createLinearGradient(0,base-.14*h,0,base+.1*h)
    g.addColorStop(0,pal[3]+'b8')
    g.addColorStop(.35,pal[4]+'92')
    g.addColorStop(1,pal[5]+'9a')
    ctx.beginPath()
    ctx.moveTo(0,h)
    for(let i=0;i<=96;i++){
      const u=i/96
      ctx.lineTo(w*u,base+h*(.068*Math.sin(7*u+j*1.71)+.017*Math.cos(16*u+j*3)))
    }
    ctx.lineTo(w,h)
    ctx.fillStyle=g
    ctx.fill()
  }
  glow(w*.5,h*.8,w*.55,h*.15,'#080b3570')
  for(let i=0;i<Math.max(150,w*h/3200);i++){
    const x=w*rng(),y=h*rng(),r=.38+rng()**5*1.38
    ctx.globalAlpha=(.3+rng()*.68)*(y<h*.15?.41:1)
    ctx.fillStyle=i%3?'#f3f6ff':'#fff0be'
    ctx.beginPath()
    if(r>1.54){
      glow(x,y,r*6,r*6,pal[6]+'a5')
      for(let j=0;j<8;j++){
        const a=j*pi/4,d=j%2?r*.61:r*3.2
        ctx.lineTo(x+.7*d*Math.cos(a),y+d*Math.sin(a))
      }
    }else ctx.arc(x,y,r,0,tau)
    ctx.fill()
  }
  ctx.globalAlpha=1
  // Paint the far ring first, so the planet occludes it on only one side.
  ctx.save()
  const r=unit*.036
  ctx.translate(w*.759,h*(w<680?.208:.169))
  ctx.rotate(-.315)
  glow(0,0,r*3.9,r*3.9,pal[6]+'88')
  const rings=a=>{
    for(const [size,line,color] of [[2.16,.138,'#ffe6b87a'],[2.37,.037,'#fff9d0d2'],[1.71,.06,'#ffdaa982']]){
      ctx.beginPath()
      ctx.ellipse(0,0,r*size,r*size*.213,0,a,a+pi)
      ctx.strokeStyle=color
      ctx.lineWidth=r*line
      ctx.stroke()
    }
  }
  rings(pi)
  const planet=ctx.createRadialGradient(-.58*r,-.74*r,0,0,0,r*1.28)
  planet.addColorStop(0,'#fffbdc')
  planet.addColorStop(.39,pal[3])
  planet.addColorStop(.79,pal[4])
  planet.addColorStop(1,pal[1])
  ctx.beginPath()
  ctx.arc(0,0,r,0,tau)
  ctx.fillStyle=planet
  ctx.fill()
  rings(0)
  ctx.restore()
  const shade=ctx.createLinearGradient(0,0,0,h)
  shade.addColorStop(0,pal[0]+'85')
  shade.addColorStop(.19,pal[0]+'00')
  shade.addColorStop(.75,pal[0]+'00')
  shade.addColorStop(1,pal[0]+'9c')
  ctx.fillStyle=shade
  ctx.fillRect(0,0,w,h)
}
