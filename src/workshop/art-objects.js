// Tabletop miniatures. The dimensions below describe each object in its own
// design space. Only the final, assembled model is fit to the measured footprint.
import * as T from 'three'
import {pi,tau,both,ink,brass,light,tint,group,part,box,tube,orb,ring,beam,stripe,bake} from './art-forms.js'

const ivory='#fff7e6', black='#202438', steel='#9cabbe', white='#fffefd'
const dark=(c,t=.5)=>tint(c,black,t)
const pale=(c,t=.5)=>tint(c,ivory,t)
const hoop=(p,y,r,b,c)=>{ ring(p,0,y,0,r,b,c).rotation.x=pi/2 }
const disk=(p,x,y,z,r,h,c,lit=false)=>{
  const o=tube(p,x,y,z,r,r,h,c,32,lit)
  o.rotation.x=pi/2
  return o
}
function turned(p,c,points){
  return part(p,new T.LatheGeometry(points.map(([r,y])=>new T.Vector2(r,y)),32),c)
}
function ridges(p,y,r,h,count,c){
  for(let i=0;i<count;i++){
    const a=tau*i/count
    box(p,r*Math.sin(a),y,r*Math.cos(a),r*.067,h,r*.057,c).rotation.y=a
  }
}
function patch(p,c,points,z,lit=false){
  const shape=new T.Shape(points.map(([x,y])=>new T.Vector2(x,y)))
  return part(p,new T.ShapeGeometry(shape),c,0,0,z,lit)
}
function bottle(p,body,c,a){
  // The moulded plastic and the meniscus sit outside the opaque label batch.
  const walls=[[.42,.05],[.49,.1],[.5,.18],[.5,.28],[.47,.33],[.5,.38],[.5,.53],[.46,.58],
    [.5,.64],[.5,.76],[.47,.81],[.47,1.42],[.5,1.46],[.5,1.58],[.47,1.63],[.5,1.68],
    [.5,1.8],[.48,1.92],[.43,2.01],[.23,2.19],[.2,2.25],[.2,2.35]]
  const shell=turned(body,'#b4eeff',[[0,.05],...walls])
  const water=turned(body,'#69c3e6',[[0,.05],...walls.slice(0,-3).map(([r,y])=>[r-.018,y]),[.39,2.015],[0,2.015]])
  for(const [o,alpha] of [[shell,.25],[water,.59]]){
    Object.assign(o.material,{transparent:true,depthWrite:false,opacity:alpha,roughness:.17})
    o.castShadow=false
  }
  shell.renderOrder=2
  water.renderOrder=1
  for(let i=0;i<6;i++)orb(p,.29*Math.sin(i*tau/6),.093,.29*Math.cos(i*tau/6),.14,'#94d5ec').scale.y=.66
  for(const y of [.16,.31,.56,.77,1.48,1.64,1.8,1.94,2.02])hoop(p,y,y>2?.403:y>1.9?.467:.49,.013,'#c3f0fb')
  for(const [y,h] of [[.46,.11],[.7,.07],[1.555,.08],[1.745,.065]])
    box(p,-.319,y,.392,.063,h,.014,white,.007,true).rotation.y=-.68
  stripe(p,[[-.30,1.84,.411],[-.259,2,.363],[-.153,2.15,.218]],.023,white,true)
  for(const y of [2.25,2.3])hoop(p,y,.225,.022,'#ceeff9')
  tube(p,0,2.44,0,.227,.24,.231,c,32)
  tube(p,0,2.3,0,.225,.225,.046,dark(c,.27),32)
  ridges(p,2.44,.233,.19,26,pale(c,.13))
  hoop(p,2.55,.195,.012,pale(c,.2))
  tube(p,0,1.118,0,.485,.485,.653,c,36)
  for(const y of [.816,1.417])hoop(p,y,.48,.016,pale(a))
  for(const s of both){
    const decal=group(p)
    if(s<0)decal.rotation.y=pi
    disk(decal,.118,1.221,.481,.077,.01,'#ffe39b')
    patch(decal,ivory,[[-.23,1.014],[-.044,1.276],[.04,1.158],[.091,1.2],[.221,1.014]],.49)
    patch(decal,'#84bfca',[[-.118,1.014],[-.04,1.186],[.009,1.104],[.08,1.132],[.169,1.014]],.493)
    box(decal,0,.95,.487,.345,.023,.013,pale(a))
  }
}
function jar(p,body,c,a){
  turned(p,pale(a,.48),[[0,0],[.425,0],[.482,.025],[.5,.087],[.5,.475],[.485,.51],[.446,.54],[.446,.6],[0,.6]])
  hoop(p,.052,.483,.013,dark(a,.12))
  tube(p,0,.307,0,.503,.503,.33,a,32)
  for(const y of [.147,.466])hoop(p,y,.501,.009,ivory)
  for(const x of [-.066,.066]){
    orb(p,x,.283,.5,.073,c).scale.z=.16
    beam(p,[x,.33,.505],[0,.41,.505],.01,'#668969')
  }
  orb(p,.044,.408,.505,.056,'#81ba85').scale.set(1,.49,.14)
  tube(p,0,.554,0,.479,.479,.042,brass,32)
  turned(p,c,[[0,.56],[.478,.56],[.51,.585],[.507,.72],[.487,.753],[.459,.77],[0,.77]])
  ridges(p,.624,.505,.067,42,pale(c,.17))
  hoop(p,.77,.427,.012,pale(c,.34))
  tube(p,0,.77,0,.282,.282,.009,pale(c,.17),32)
}
function squeeze(p,body,c,a){
  // An elliptical sleeve with a flat sealed end widening into a round nozzle.
  const section=(left,right,y0,y1,z0,z1,color)=>{
    const geo=new T.CylinderGeometry(1,1,1,24)
    const v=geo.attributes.position
    for(let i=0;i<v.count;i++){
      const t=v.getY(i)+.5
      v.setXYZ(i,left+t*(right-left),-v.getX(i)*(y0+t*(y1-y0)),v.getZ(i)*(z0+t*(z1-z0)))
    }
    geo.computeVertexNormals()
    part(p,geo,color)
  }
  box(p,-1.29,0,0,.137,.049,.986,dark(c,.11),.019)
  for(let i=-8;i<=8;i++)box(p,-1.293,.026,i*.054,.099,.007,.018,pale(c,.34))
  section(-1.23,.69,.021,.333,.484,.344,c)
  section(.69,.816,.333,.216,.344,.217,dark(c,.07))
  section(.816,.867,.215,.215,.215,.215,a)
  section(.86,1.224,.26,.273,.26,.273,a)
  section(1.224,1.252,.273,.273,.273,.273,dark(a,.28))
  section(1.252,1.344,.273,.263,.273,.263,a)
  for(let i=0;i<24;i++){
    const t=i*tau/24
    box(p,1.048,.265*Math.cos(t),.265*Math.sin(t),.239,.014,.023,pale(a,.31)).rotation.x=t
  }
  for(const [x,w,k] of [[-.964,.054,a],[-.876,.023,ivory],[.39,.14,a],[.58,.031,ivory]]){
    const radius=u=>.026+(u+1.23)*.163,depth=u=>.49-(u+1.23)*.073
    section(x,x+w,radius(x),radius(x+w),depth(x),depth(x+w),k)
  }
  const seal=group(p,-.21,.196,0)
  seal.rotation.z=.162
  tube(seal,0,0,0,.17,.17,.012,ivory,24)
  tube(seal,0,.01,0,.113,.113,.014,a,24)
  for(const s of both)box(seal,0,.022,0,.142,.012,.036,dark(c,.39)).rotation.y=s*pi*.25
}
function tissue(p,body,c,a){
  box(p,0,.34,0,2,.68,1,c,.073)
  box(p,0,.636,0,2.008,.12,1.008,pale(c,.09),.046)
  box(p,0,.088,0,2.003,.114,1.003,dark(c,.06),.037)
  for(const s of both){
    const motif=group(p,s*.667,.368,.496)
    for(let j=0;j<6;j++){
      const rot=group(motif)
      rot.rotation.z=j*tau/6
      orb(rot,0,.112,0,.083,ivory).scale.set(.68,1,.17)
    }
    disk(motif,0,0,.006,.073,.02,a)
  }
  for(let i=-2;i<=2;i++)disk(p,.168*i,.29+.06*Math.cos(i*1.5),.503,.033,.01,pale(a,.07))
  for(const [rad,y,k] of [[.595,.698,pale(a,.38)],[.51,.707,dark(c,.68)]]){
    tube(p,0,y,0,rad,rad,.013,k,32).scale.z=.377
  }
  const paper=group(body,0,.711,0)
  for(const s of both){
    const geo=new T.PlaneGeometry(1,1,24,6)
    const v=geo.attributes.position
    for(let i=0;i<v.count;i++){
      const u=v.getX(i),t=v.getY(i)+.5
      const wave=Math.sin(u*18+s*.8)
      v.setXYZ(i,u*(.681+.4*t)+.081*t*s,t*(.47+.109*Math.sin(7*u+s)+.046*wave-.07*s),s*(.066+.139*t*t)+(.06+.04*t)*wave)
    }
    geo.computeVertexNormals()
    const sheet=part(paper,geo,s>0?white:'#e3ebfe')
    sheet.material.side=T.DoubleSide
  }
  return (t,on)=>{paper.rotation.z=on?.113*Math.sin(2.3*t):0}
}

// A shallow chamfer keeps a keyboard's 90+ keycaps inexpensive at desk scale.
function key(p,x,z,w,d,c){
  const geo=new T.CylinderGeometry(1.19,1.414,.135,4,1,false,pi/4)
  geo.scale(w/2,1,d/2)
  part(p,geo,c,x,.0675,z)
}
function keyboard(p,body,c,a){
  box(p,0,.098,0,10,.196,3.39,c,.088)
  const face=group(p,0,.209,0)
  face.rotation.x=.037
  box(face,0,-.04,0,9.99,.144,3.385,c,.067)
  box(face,0,.035,0,9.775,.036,3.184,dark(c,.56),.018)
  const caps=group(face,0,.048,0)
  const rows=[
    [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1],
    [1,1,1,1,1,1,1,1,1,1,1,1,1,2],
    [1.5,1,1,1,1,1,1,1,1,1,1,1,1,1.5],
    [1.85,1,1,1,1,1,1,1,1,1,1,1,2.15],
    [2.24,1,1,1,1,1,1,1,1,1,1,2.76],
    [1.22,1.26,1.28,6.24,1,1,1,1,1]
  ]
  for(const [i,row] of rows.entries()){
    let edge=-4.80
    const z=(i-2.5)*.52
    for(const [j,width] of row.entries()){
      const x=edge+width*.25
      const accent=i===0&&j===0||i===3&&j===row.length-1
      key(caps,x,z,width*.5-.045,.46,accent?a:width>1&&width<5?dark(c,.15):c)
      if(width<5)box(caps,x,.136,z-.01,.086,.004,.034,dark(c,.68))
      edge+=width*.5
    }
    for(let j=0;j<4;j++){
      if(i===5&&j===1)continue
      const zero=i===5&&j===0
      key(caps,3.04+j*.5+(zero?.25:0),z,zero?.948:.449,.46,j===3?dark(c,.16):c)
    }
  }
  for(let j=0;j<3;j++)box(caps,2.76,.14,-1.3+j*.161,.048,.024,.064,['#78ffd7','#ffb473',ink][j],0,true)
}
function calculator(p,body,c,a){
  box(p,0,.104,0,3.04,.208,2.357,c,.096)
  const panel=group(p,0,.221,0)
  panel.rotation.x=.069
  box(panel,0,0,0,3.04,.179,2.36,a,.074)
  box(panel,0,.085,0,2.967,.067,2.278,c,.032)
  box(panel,.331,.119,-.84,2.105,.043,.478,black,.02)
  box(panel,.331,.143,-.84,2.036,.023,.388,'#9abba7',.01)
  for(const x of [1.014,1.224]){
    for(const z of [-.976,-.704])box(panel,x,.159,z,.116,.012,.026,ink)
    for(const s of both)box(panel,x+.068*s,.159,-.84,.026,.012,.269,ink)
  }
  box(panel,-1.071,.131,-.84,.599,.029,.225,'#4c3239')
  for(let i=0;i<5;i++)box(panel,-1.271+i*.1,.149,-.84,.012,.006,.225,'#b28e7a')
  const face=tint(a,white,.6),caps=group(panel,0,.113,0)
  for(let i=0;i<4;i++)for(let j=0;j<6;j++){
    const x=(j-2.5)*.463,z=-.348+i*.399
    key(caps,x,z,.416,.35,i===0&&j===0?'#fa7358':j===5&&i===3?brass:j===0||j>3?steel:face)
    if(j!==5){
      box(caps,x,.141,z,.064,.014,.033,ink)
      continue
    }
    const sign=group(caps,x,.144,z)
    if(i===0)sign.rotation.y=pi/4
    box(sign,0,0,i===3?.031:0,.152,.012,.029,ink)
    if(i===0||i===2)box(sign,0,0,0,.029,.012,.152,ink)
    if(i===3)box(sign,0,0,-.031,.152,.012,.029,ink)
  }
}
// Original paper-cut landscape behind the glass, independent of the input photo.
function display(p,c,a,w,h){
  box(p,0,0,0,w+.195,h+.213,.127,c,.055)
  box(p,0,0,.068,w+.062,h+.062,.022,black,.011)
  box(p,0,0,.08,w,h,.015,'#2e405e',0,true)
  const sky=group(p)
  sky.scale.set(w,h,1)
  disk(sky,.218,.13,.093,.198,.007,'#ffc579',true).scale.x=h/w
  for(let i=0;i<14;i++){
    const x=(i*.113)%1-.482
    if(Math.abs(x-.21)>.133)box(sky,x,.08+.341*(.5+.5*Math.sin(16*i)),.098,.007,.013,.007,ivory,0,true)
  }
  patch(sky,'#636897',[[-.5,-.5],[-.5,.02],[-.336,.206],[-.12,-.06],[.03,.12],[.192,-.056],[.372,.061],[.5,-.067],[.5,-.5]],.106,true)
  patch(sky,'#355478',[[-.5,-.5],[-.5,-.17],[-.297,-.032],[-.04,-.27],[.308,-.124],[.5,.061],[.5,-.5]],.113,true)
  patch(sky,'#213454',[[-.5,-.5],[-.5,-.247],[-.233,-.19],[.061,-.336],[.389,-.26],[.5,-.29],[.5,-.5]],.12,true)
  box(p,.425*w,-.5*h-.056,.066,.067,.012,.007,a,0,true)
}
function monitor(p,body,c,a){
  box(p,0,.058,.066,1.388,.116,.662,c,.048)
  box(p,0,.48,-.125,.237,.866,.177,dark(c,.21),.041)
  box(p,0,.932,-.08,1.25,.764,.156,dark(c,.19),.071)
  const screen=group(p,0,1.441,.031)
  screen.rotation.x=-.077
  display(screen,c,a,3,1.641)
  for(let j=0;j<15;j++)box(screen,.131*j-.917,.697,-.067,.049,.072,.011,black)
}
function laptop(p,body,c,a){
  box(p,0,.061,0,3.218,.122,2.044,c,.047)
  const deck=group(p,0,.131,-.243)
  deck.scale.set(.301,.317,.329)
  keyboard(deck,body,c,a)
  box(p,0,.124,.633,1.084,.014,.56,dark(c,.31),.007)
  box(p,0,.132,.633,1.04,.009,.517,pale(c,.14))
  for(const s of both)beam(p,[s*.83,.126,-.955],[s*1.437,.126,-.955],.078,black)
  const screen=group(p,0,1.026,-1.093)
  screen.rotation.x=-.153
  display(screen,c,a,3,1.666)
}
function phone(p,body,c,a){
  box(p,0,.09,0,1.15,.18,2.275,c,.09)
  box(p,0,.149,0,1.12,.122,2.233,black,.06)
  box(p,0,.208,0,1.032,.017,2.115,'#3c5483',0,true)
  for(let i=0;i<3;i++)tube(p,0,.23+i*.001,-.344,.49-i*.119,.49-i*.119,.01,[a,'#f9977e','#ffd599'][i],36,true)
  box(p,0,.227,-.961,.333,.019,.094,black,.009)
  box(p,0,.228,.944,.39,.011,.024,white,0,true)
  for(let j=0;j<4;j++)box(p,(j-1.5)*.235,.228,.666,.161,.029,.161,[a,'#88d7ad',ivory,'#8dbbed'][j],.014)
  for(const s of both)box(p,.57,.09,s*.113-.34,.04,.062,.178,steel,.014)
}

function figure(p,body,c,a){
  // A squat survey mech with twin antennae, armoured shoulders and a chest lamp.
  const joint=dark(c,.76)
  box(p,0,.713,0,.733,.413,.47,joint,.099)
  box(p,0,1.086,0,.937,.639,.607,c,.128)
  box(p,0,1.288,.263,.832,.171,.183,a,.028)
  disk(p,0,1.083,.32,.193,.098,joint)
  ring(p,0,1.083,.375,.137,.039,brass)
  disk(p,0,1.083,.398,.092,.035,'#70fafa',true)
  for(const s of both){
    const side=group(p,s*.247,0,0)
    box(side,0,.125,.077,.411,.25,.667,c,.076)
    box(side,0,.071,.077,.428,.13,.674,joint,.041)
    box(side,0,.207,.237,.397,.133,.306,a,.038)
    box(side,0,.425,0,.325,.465,.386,c,.062)
    box(side,0,.511,.183,.289,.204,.156,steel,.032)
    box(side,s*.408,1.022,0,.293,.581,.369,joint,.081)
    box(side,s*.419,1.278,0,.484,.442,.582,a,.094).rotation.z=-s*.226
    box(side,s*.463,1.266,.287,.237,.056,.047,ivory).rotation.z=-s*.226
    box(side,s*.443,.812,.028,.356,.33,.458,c,.054)
    box(side,s*.439,.611,.088,.31,.282,.361,joint,.062)
    for(let i=0;i<3;i++)box(side,s*.44+(i-1)*.085,.62,.261,.072,.21,.061,steel,.021)
  }
  const head=group(body,0,1.731,0)
  box(head,0,0,0,.934,.676,.739,c,.176)
  box(head,0,.017,.318,.814,.352,.172,joint,.078)
  box(head,0,-.211,.348,.273,.174,.154,steel,.027)
  box(head,0,.269,0,.151,.17,.754,a,.036)
  for(const s of both){
    box(head,s*.194,.056,.408,.272,.069,.033,'#86fdfa',.015,true).rotation.z=s*.184
    box(head,s*.471,.013,0,.138,.319,.398,a,.058)
    beam(head,[s*.104,.173,.364],[s*.483,.508,.246],.039,brass)
    box(head,s*.154,-.171,.378,.044,.127,.059,joint,.014)
  }
  bake(head)
  return (t,on)=>{head.rotation.y=on?.41*Math.sin(t*2.15):0}
}
function pen(p,body,c,a){
  const section=(x,y,r0,r1,k)=>tube(p,(x+y)/2,0,0,r1,r0,y-x,k,20).rotation.z=-pi/2
  section(-1.471,-1.37,.013,.022,ink)
  section(-1.37,-1.093,.026,.117,steel)
  section(-1.093,-.444,.121,.126,dark(c,.16))
  for(let i=0;i<7;i++)section(-1.049+.083*i,-1.011+.083*i,.13,.13,c)
  section(-.444,1.146,.122,.124,c)
  section(1.146,1.313,.133,.133,a)
  section(1.313,1.431,.087,.087,steel)
  for(const x of [-.447,1.095])section(x,x+.051,.127,.127,brass)
  box(p,.755,.146,0,.942,.062,.081,a,.024)
  box(p,1.152,.119,0,.147,.082,.093,a,.019)
}
function book(p,body,c,a){
  for(const y of [.044,.438])box(p,0,y,0,1.704,.088,2.224,c,.039)
  box(p,0,.239,0,1.623,.329,2.131,ivory,.039)
  box(p,-.79,.24,0,.204,.474,2.207,dark(c,.11),.089)
  for(let i=0;i<4;i++)box(p,0,.131+i*.069,0,1.628,.008,2.137,'#dec89e')
  for(const s of both){
    box(p,-.802,.242,s*.819,.196,.484,.056,a,.027)
    box(p,.041,.482,s*.882,1.27,.012,.018,a)
    box(p,.041+s*.63,.482,0,.018,.012,1.78,a)
  }
  for(const r of [.377,.447])ring(p,.041,.484,0,r,.015,a).rotation.x=pi/2
  for(const s of both)box(p,.041,.49,0,.254,.013,.254,a).rotation.y=s*pi/8
  box(p,.488,.259,1.134,.167,.021,.271,a,.009)
}
function mug(p,body,c,a){
  turned(p,c,[[0,0],[.395,0],[.47,.048],[.5,.173],[.5,.978],[.477,1],[.431,.984],[.427,.151],[0,.116]])
  hoop(p,.981,.463,.029,ivory)
  tube(p,0,.883,0,.427,.427,.023,'#673729',32)
  hoop(p,.893,.377,.016,'#bd804b')
  stripe(p,[[.467,.797,0],[.71,.801,0],[.821,.626,0],[.749,.369,0],[.459,.249,0]],.079,c)
  for(let i=0;i<6;i++){
    const petal=group(p,0,.504,.493)
    petal.rotation.z=tau*i/6
    orb(petal,0,.125,0,.086,a).scale.set(.71,1,.19)
  }
  disk(p,0,.504,.506,.089,.022,brass)
}
function pencils(p,body,c,a){
  tube(p,0,.37,0,.5,.435,.74,c,24)
  tube(p,0,.741,0,.445,.445,.012,dark(c,.81),24)
  for(const [y,r] of [[.066,.443],[.725,.501]])hoop(p,y,r,.029,a)
  for(const [i,k] of ['#e86c58','#f1b951','#74bf92','#548ed1','#9889d7'].entries()){
    const pencil=group(p,(i-2)*.088,.45,i%2?.141:-.097)
    pencil.rotation.z=(2-i)*.189
    const h=.84+.23*Math.sin(i*2.2)
    tube(pencil,0,h/2,0,.085,.085,h,k,6)
    tube(pencil,0,h+.083,0,.025,.085,.166,'#ffdb9a',6)
    tube(pencil,0,h+.199,0,.003,.025,.066,k,6)
  }
}
function kitten(p,body,c,a,variant){
  const fox=variant==='fox'
  if(fox)a=ivory
  orb(p,0,.426,0,.403,c).scale.y=1.12
  orb(p,0,.396,.204,.267,a).scale.y=1.114
  if(fox){
    orb(p,.465,.315,-.116,.219,c).scale.y=1.36
    tube(p,.531,.588,-.116,.016,.178,.328,a,12).rotation.z=-.36
  }else{
    stripe(p,[[.21,.11,-.219],[.462,.191,-.163],[.498,.46,-.044],[.606,.574,-.038]],.083,c)
    orb(p,.606,.574,-.038,.091,a)
  }
  orb(p,0,1,0,.507,c).scale.set(1,.856,.891)
  for(const s of both){
    orb(p,.21*s,.134,.196,.176,a).scale.y=.76
    tube(p,s*.322,1.391,0,.008,.205,.438,c,4).rotation.z=-s*.292
    orb(p,.186*s,1.033,.411,.061,black)
    orb(p,.186*s-.016,1.052,.465,.019,white,true)
    orb(p,.081*s,.913,.431,.102,a).scale.set(fox?1.87:1,.833,.451)
    orb(p,.287*s,.933,.353,.051,'#ff977f').scale.y=.6
  }
  orb(p,0,.964,.474,.038,'#8d4b52')
  hoop(p,.643,.318,.042,'#dc5152')
  orb(p,0,.626,.384,.077,brass)
}
function mouse(p,body,c,a){
  orb(p,0,.137,0,.5,dark(c,.52)).scale.set(.982,.274,1.56)
  orb(p,0,.184,.073,.5,c).scale.set(1,.518,1.398)
  for(const s of both){
    const button=group(p,s*.212,.249,-.307)
    button.rotation.x=-.218
    orb(button,0,0,0,.245,c).scale.set(.926,.494,1.883)
  }
  stripe(p,[[0,.135,-.761],[0,.336,-.571],[0,.431,-.191],[0,.445,.017]],.013,dark(c,.79))
  box(p,0,.419,-.256,.167,.056,.336,black,.028).rotation.x=-.174
  tube(p,0,.449,-.262,.111,.111,.101,a,18).rotation.z=pi/2
  for(let j=0;j<9;j++){
    const t=j*.316
    box(p,0,.45+.11*Math.sin(t),-.262+.11*Math.cos(t),.105,.012,.013,dark(a,.23))
  }
}
function plant(p,body,c,a){
  turned(p,c,[[0,0],[.306,0],[.338,.041],[.431,.623],[.451,.651],[.451,.756],[.381,.756],[.381,.651],[0,.651]])
  hoop(p,.67,.433,.025,pale(c,.23))
  hoop(p,.118,.351,.019,ivory)
  tube(p,0,.71,0,.384,.384,.027,'#62463d',24)
  const green=new T.Color(a)
  const leaf=green.g>green.r&&green.g>green.b?a:'#529e6f'
  for(let j=0;j<13;j++){
    const stem=group(p,0,.695,0)
    stem.rotation.y=j*2.4
    const angle=.984-j*.072,len=.742+j*.023
    const branch=group(stem)
    branch.rotation.z=-angle
    beam(branch,[0,0,0],[0,len,0],.022,dark(leaf,.17))
    const blade=orb(branch,0,len*.726,0,1,j%2?leaf:pale(leaf,.13))
    blade.scale.set(.077,len*.429,.164)
    stripe(branch,[[-.037,len*.397,0],[-.081,len*.71,0],[-.049,len*1.048,0]],.011,pale(leaf,.27))
  }
}
function speaker(p,body,c,a){
  box(p,0,1,0,1.118,2,.819,c,.112)
  box(p,0,1,.395,1.033,1.912,.084,dark(c,.33),.041)
  for(const [y,r] of [[.631,.442],[1.51,.292]]){
    disk(p,0,y,.437,r,.038,black)
    ring(p,0,y,.463,r*.94,.029,a)
    ring(p,0,y,.468,r*.733,.049,'#4b5363')
    disk(p,0,y,.46,r*.541,.029,ink)
    orb(p,0,y,.457,r*.329,dark(c,.35)).scale.z=.594
  }
  for(const s of both)for(const j of both)disk(p,s*.418,1+j*.847,.442,.019,.011,steel)
}
function headphones(p,body,c,a){
  // Rest the arc and padded earcups flat on the desk.
  const arc=group(p,0,.269,0)
  arc.rotation.x=-pi/2
  for(const [r,b,k] of [[.829,.057,steel],[.873,.062,c]]){
    part(arc,new T.TorusGeometry(r,b,8,36,pi),k)
  }
  part(arc,new T.TorusGeometry(.842,.105,10,24,pi*.61),c).rotation.z=pi*.195
  for(const s of both){
    beam(p,[s*.856,.27,0],[s*.832,.27,.393],.056,c)
    const cup=group(p,s*.699,.288,.435)
    cup.rotation.y=s*.087
    for(const [x,r,h,k] of [[.043,.284,.235,c],[.153,.224,.041,a],[-.149,.278,.157,black],[-.233,.15,.018,ink]]){
      tube(cup,s*x,0,0,r,r,h,k,24).rotation.z=pi/2
    }
    ring(cup,-s*.228,0,0,.208,.067,dark(c,.81)).rotation.y=pi/2
  }
}
function parcel(p,body,c,a){
  box(p,0,.388,0,1.42,.776,1,c,.035)
  box(p,0,.767,0,1.467,.193,1.042,pale(c,.08),.033)
  for(const s of both){
    box(p,0,.396,s*.5,.212,.776,.019,a)
    box(p,0,.769,s*.522,.212,.181,.013,a)
  }
  box(p,0,.864,0,.212,.014,1.041,a)
  box(p,.403,.873,.13,.384,.023,.398,ivory,.011)
  for(let i=0;i<7;i++)box(p,.271+i*.044,.887,.225,.015+.007*(i%3),.009,.097,black)
}
function lamp(p,body,c,a){
  tube(p,-.395,.069,0,.487,.534,.138,c,32)
  ring(p,-.395,.054,0,.512,.021,a).rotation.x=pi/2
  tube(p,-.395,.173,0,.136,.18,.116,dark(c,.24),24)
  const joints=[[-.395,.218,0],[-.722,1.128,0],[.247,1.862,0]]
  for(let i=0;i<2;i++)for(const s of both){
    const ends=joints.slice(i,i+2).map(([x,y])=>[x,y,s*.079])
    beam(p,...ends,.039,c)
  }
  for(const [x,y,z] of joints){
    disk(p,x,y,z,.111,.271,dark(c,.16))
    disk(p,x,y,z,.068,.286,a)
  }
  const hood=group(p,.461,1.714,0)
  hood.rotation.z=.587
  tube(hood,0,.114,0,.137,.135,.242,dark(c,.07),20)
  tube(hood,0,-.193,0,.151,.407,.393,c,32)
  hoop(hood,-.388,.401,.028,a)
  const bulb=orb(body,0,0,0,.174,light,true)
  bulb.position.set(.461+.392*Math.sin(.587),1.714-.392*Math.cos(.587),0)
  return (t,on)=>bulb.material.color.set(on?'#fffabb':'#d6bb8b')
}
function clock(p,body,c,a){
  disk(p,0,.614,0,.567,.296,c)
  disk(p,0,.614,.149,.489,.038,ivory)
  ring(p,0,.614,.179,.493,.032,a)
  for(let i=0;i<12;i++){
    const tick=group(p,0,.614,.186)
    tick.rotation.z=i*tau/12
    box(tick,0,.403,0,i%3?.022:.038,.068,.021,ink)
  }
  for(const s of both){
    beam(p,[s*.282,.281,0],[s*.398,.028,0],.051,ink)
    const bell=group(p,s*.416,1.106,0)
    bell.rotation.z=-s*.639
    orb(bell,0,0,0,.259,c).scale.set(1,.566,.806)
    tube(bell,0,-.066,0,.252,.266,.043,a,24).scale.z=.844
  }
  for(const [angle,length] of [[1.063,.254],[-.828,.356]]){
    const hand=group(p,0,.614,.208)
    hand.rotation.z=angle
    box(hand,0,length/2,0,.037,length,.029,ink,.014)
  }
  disk(p,0,.614,.238,.049,.034,a)
  const seconds=group(body,0,.614,.226)
  box(seconds,0,.118,0,.016,.488,.013,'#e24c47')
  return t=>{seconds.rotation.z=-tau*(t/60+.43)}
}

function clip(p,body,c){
  const path=[[-.31,0,-.26],[.47,0,-.26],[.655,0,-.19],[.73,0,0],[.655,0,.19],[.47,0,.26],
    [-.54,0,.26],[-.681,0,.199],[-.737,.014,.066],[-.678,.036,-.074],[-.54,.04,-.128],
    [.362,.04,-.128],[.45,.04,-.09],[.488,.04,0],[.45,.04,.09],[.362,.04,.128],[-.312,.04,.128]]
  stripe(p,path,.041,c)
  for(const point of [path[0],path.at(-1)])orb(p,...point,.041,c)
}
function eraser(p,body,c,a){
  box(p,0,.208,0,1.67,.416,.849,c,.081)
  box(p,.052,.21,0,1.048,.42,.867,a,.042)
  for(const x of [-.382,.484])box(p,x,.211,0,.038,.427,.874,dark(c,.13),.018)
  for(let i=0;i<3;i++)tube(p,-.129+i*.178,.428,0,.062,.062,.018,c,16)
}
const builders={bottle,calculator,monitor,keyboard,tube:squeeze,tissue,jar,figure,pen,book,
  mug,mouse,plant,speaker,phone,laptop,headphones,box:parcel,lamp,clock,clip,eraser}

export function deskObject(item,spec){
  const root=group(), fit=group(root), body=group(fit), solids=group(body)
  const build=['kitten','fox'].includes(item.variant)?kitten:item.variant==='pencils'?pencils:item.variant==='tissue'?tissue:
    Object.hasOwn(builders,item.object)?builders[item.object]:parcel
  const animate=build(solids,body,item.color||ivory,item.accent||spec?.colors?.[2]||brass,item.variant)
  bake(solids)
  const bounds=new T.Box3().setFromObject(body)
  const extent=bounds.getSize(new T.Vector3()), mid=bounds.getCenter(new T.Vector3())
  body.position.set(-mid.x,-bounds.min.y,-mid.z)
  fit.scale.set(item.w/extent.x,item.h/extent.y,item.d/extent.z)
  root.rotation.y=item.yaw||0
  if(animate)root.userData.update=s=>animate(s.t,s.active?.has(item.id))
  return root
}
