import * as T from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
const pi=Math.PI, tau=pi*2
let seed=617
const rand=()=> (seed=seed*16807%2147483647)/2147483647
export function paintSky(canvas,w,h){
  seed=477
  const ctx=canvas.getContext('2d')
  canvas.width=w; canvas.height=h
  const grad=ctx.createLinearGradient(0,0,0,h)
  ;['#0b1033','#202060','#464295','#9476c8','#f4afac','#7e72bd','#333774','#171a47'].forEach((v,i)=>grad.addColorStop([0,.2,.38,.52,.625,.705,.83,1][i],v))
  ctx.fillStyle=grad;ctx.fillRect(0,0,w,h)
  function haze(x,y,rx,ry,color){
    ctx.save();ctx.translate(x,y);ctx.scale(rx,ry)
    const g=ctx.createRadialGradient(0,0,0,0,0,1)
    g.addColorStop(0,color);g.addColorStop(1,'transparent')
    ctx.fillStyle=g;ctx.fillRect(-1,-1,2,2);ctx.restore()
  }
  ctx.globalCompositeOperation='screen'
  haze(w*.1,h*.37,w*.42,h*.48,'#2957af')
  haze(w*.79,h*.39,w*.41,h*.39,'#733090')
  haze(w*.49,h*.59,w*.45,h*.18,'#ffb055')
  for(let i=0;i<Math.max(230,w*h/1850);i++){
    const x=w*rand(),y=h*rand(),s=.36+rand()**4*1.25
    ctx.globalAlpha=.22+rand()*.74;ctx.fillStyle=['#fff8c5','#d4e4ff','#ffffff'][i%3]
    ctx.beginPath();ctx.arc(x,y,s,0,tau);ctx.fill()
    if(s>1.44){
      haze(x,y,10,10,'#578eff')
      if(i%2){
        ctx.beginPath()
        for(let j=0;j<8;j++){
          const a=j*pi/4,r=j%2?s*.6:s*3.6
          ctx.lineTo(x+Math.cos(a)*r*.72,y+Math.sin(a)*r)
        }
        ctx.fill()
      }
    }
  }
  ctx.globalAlpha=1
  for(const [a,b] of [[.16,.26],[.71,.2],[.94,.36],[.31,.17]]){
    const x=w*a,y=h*b,r=Math.min(w,h)*.14
    const g=ctx.createLinearGradient(x,y,x+r,y-r*.5)
    g.addColorStop(0,'#fff8ecdf');g.addColorStop(1,'#99daff00')
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+r,y-r*.5);ctx.lineWidth=1.5;ctx.strokeStyle=g;ctx.stroke()
    haze(x,y,8,8,'#b3e6ff')
  }
  ctx.globalCompositeOperation='source-over'
  // Distant cloud banks with a warm rim above cooler shadow.
  for(let j=0;j<4;j++){
    const y=h*(.68+.092*j),r=Math.max(w/18,h*.095)
    const g=ctx.createLinearGradient(0,y-r,0,y+r*.75)
    g.addColorStop(0,['#ffdfc2','#d4abeb','#8d83e8','#5356b2'][j])
    g.addColorStop(.43,['#d994c5','#957bda','#5c58b1','#343679'][j])
    g.addColorStop(1,['#8467ad','#6955ae','#3e408b','#242456'][j])
    ctx.beginPath()
    for(let x=-r;x<w+r;x+=r*.33){
      const b= Math.abs(x/w-.5)*2
      const Y=y+(1-b)*h*.10-r*rand()*.32,
        R=(.36+rand()*.56)*r
      ctx.moveTo(x+R,Y);ctx.arc(x,Y,R,0,tau)
      ctx.rect(x-R,Y,R*2,h)
    }
    ctx.fillStyle=g;ctx.fill()
  }
  const cover=ctx.createLinearGradient(0,h*.57,0,h)
  cover.addColorStop(0,'#27276600');cover.addColorStop(1,'#11133ddd')
  ctx.fillStyle=cover;ctx.fillRect(0,h*.57,w,h*.43)
}
const mats=new Map()
function mat(c,bright=false){
  if(c.isMaterial)return c
  const key=c+'-'+bright
  if(!mats.has(key))mats.set(key,bright?new T.MeshBasicMaterial({color:c,side:T.DoubleSide}):new T.MeshStandardMaterial({color:c,roughness:.76,flatShading:true}))
  return mats.get(key)
}
export function put(parent,obj,x=0,y=0,z=0){parent.add(obj);obj.position.set(x,y,z);return obj}
export const group=(p,...v)=>put(p,new T.Group(),...v)
export function shape(p,g,c,x,y,z,b=false){
  const o=put(p,new T.Mesh(g,mat(c,b)),x,y,z)
  o.castShadow=o.receiveShadow=!b
  return o
}
export const box=(p,x,y,z,w,h,d,c,r=0,b=false)=>shape(p,r?new RoundedBoxGeometry(w,h,d,2,r):new T.BoxGeometry(w,h,d),c,x,y,z,b)
export const ball=(p,x,y,z,s,c,b=false)=>shape(p,new T.SphereGeometry(s,20,14),c,x,y,z,b)
export const tube=(p,x,y,z,r1,r2,h,c,n=12,b=false)=>shape(p,new T.CylinderGeometry(r1,r2,h,n),c,x,y,z,b)
const rock=(p,x,y,z,s,c)=>shape(p,new T.DodecahedronGeometry(s,0),c,x,y,z)
const moss=['#498447','#71aa52','#a1c958','#458c53','#338866']
function bush(p,x,z,s){
  for(let i=0;i<5;i++){
    const o=rock(p,x+(rand()-.5)*s*1.5,.05+s*rand()*.34,z+(rand()-.5)*s,s*(.38+rand()*.44),moss[Math.floor(rand()*5)])
    o.rotation.y=rand()*6
  }
}
function pine(p,x,z,h,k){
  const greens=[['#145966','#17796a','#289471','#69b957'],['#255975','#247577','#36a68a','#76d292'],['#22495e','#25665f','#498b4a','#8ebd48']]
  const t=group(p,x,0,z);t.rotation.z=(rand()-.5)*.18
  tube(t,0,h*.18,0,.05*h,.073*h,h*.36,'#794432',7)
  for(let i=0;i<4;i++){
    const y=h*(.36+i*.154),r=h*(.245-i*.037)
    tube(t,0,y,0,0,r,h*.42,greens[k][i],8).rotation.y=i*.48
  }
}
function crystal(p,x,z,h){
  const g=group(p,x,.02,z)
  for(let i=-1;i<=1;i++){
    const a=group(g,i*h*.16,0,0);a.rotation.z=-i*.4
    const s=h*(i?.63:1)
    tube(a,0,s*.4,0,.105*s,.14*s,s*.8,'#62dce9',5)
    tube(a,0,s*.9,0,0,.105*s,s*.24,'#b9fbff',5)
  }
}
export function batch(g){
  // Static scenery shares one geometry with per-vertex pigment.
  const meshes=[],bits=[]
  g.updateWorldMatrix(true,true)
  const inv=g.matrixWorld.clone().invert()
  g.traverse(o=>{
    if(!o.isMesh||!o.material.isMeshStandardMaterial)return
    const a=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone()
    a.applyMatrix4(inv.clone().multiply(o.matrixWorld))
    a.deleteAttribute('uv')
    const colors=new Float32Array(a.attributes.position.count*3)
    for(let i=0;i<colors.length;i+=3)o.material.color.toArray(colors,i)
    a.setAttribute('color',new T.BufferAttribute(colors,3))
    bits.push(a); meshes.push(o)
  })
  for(const o of meshes){o.removeFromParent();o.geometry.dispose()}
  shape(g,mergeGeometries(bits),new T.MeshStandardMaterial({vertexColors:true,flatShading:true,roughness:.87}),0,0,0)
}
export function book(scene,side){
  seed=side<0?12345:9123
  const p=group(scene,4.2*side,0,0)
  p.rotation.y=side*.085
  const cover=side<0?'#127383':'#7953ac',dark=side<0?'#0e4b65':'#4b306f'
  const gilt='#e9b450'
  for(let y of [-.12,-1.01]){
    box(p,0,y,0,5.32,.2,4.26,cover,.08)
    box(p,0,y,0,5.33,.038,4.27,gilt,.018)
    for(let x of [-2.48,2.48])for(let z of [-1.97,1.97])
      box(p,x,y,z,.395,.22,.38,gilt,.055)
  }
  box(p,0,-.565,0,5.05,.72,4.03,'#eed39e',.05)
  for(let i=0;i<24;i++){
    box(p,0,-.9+i*.0288,0,5.056+rand()*.035,.016+rand()*.01,4.033+rand()*.043,['#ecbd84','#ffedc6','#fff0cd','#ebc297','#fff1d0'][i%5])
  }
  box(p,side*2.52,-.565,0,.39,1.08,4.26,dark,.18)
  for(let j of [-1.83,-1.59,1.59,1.83])box(p,side*2.54,-.565,j,.4,1.1,.125,gilt,.18)
  box(p,0,-.014,0,4.94,.054,3.88,gilt,.04)
  box(p,0,.005,0,4.84,.055,3.77,cover,.04)
  box(p,0,.04,0,4.48,.034,3.38,side<0?'#238c86':'#8761b5',.035)
  // Silk bookmark draped over the front edge.
  let sx=side*1.22
  const ribbon=side<0?'#ee584b':'#20bba6'
  box(p,sx,-.52,1.99,.39,.06,.51,ribbon)
  box(p,sx,-1.09,2.23,.39,1.15,.045,ribbon)
  for(let i of [-1,1])box(p,sx+i*.155,-1.09,2.26,.018,1.15,.015,gilt)
  box(p,sx,-1.40,2.27,.16,.16,.018,gilt).rotation.z=pi/4
  for(const [x,z,h,k] of [[1.84,-1,2.65,1],[.94,-1.48,1.84,2],[2.18,.1,1.65,0],[-.08,-1.51,1.32,1],[-1.51,-1.65,.78,2],[1.82,1.14,1.06,2]]){
    pine(p,x*side,z,h*(side<0?1:.93),k)
  }
  for(let i=0;i<15;i++){
    const x=(rand()*4.4-2.2)*side,z=-1.56+rand()*.4
    bush(p,x,z,.23+.38*rand())
  }
  for(let i=0;i<16;i++)bush(p,side*(rand()*1.15+1.1),rand()*2.9-1.24,.26+rand()*.3)
  for(let x of [-1.55,-.8,.68,1.32,2.03])bush(p,x*side,1.64,.24+rand()*.15)
  crystal(p,side*.98,1.19,.56)
  crystal(p,-side*1.1,-1.28,.48)
  for(let i=0;i<60;i++){
    const x=(rand()*4.4-2.2)*side,z=i%2?1.45+rand()*.38:-1.22-rand()*.48
    let y=.18+rand()*.28
    tube(p,x,y/2,z,.014,.018,y,'#296d48',4)
    rock(p,x,y,z,.05+rand()*.053,['#fff499','#ff9359','#ffbcde','#fffbce'][i%4])
  }
  for(let i=0;i<4;i++){
    const x=side*[2.12,1.86,-1.4,-1.55][i],len=.45+rand()*.55
    for(let j=0;j<10;j++)rock(p,x+.052*Math.sin(j*.9),.02-len*j/10,2.13+.038*Math.cos(j),.115-.006*j,moss[j%5]).scale.set(1,.96,.69)
  }
  if(side<0){
    tube(p,1.03,.88,-1.43,.032,.044,1.77,gilt)
    ball(p,1.03,1.8,-1.43,.081,gilt)
    const flag=new T.Shape();flag.moveTo(0,0);flag.lineTo(.73,-.24);flag.lineTo(0,-.49)
    shape(p,new T.ExtrudeGeometry(flag,{depth:.028,bevelEnabled:false}),'#ff6862',1.04,1.75,-1.43)
  }
  batch(p)
  return p
}

export function makePencil(scene){
  const p=group(scene)
  function piece(x,l,r1,r2,color,n=12){
    const o=tube(p,x,0,0,r1,r2,l,color,n);o.rotation.z=pi/2
    return o
  }
  piece(0,4.13,.205,.205,'#ffb019',6)
  piece(-2.32,.55,.055,.204,'#ffd29b',18)
  piece(-2.66,.20,0,.072,'#283657')
  piece(2.18,.32,.201,.201,'#a2b1c3',24)
  for(let i of [2.05,2.12,2.27,2.34])piece(i,.036,.214,.214,'#ebfbff',24)
  piece(2.5,.29,.19,.19,'#ff6073',20)
  ball(p,2.645,0,0,.19,'#ff6073').scale.x=.45
  for(let i of [-1,1])box(p,0,.118,i*.135,4.04,.034,.024,'#ffdf41')
  for(let i=-1;i<=1;i++)box(p,i*.23,.172,.075,.086,.024,.086,'#fff1b3').rotation.y=pi/4
  piece(-1.95,.036,.21,.21,'#ffdc59',6)
  batch(p)
  return p
}
export function makeBot(scene){
  const base=group(scene),body=group(base,0,.2,0),head=group(body,0,.85,0)
  const white='#fffbef',navy='#1c2942',teal='#12afb2'
  box(body,0,.32,0,.61,.57,.47,white,.18)
  box(body,0,.33,-.26,.47,.42,.23,teal,.1)
  box(body,0,.35,.229,.24,.15,.04,navy,.035)
  box(body,0,.36,.26,.16,.057,.032,'#69fff6',.025,true)
  box(head,0,.10,0,1.06,.82,.79,white,.25)
  box(head,0,.09,.277,.924,.626,.35,navy,.17)
  box(head,0,.096,.35,.814,.514,.244,'#091D32',.12)
  const eyes=[],arms=[],feet=[]
  tube(head,0,.605,-.04,.022,.03,.27,navy)
  const beacon=ball(head,0,.769,-.04,.087,'#ffce39',true)
  beacon.material=beacon.material.clone()
  for(const i of [-1,1]){
    const pad=tube(head,.526*i,.096,0,.17,.17,.11,teal,20)
    pad.rotation.z=pi/2
    eyes.push(box(head,.175*i,.112,.48,.096,.205,.028,'#69fffa',.047,true))
    const arm=group(body,i*.356,.479,0)
    ball(arm,0,-.165,0,.13,white).scale.y=1.67
    ball(arm,0,-.33,.005,.096,teal)
    arms.push(arm)
    const foot=group(base,i*.176,.23,0)
    box(foot,0,-.09,.037,.258,.24,.373,navy,.083)
    box(foot,0,-.065,.064,.265,.163,.337,white,.06)
    feet.push(foot)
  }
  const smile=new T.TubeGeometry(new T.CatmullRomCurve3([new T.Vector3(-.064,0,0),new T.Vector3(0,-.039,0),new T.Vector3(.064,0,0)]),10,.014,6)
  shape(head,smile,'#69fffa',0,.03,.483,true)
  return {base,move(time,walk,yaw,wave,state=null){
    base.rotation.y=yaw
    const panic=!!state?.fall
    const charge=state?.charging
    const tired=state?.energy<35&&!charge
    const safe=state?.job==='safe'
    const resting=safe&&!state.active&&!panic
    const inAir=state?.flight
    const jump=inAir?Math.sin(pi*state.active.t/inAir.duration):0
    const beat=Math.sin(time*(charge?5:2.8))
    const k=Math.sin(time*(safe?14:11))*walk*(tired?.68:1)
    beacon.material.color.set(panic?'#ff341a':charge?'#00f6be':tired?'#ff601b':'#ffce39')
    beacon.scale.setScalar(charge?1.24+.32*beat:tired?1.25+.32*Math.sin(7*time):1)
    head.rotation.x=charge?-.22:tired?.31:resting?.13:0
    head.rotation.y=resting?-.6+.32*beat:0
    body.rotation.x=panic?-.47:jump?-.17:charge?-.11:safe&&!resting?.21:tired?.16:0
    body.position.y=.20+.046*Math.abs(k)+.016*Math.sin(time*3)
    body.position.y+=charge?.065*(1+beat):tired?-.072:0
    body.rotation.z=.063*k+(panic?.26*Math.sin(28*time):0)
    head.rotation.z=.055*Math.sin(time*2.65)
    feet.forEach((o,i)=>{
      const s=i?1:-1
      o.position.z=.16*k*s;o.position.y=.235+Math.max(0,s*Math.cos(time*11))*walk*.13
      o.rotation.x=.3*k*s
      arms[i].rotation.x=.95*k*s
      arms[i].rotation.z=s*(.28+(wave&&i?1.95+.5*Math.sin(time*8):0))
      if(panic)arms[i].rotation.z=s*(2.25+.66*Math.sin(time*24+s))
      else if(inAir){
        arms[i].rotation.z=s*(.52+jump*1.26)
        o.rotation.x=-jump*.64;o.position.y+=jump*.14
      }else if(charge)arms[i].rotation.z=s*(.72+.18*beat)
      else if(resting)arms[i].rotation.z=s*.21
      else if(tired)arms[i].rotation.z=s*.09
      eyes[i].scale.y=charge?.17:tired?.53:time%3.8<.115?.1:1
    })
  }}
}
const texCanvas=document.createElement('canvas')
texCanvas.width=texCanvas.height=128
const ct=texCanvas.getContext('2d')
const grad=ct.createRadialGradient(64,64,0,64,64,64)
grad.addColorStop(0,'#fff');grad.addColorStop(.35,'#ffffff76');grad.addColorStop(1,'#ffffff00')
ct.fillStyle=grad;ct.fillRect(0,0,128,128)
const texture=new T.CanvasTexture(texCanvas)
export function aura(p,x,y,z,size,col,opacity){
  const a=put(p,new T.Sprite(new T.SpriteMaterial({map:texture,opacity,depthWrite:false,color:col,blending:T.AdditiveBlending})),x,y,z)
  a.scale.setScalar(size);return a
}
export function goal(scene){
  const g=group(scene,4.29,.07,.1)
  tube(g,0,.07,0,.58,.65,.14,'#623c75',18)
  tube(g,0,.15,0,.54,.58,.06,'#fcb748',18)
  tube(g,0,.19,0,.48,.50,.05,'#9f5f98',18)
  shape(g,new T.TorusGeometry(.396,.026,6,40),'#fff099',0,.23,0,true).rotation.x=pi/2
  const star=group(g,0,1.35,0)
  const outline=new T.Shape()
  for(let i=0;i<10;i++){
    const r=i%2?.275:.54,a=pi/2+tau*i/10
    outline[i?'lineTo':'moveTo'](Math.cos(a)*r,Math.sin(a)*r)
  }
  outline.closePath()
  const geo=new T.ExtrudeGeometry(outline,{depth:.135,bevelSize:.045,bevelThickness:.068,bevelSegments:3})
  const gold=new T.MeshStandardMaterial({color:'#ffe455',emissive:'#ffa10b',emissiveIntensity:.76,roughness:.34})
  shape(star,geo,gold,0,0,-.07)
  aura(star,0,0,-.14,2.98,'#ffbe34',.95)
  put(g,new T.PointLight('#ffb124',3.4,3.1),0,.82,.28)
  return star
}
