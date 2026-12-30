import * as T from 'three'
import { pi, tau, both, ink, brass, copper, light, tint, place, group, halo, box, tube, orb, ring, beam, stripe, bake } from './art-forms.js'

const red = '#e8483b', black = '#172439', steel = '#9dadc4', cream = '#ffe6b6'
function cog(r) {
  const g = group()
  ring(g,0,0,0,r-.032,.032,black)
  ring(g,0,0,0,r-.051,.022,red)
  ring(g,0,0,.017,r-.028,.009,steel)
  for(let i=0; i<6; i++) box(g,0,0,0,.019,r*1.78,.027,red).rotation.z=pi*i/6
  tube(g,0,0,.018,r*.29,r*.29,.065,copper).rotation.x=pi/2
  tube(g,0,0,.055,r*.2,r*.2,.02,brass).rotation.x=pi/2
  return bake(g).children[0]
}

function runningGear(root) {
  // Opposite side cranks are offset by 90 degrees. Turning the driving wheels
  // backwards also moves the crank backwards, with no idle-time wheel spin.
  const axles = [-.99,-.27,.45], crank = .144, matrix = new T.Object3D()
  const sets = [[.314,axles],[.214,[1.09]]].map(([r,xs])=>{
    const wheel=cog(r)
    const wheels=new T.InstancedMesh(wheel.geometry,wheel.material,2*xs.length)
    wheels.castShadow=wheels.receiveShadow=true
    root.add(wheels)
    return {r,xs,wheels}
  })
  const bars=both.map(side=>{
    const bar=group(root)
    box(bar,-.27,0,0,1.52,.052,.045,steel,.012)
    for(const x of axles){
      tube(bar,x,0,0,.055,.055,.068,brass).rotation.x=pi/2
      tube(bar,x,0,0,.025,.025,.074,ink,6).rotation.x=pi/2
    }
    return bake(bar)
  })
  function move(metres) {
    for(const {r,xs,wheels} of sets){
      let i=0
      for(const sign of both) for(const x of xs){
        matrix.position.set(x,r+.025,sign*.45)
        matrix.rotation.set(0,sign===1?0:pi,-sign*metres/r,'YXZ')
        matrix.updateMatrix()
        wheels.setMatrixAt(i++,matrix.matrix)
      }
      wheels.instanceMatrix.needsUpdate=true
    }
    bars.forEach((o,i)=>{
      const a=-metres/.314+i*pi/2
      o.position.set(crank*Math.cos(a),.339+crank*Math.sin(a),both[i]*.536)
    })
  }
  move(0)
  return move
}

function headlight(p,x,y,z,s=1) {
  const g=group(p,x,y,z)
  g.scale.setScalar(s)
  tube(g,0,0,0,.142,.142,.18,ink,20).rotation.z=pi/2
  ring(g,.09,0,0,.12,.026,brass).rotation.y=pi/2
  orb(g,.09,0,0,.117,light,true).scale.x=.55
}
function boiler(p,color) {
  const drum=(x,w,r,c)=>tube(p,x,1.055,0,r,r,w,c,24).rotateZ(pi/2)
  drum(.465,1.59,.406,color)
  for(const x of [-.245,.26,.76,1.16]) drum(x,.046,.424,brass)
  drum(1.22,.15,.425,black)
  drum(1.316,.047,.382,ink)
  for(const r of [.346,.18]) ring(p,1.341,1.055,0,r,.019,brass).rotation.y=pi/2
  for(let j=0;j<12;j++){
    const a=tau*j/12
    orb(p,1.348,1.055+.29*Math.cos(a),.29*Math.sin(a),.019,brass)
  }
  headlight(p,1.381,1.055,0)
  tube(p,1.006,1.61,0,.123,.165,.46,ink,20)
  tube(p,1.006,1.77,0,.21,.122,.157,black,20)
  for(const [h,r] of [[1.45,.192],[1.69,.134],[1.85,.217]]){
    tube(p,1.006,h,0,r,r,.04,brass,20)
  }
  tube(p,1.006,1.879,0,.184,.184,.026,black,22)
  tube(p,.026,1.493,0,.132,.157,.2,copper,18)
  orb(p,.026,1.59,0,.14,brass).scale.y=.61
  tube(p,.026,1.433,0,.173,.173,.053,brass)
  for(const s of both){
    const z=.44*s
    stripe(p,[[-.34,.912,z],[-.19,.918,z],[-.08,1.138,z],[.24,1.157,z],[1.07,1.157,z],[1.165,1.085,z]],.018,brass)
    box(p,.525,.987,.42*s,.327,.183,.041,brass,.025)
    box(p,.525,.987,.444*s,.273,.139,.02,ink,.014)
    box(p,.525,.987,.458*s,.081,.081,.015,light,0,true).rotation.z=pi/4
    box(p,1.147,.492,.456*s,.442,.193,.132,ink,.039)
    for(let j=0;j<3;j++)box(p,1.029+.114*j,.5,.528*s,.019,.135,.018,brass)
  }
  // Slatted pilot.
  for(let j=-4;j<=4;j++)beam(p,[1.427,.56,j*.095],[1.602,.16,j*.121],.029,red)
  box(p,1.59,.166,0,.09,.081,1.082,brass,.016)
}
function tram(p,color) {
  box(p,.55,1.016,0,1.782,.666,1.012,color,.073)
  box(p,.55,1.406,0,1.704,.486,.951,'#4e798c',.055)
  for(const x of [-.302,.25,.804,1.383]){
    box(p,x,1.415,0,.054,.518,.996,cream,.018)
  }
  box(p,.55,1.175,0,1.8,.105,1.041,cream)
  box(p,.55,1.66,0,1.898,.114,1.124,cream,.055)
  box(p,.55,1.727,0,1.843,.086,1.071,color,.036)
  for(const s of both){
    headlight(p,1.433,1.022,.307*s,.72)
    for(let j=0;j<7;j++) box(p,.074+j*.116,.912,.509*s,.059,.213,.029,brass,.013)
    beam(p,[.31,1.786,.24*s],[.955,1.903,.24*s],.028,ink)
  }
  box(p,.951,1.889,0,.094,.047,.86,black)
  box(p,1.405,.506,0,.16,.162,1.068,red,.036)
}

function steamer(p,color){
  for(const [h,x,z,c] of [[.435,1.538,.585,color],[.535,1.582,.596,cream],[.597,1.605,.62,brass]]){
    tube(p,0,h,0,1,.891,.193,c,20).scale.set(x,1,z)
  }
  tube(p,0,.172,0,1,.668,.494,ink,20).scale.set(1.412,1,.536)
  box(p,.4,.966,0,1.23,.725,.819,cream,.078)
  for(const s of both){
    for(let i=0;i<3;i++){
      const x=.796-.393*i
      tube(p,x,1.035,.413*s,.142,.142,.066,ink,18).rotation.x=pi/2
      ring(p,x,1.035,.453*s,.14,.021,brass)
    }
    for(let i=0;i<2;i++)ring(p,i*1.32-.646,.524,.561*s,.097,.04,red)
  }
  box(p,.4,1.346,0,1.369,.127,.968,color,.053)
  tube(p,.904,1.521,0,.133,.148,.704,red,20)
  tube(p,.904,1.824,0,.154,.154,.139,black)
  tube(p,.904,1.636,0,.142,.142,.105,cream)
  headlight(p,1.057,.975,0,.723)
}
function steam(root) {
  const mat=new T.MeshBasicMaterial({color:'#fff9e6',transparent:true,opacity:.42,depthWrite:false})
  const plume=place(root,new T.InstancedMesh(new T.IcosahedronGeometry(1,1),mat,9))
  plume.raycast=()=>{}
  plume.frustumCulled=false
  const temp=new T.Object3D()
  return (t,v)=>{
    for(let i=0;i<plume.count;i++){
      const u=(t*.87+i/plume.count)%1
      temp.position.set(1.00-v*.24*u+.086*Math.sin(i*8+u*6),1.923+u*1.17,.127*u*Math.cos(i*1.8))
      temp.scale.setScalar((.065+.153*u)*(1-u**4))
      temp.updateMatrix()
      plume.setMatrixAt(i,temp.matrix)
    }
    plume.instanceMatrix.needsUpdate=true
  }
}
export function vehicle(rail) {
  const g=group(), h=group(g), color=rail.color || '#13887a'
  const deck=rail.kind==='boat'
  if (!deck){
    box(h,-.015,.471,0,2.891,.24,.722,black,.064)
    box(h,-.031,.585,0,3.09,.14,1.04,red,.027)
    box(h,-.031,.677,0,3.094,.044,1.079,brass,.012)
    for(const side of both) for(let j=0;j<13;j++) {
      gemBolt(h,-1.467+j*.234,.588,side*.532)
    }
  }
  if(deck) steamer(h,color)
  else if(rail.kind==='tram') tram(h,color)
  else if(rail.kind==='steam') boiler(h,color)
  else {
    // Mounting details belong to the chassis so a new shell needs no axle data.
    for(const side of both){
      headlight(h,1.46,.745,.388*side,.58)
      box(h,.53,.643,.523*side,1.651,.138,.058,color,.021)
      box(h,.53,.728,.523*side,1.696,.032,.072,brass,.01)
      for(let i=0;i<8;i++)gemBolt(h,-.19+.207*i,.64,.558*side)
      beam(h,[1.35,.365,.4*side],[1.515,.551,.4*side],.048,black)
    }
    box(h,1.476,.412,0,.19,.177,1.07,black,.044)
    for(const side of both)box(h,1.569,.412,.333*side,.026,.117,.154,brass,.018)
  }
  // Open cab. The rear of the seat faces -Z, so the passenger stays visible.
  box(h,-.866,.721,0,1.182,.068,1.062,'#ad643d',.024)
  box(h,-.857,.939,-.471,1.196,.381,.123,color,.025)
  box(h,-.865,.849,-.134,.552,.156,.415,red,.065)
  box(h,-.865,1.008,-.281,.547,.285,.103,red,.037)
  for(const s of both){
    for(const x of [-1.41,-.326]){
      box(h,x,1.222,s*.46,.077,1.013,.077,brass,.017)
      box(h,x,.914,s*.46,.129,.446,.129,color,.025)
    }
    box(h,-1.457,.845,s*.33,.082,.168,.158,ink,.026)
    orb(h,-1.497,.852,s*.33,.05,red,true)
    for(const x of [-1.413,-.326]){
      box(h,x,1.731,s*.461,.107,.068,.11,brass,.022)
    }
  }
  const roof=group(g,-.857,1.72,-.541)
  box(roof,0,0,.529,1.362,.075,1.182,brass,.033)
  box(roof,0,.065,.529,1.382,.12,1.168,color,.055)
  for(const z of [.085,.968])box(roof,0,.126,z,1.28,.022,.032,brass)
  for(const x of [-.564,.564])box(roof,x,.126,.535,.032,.022,1.032,brass)
  box(roof,0,.131,.535,.265,.025,.265,brass,.012).rotation.y=pi/4
  box(roof,0,.149,.535,.155,.015,.155,light,0,true).rotation.y=pi/4
  bake(h)
  bake(roof)
  if(rail.kind==='steam')halo(g,1.528,1.055,0,.844,brass,.62)
  if(rail.kind==='tram')for(const s of both)halo(g,1.539,1.022,.307*s,.733,brass,.67)
  const turn=deck?null:runningGear(g)
  const puff=deck||rail.kind==='steam'?steam(g):null
  g.userData.update=s=>{
    const v=s.vehicle
    if(!v)return
    turn?.(v.distance)
    puff?.(s.t,v.speed || 0)
    const d=Math.hypot(s.actor.x-v.x,s.actor.z-v.z)
    const near=s.actor.seated?0:T.MathUtils.smoothstep(d,1.32,2.286)
    roof.scale.z=.19+.81*near
  }
  return g
}

function gemBolt(g,x,y,z){
  tube(g,x,y,z,.018,.018,.025,brass,6).rotation.x=pi/2
}

// Local +X follows A → B, local +Z points to the boarding side.
function span(item){
  const {a,b}=item
  const g=group(null,(a.x+b.x)*.5,0,(a.z+b.z)*.5)
  g.rotation.y=-Math.atan2(b.z-a.z,b.x-a.x)
  return {g,len:Math.hypot(a.x-b.x,a.z-b.z)}
}
function lamp(p,x,y,z,s=1){
  const g=group(p,x,y,z)
  g.scale.setScalar(s)
  tube(g,0,.171,0,.04,.06,.346,ink,8)
  tube(g,0,.362,0,.105,.077,.063,brass,8)
  tube(g,0,.465,0,.089,.07,.154,light,8,true)
  tube(g,0,.588,0,.021,.128,.101,red,8)
  orb(g,0,.648,0,.028,brass)
}
export function rail(item) {
  const {g,len}=span(item)
  if(item.kind!=='boat'){
    const size=len+3.22,n=Math.ceil(size/.456)
    for(const s of both){
      box(g,0,-.015,s*.45,size,.098,.08,ink)
      box(g,0,.038,s*.45,size,.014,.081,steel)
    }
    for(let i=0;i<n;i++){
      const x=size*((i+.5)/n-.5)
      box(g,x,-.014,0,.166,.055,1.287,'#ae653d')
      if(i%5===2){
        tube(g,x,-1.122,0,.125,.202,2.127,'#746080',8)
        box(g,x,-.161,0,.167,.221,1.076,copper)
        for(const s of both)beam(g,[x,-.833,0],[x,-.16,s*.48],.052,copper)
      }
    }
  }
  for(const s of both){
    const p=group(g,len*.5*s,0,0)
    for(let j=0;j<12;j++){
      box(p,-1.65+.22*j,-.044,1.195,.211,.119,1.029,j%3?'#df9c60':'#f7bf7d')
      box(p,-1.65+.22*j,.022,.839,.116,.012,.043,light,true)
    }
    for(const x of [-1.72,.818])lamp(p,x,.012,1.608,1.524)
    for(const z of [.724,1.666])box(p,-.42,.017,z,2.616,.021,.023,brass)
    for(const x of [-1.66,.804])tube(p,x,-1.16,1.564,.113,.131,2.2,copper,7)
    box(p,.305,.022,1.25,.37,.016,.37,s===1?'#db5450':'#1c8d98').rotation.y=pi/4
    box(p,.305,.031,1.25,.147,.016,.147,light).rotation.y=pi/4
  }
  return bake(g)
}

export function link(item) {
  const {g,len}=span(item),w=item.width
  const n=Math.ceil(len/.306),boards=['#dc8642','#e7a055','#c47639','#ffe091']
  for(let i=0;i<n;i++){
    const x=len*((i+.5)/n-.5)
    box(g,x,-.065,0,len/n-.009,.14,w,boards[i===0||i===n-1?3:i%3],.017)
    for(const side of both){
      tube(g,x,.003,side*w*.398,.029,.029,.009,ink,7)
      if(i%5===2){
        tube(g,x,.023,side*w*.512,.058,.077,.485,'#7d4033',8)
        tube(g,x,.239,side*w*.512,.067,.066,.06,brass)
      }
    }
  }
  for(const side of both){
    box(g,0,-.163,side*w*.361,len,.135,.115,'#733949')
    for(const end of both)lamp(g,end*(len*.5-.122),-.135,side*w*.538)
  }
  return bake(g)
}
