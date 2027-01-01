// World landmarks live on a circular patch of radius one. The wider parts of
// the silhouettes (rotors, aqueducts, tree crowns) hang above the footpath.
import {pi,tau,ink,brass,copper,light,both,tint,group,box,tube,orb,gem,ring,beam,stripe,bake,halo,shade,random} from './art-forms.js'

const ivory='#fff3d1',ochre='#d57b2b',vermilion='#dd3d44',azure='#167bb1'
const teal='#096578',mint='#76ffdb',gold='#ffcd48',surf='#32cce2',ice='#dcffff'
const wood='#763941',bark='#613046',moss='#42a576',leaf='#a7dc52',slate='#555987'
const circle=(n,fn)=>Array.from({length:n},(_,i)=>fn(i*tau/n,i))
const disk=(p,x,y,z,r,h,c,n=12,lit=false)=>tube(p,x,y,z,r,r,h,c,n,lit)
function hoop(p,x,y,z,r,wire,c,lit=false){
  const o=ring(p,x,y,z,r,wire,c,lit)
  o.rotation.x=pi/2
  return o
}
function rays(p,n,r,y,fn){
  circle(n,(a,i)=>{
    const face=group(p,Math.sin(a)*r,y,Math.cos(a)*r)
    face.rotation.y=a
    fn(face,i)
  })
}
function pennant(p,x,y,z,h=.72,c=vermilion){
  disk(p,x,y+h/2,z,.021,h,brass,6)
  orb(p,x,y+h,z,.054,gold)
  const flag=group(p,x,y+h-.145,z)
  flag.rotation.z=-.11
  box(flag,.16,0,0,.32,.211,.03,c)
  for(const sign of both)box(flag,.36,sign*.066,0,.125,.073,.027,c).rotation.z=sign*.42
  box(flag,.15,0,.019,.089,.089,.012,light).rotation.z=pi/4
}
function socket(p,x,y,z,w,h,c=ink){
  box(p,x,y-h*.07,z,w,h*.82,.05,c)
  disk(p,x,y+h*.33,z,w*.5,.05,c,12).rotation.x=pi/2
}
function star(p,x,y,z,r,c=light){
  const a=gem(p,x,y,z,r,c,true)
  a.scale.set(.41,1,.48)
  gem(p,x,y,z,r*.72,c,true).scale.set(1,.44,.47)
}
function wheel(parent,x,y,z,r,paddles=false){
  const g=group(parent,x,y,z)
  ring(g,0,0,0,r*.92,r*.096,paddles?wood:brass)
  ring(g,0,0,.06,r*.73,r*.057,paddles?ochre:copper)
  circle(paddles?10:12,(a,i)=>{
    const arm=group(g)
    arm.rotation.z=a
    if(i%2===0)box(arm,0,r*.43,0,r*.13,r*.81,.104,brass)
    box(arm,0,r,0,r*.268,r*.239,paddles?.273:.126,paddles?copper:gold,.013)
  })
  disk(g,0,0,0,r*.265,.31,copper).rotation.x=pi/2
  orb(g,0,0,.147,r*.19,gold)
  return bake(g)
}
function spire({p,m,c,sourceKind}){
  // Reserve the curved aqueduct silhouette for towers inspired by a cup.
  const enamel=tint(c,vermilion,.39)
  tube(p,0,.12,0,.86,.96,.24,enamel,20)
  disk(p,0,.245,0,.874,.083,gold,24)
  disk(p,0,.29,0,.83,.074,surf,24,true)
  hoop(p,0,.325,0,.796,.026,ice,true)
  const tower=group(p,-.14,0,-.059)
  tube(tower,0,1.34,0,.375,.551,2.08,ivory,16)
  tube(tower,0,.46,0,.522,.566,.33,teal,16)
  disk(tower,0,.62,0,.541,.077,gold,16)
  rays(tower,9,.457,1.237,f=>{
    f.rotation.x=-.082
    socket(f,0,0,0,.145,.522,teal)
    box(f,0,.045,.023,.078,.316,.017,light,0,true)
  })
  for(const x of both){
    const porch=group(tower,x*.382,1.71,0)
    tube(porch,0,.28,0,.114,.167,.675,ivory,8)
    tube(porch,0,.735,0,.02,.182,.33,teal,8)
    orb(porch,0,.876,0,.041,gold)
  }
  if(!sourceKind||sourceKind==='mug'){
    const loop=[[.246,2.328,-.103],[.65,2.379,-.145],[.987,2.247,-.12],
      [1.068,1.815,-.055],[.871,1.391,.068],[.391,1.132,.09]]
    stripe(p,loop,.117,ivory)
    stripe(p,loop.map(([x,y,z])=>[x,y,z+.1]),.044,gold)
    stripe(p,loop.map(([x,y,z])=>[x,y,z+.122]),.022,surf,true)
  }
  const path=Array.from({length:23},(_,i)=>{
    const a=i*.258+pi
    return [Math.sin(a)*(.626-i*.005)-.14,.64+i*.068,Math.cos(a)*(.626-i*.005)-.059]
  })
  stripe(p,path,.081,enamel)
  stripe(p,path.map(([x,y,z])=>[x,y+.066,z]),.039,gold)
  for(let i=0;i<path.length;i+=2){
    const [x,y,z]=path[i]
    disk(p,x,y+.127,z,.019,.16,ivory,6)
  }
  stripe(p,path.map(([x,y,z])=>[x,y+.2,z]),.016,brass)
  tube(tower,0,2.24,0,.724,.398,.287,enamel,16)
  disk(tower,0,2.381,0,.753,.119,ivory,20)
  disk(tower,0,2.45,0,.746,.059,gold,20)
  disk(tower,0,2.486,0,.706,.027,surf,20,true)
  disk(tower,0,2.72,0,.338,.49,teal,16)
  rays(tower,10,.487,2.753,f=>{
    disk(f,0,0,0,.043,.547,ivory,8)
    disk(f,0,.211,0,.075,.09,gold,8)
    box(f,0,0,-.17,.078,.293,.045,light,0,true)
  })
  disk(tower,0,3.013,0,.599,.11,enamel,16)
  orb(tower,0,3.064,0,.544,sourceKind==='mug'?'#ff9a28':tint(c,azure,.31)).scale.y=.846
  hoop(tower,0,3.077,0,.543,.047,gold)
  rays(tower,8,0,3.05,f=>stripe(f,[[0,0,.543],[0,.314,.403],[0,.455,.107]],.018,gold))
  tube(tower,0,3.566,0,.055,.162,.184,teal)
  pennant(tower,0,3.6,0,.54)
  const x=.139,z=.615
  for(const s of [-1,0,1]){
    const dx=x+s*.078
    stripe(p,[[dx,2.5,z-.129],[dx,2.458,z],[dx,2.239,z+.067],[dx,.38,z+.086]],.055,s?surf:azure,true)
  }
  for(const s of both)stripe(p,[[x+s*.113,2.55,z-.19],[x+s*.115,2.526,z],[x+s*.121,2.311,z+.067]],.022,ice,true)
  const rotor=wheel(m,-.045,.834,.705,.419,true)
  rotor.userData.part='wheel'
  const spray=group(m)
  for(let i=0;i<11;i++)gem(spray,.1+.291*Math.sin(i*2.4),.386+.09*Math.sin(i),.689+.086*Math.cos(i*2.4),.068,ice,true)
  bake(spray)
  const lines=group(m)
  for(let i=0;i<8;i++)box(lines,x+(i%3-1)*.071,1.33+i*.139,z+.125,.019,.076+.025*(i%3),.024,ice,0,true)
  bake(lines)
  halo(m,-.14,2.725,.265,1.01,light,.55)
  return (t,on,time)=>{
    rotor.rotation.z=-time*1.04
    spray.position.y=(.038+.029*Math.sin(10*t))*(on?2.7:1)
    lines.position.y=.101-(time*1.39%.32)
  }
}
function citadel({p,m,c,a,rng}){
  // Repeated stepped town blocks inherit the rhythm of separate keys.
  const roof=tint(c,'#3847a4',.52)
  tube(p,0,.098,0,.883,.966,.196,slate,10)
  disk(p,0,.207,0,.905,.068,ivory,10)
  const towers=[[0,-.376,2.42,3],[-.46,-.22,1.536,3],[.465,-.226,1.835,3],
    [-.62,.201,.962,2],[.612,.178,1.218,2],[-.263,.242,1.421,2],[.244,.261,1.153,2]]
  let pinnacle
  for(const [x,z,h,n] of towers){
    const g=group(p,x,.23,z),w=n===3?.423:.34
    box(g,0,h/2,0,w,h,w,tint(ivory,a,rng()*.38),.026)
    box(g,0,h-.038,0,w+.04,.11,w+.037,brass)
    const count=Math.round(h/.262)
    for(let j=1;j<count;j++)for(const s of both){
      box(g,.084*s,h*j/count,w*.5,.079,.144,.024,ink)
      box(g,.084*s,h*j/count+.009,w*.5+.013,.051,.085,.008,light,0,true)
      if(j%2===0)box(g,s*w*.5,h*j/count,0,.018,.116,.114,ink)
    }
    const hRoof=.216+.34*rng()
    if(x===0)pinnacle=.23+h+hRoof
    tube(g,0,h+hRoof*.5,0,.026,w*.853,hRoof,x>0?vermilion:roof,4).rotation.y=pi*.25
    orb(g,0,h+hRoof,0,.044,gold)
  }
  box(p,0,.501,.55,.943,.543,.324,tint(c,slate,.41),.036)
  for(let i=-2;i<=2;i++)box(p,.19*i,.814,.563,.124,.129,.255,ivory)
  socket(p,0,.406,.717,.304,.408)
  const flag=group(m,0,pinnacle,-.377)
  pennant(flag,0,0,0,.57)
  bake(flag)
  flag.userData.part='flag'
  return (t,on,time)=>{flag.rotation.y=Math.sin(time*3)*.34;flag.rotation.z=on?.12:0}
}
function observatory({p,m,c}){
  tube(p,0,.162,0,.664,.952,.324,ink,10)
  disk(p,0,.321,0,.747,.089,brass)
  for(const s of both){
    const arm=group(p,s*.615,.292,0)
    arm.rotation.z=-s*.211
    tube(arm,0,.632,0,.087,.186,1.263,tint(c,slate,.59),6)
    orb(arm,0,1.251,0,.152,gold)
  }
  disk(p,0,.512,0,.389,.287,teal)
  tube(p,0,.806,0,.231,.453,.389,brass,10)
  const g=group(m,0,1.739,0)
  ring(g,0,0,0,.829,.063,gold)
  circle(8,(angle,i)=>{
    const label=group(g)
    label.rotation.z=angle
    gem(label,0,.84,0,i%2?.058:.095,i%2?light:mint,true).scale.y=1.49
  })
  ring(g,0,0,0,.678,.039,'#77fced',true).rotation.x=.91
  ring(g,0,0,0,.718,.039,brass).rotation.x=-.81
  orb(g,.681,0,0,.117,ivory)
  bake(g)
  const moon=group(m,0,1.734,0)
  moon.userData.part='orb'
  orb(moon,0,0,0,.358,'#155abb')
  hoop(moon,0,0,0,.471,.021,light,true).rotation.z=-.41
  star(moon,0,0,.35,.227)
  bake(moon)
  const aura=halo(m,0,1.735,.2,1.765,'#55cfff')
  return (t,on,time)=>{
    g.rotation.z=time*.36
    g.rotation.y=Math.sin(time*.7)*.731
    moon.position.y=1.734+.067*Math.sin(t*1.957)
    aura.material.opacity=on?.99:.47
  }
}
function grove({p,m,c,rng,theme}){
  const barkColor=tint(bark,c,.092)
  const base=theme==='sakura'?'#f27299':theme==='snow'?'#008890':'#058058'
  tube(p,0,.744,0,.179,.412,1.488,barkColor,8)
  const crown=group(m,0,.944,0)
  crown.userData.part='crown'
  circle(7,(a,i)=>{
    const x=.575*Math.sin(a),z=.575*Math.cos(a),h=.781+.203*(i%3)+rng()*.093
    stripe(p,[[x*1.36,.085,z*1.36],[x*.45,.359,z*.45],[0,.633,0]],.096,barkColor)
    gem(p,x,.069,z,.113,i%2?moss:leaf).scale.y=.62
    beam(crown,[0,-.21,0],[x,h,z],.085,barkColor)
    const foliage=tint(base,theme==='snow'?ice:theme==='sakura'?ivory:leaf,rng()*.54)
    gem(crown,x,h,z,.546,foliage).scale.set(1.263,.861,1.088)
    gem(crown,x,h+.206,z,.392,tint(foliage,ivory,.17))
    if(i%2===0){
      beam(crown,[x,h,1.12*z],[x,h-.62,1.12*z],.011,brass)
      gem(crown,x,h-.66,1.12*z,.094,light,true).scale.y=1.49
    }
  })
  gem(crown,0,1.434,0,.763,tint(base,theme==='snow'?ice:leaf,.418))
  gem(crown,.078,1.784,0,.442,tint(base,ivory,.481))
  bake(crown)
  socket(p,0,.257,.344,.236,.427,wood)
  orb(p,0,.269,.385,.059,light,true)
  return (t,on,time)=>{crown.rotation.z=Math.sin(time*1.74)*(on?.128:.042)}
}

function shrine({p,m,c}){
  const red=tint(c,vermilion,.731)
  for(let i=0;i<4;i++)box(p,0,.063+i*.126,.265-i*.11,1.13,.126,.955,ivory,.026)
  for(let i=0;i<3;i++){
    const y=.471+i*.596,w=.427-i*.073
    box(p,0,y+.227,0,w*1.45,.472,w*1.45,red)
    for(const s of both){
      box(p,s*w*.406,y+.19,w*.736,w*.464,.213,.018,light,0,true)
      for(const d of both)disk(p,s*w,y+.19,d*w,.052,.487,red)
    }
    const tile=group(p,0,y+.39,0)
    tube(tile,0,.133,0,w*.552,w*2.15,.31,ink,4).rotation.y=pi/4
    for(const s of both)for(const d of both){
      const x=s*w*1.48,z=d*w*1.48
      beam(tile,[0,.272,0],[x,.018,z],.033,brass)
      gem(tile,x,.051,z,.084,teal).scale.y=1.63
    }
    box(tile,0,-.019,0,w*3,.055,w*3,teal)
  }
  disk(p,0,2.541,0,.029,.571,gold)
  for(let i=0;i<3;i++)disk(p,0,2.457+i*.109,0,.138-i*.021,.061,brass)
  const lanterns=both.map(s=>{
    const g=group(m,s*.565,.891,.492)
    beam(g,[0,0,0],[0,-.314,0],.013,ink)
    orb(g,0,-.27,0,.109,vermilion).scale.y=1.253
    disk(g,0,-.163,0,.071,.071,gold)
    disk(g,0,-.404,0,.049,.094,light,6,true)
    g.userData.part='lantern'
    return bake(g)
  })
  return (t,on,time)=>lanterns.forEach((g,i)=>g.rotation.z=Math.sin(time*2+i)*(on?.47:.163))
}
function mill({p,m,c}){
  const tile=tint(c,vermilion,.493)
  tube(p,0,1,0,.37,.654,2,ivory,10)
  disk(p,0,.147,0,.665,.29,wood,10)
  socket(p,0,.348,.67,.336,.662)
  disk(p,0,1.029,0,.574,.12,copper)
  disk(p,0,1.896,0,.551,.078,ink)
  tube(p,0,2.211,0,.034,.682,.623,tile,10)
  pennant(p,0,2.445,0,.549)
  for(const s of both)socket(p,.339*s,.81,.441,.108,.239,teal)
  const whorl=group(m,0,1.85,.66)
  whorl.userData.part='rotor'
  beam(p,[0,1.85,0],[0,1.85,.728],.104,ink)
  whorl.scale.setScalar(.775)
  circle(4,a=>{
    const arm=group(whorl)
    arm.rotation.z=a
    box(arm,0,.65,0,.087,1.23,.052,wood)
    box(arm,.172,.848,0,.25,.833,.048,ivory)
    box(arm,.306,.854,.026,.045,.874,.051,copper)
    for(let i=0;i<4;i++)box(arm,.155,.523+i*.228,.044,.362,.034,.052,tile)
    box(arm,.158,1.222,.062,.305,.095,.042,tile)
  })
  orb(whorl,0,0,.067,.151,brass)
  bake(whorl)
  return (t,on,time)=>{whorl.rotation.z=pi*.22-time*.74}
}
function forge({p,m,c}){
  const molten='#ff6625'
  const iron=tint(c,ink,.74)
  tube(p,0,.444,0,.725,.91,.888,iron,10)
  disk(p,0,.29,0,.891,.107,copper,10)
  disk(p,0,.796,0,.808,.104,brass,10)
  tube(p,0,1.001,0,.502,.764,.395,copper,10)
  disk(p,0,1.197,0,.537,.113,ink,10)
  for(const [x,z,h,r] of [[-.309,-.286,1.517,.192],[.322,-.062,1.157,.177],[.058,.272,.653,.16]]){
    const g=group(p,x,1.112,z)
    tube(g,0,h*.5,0,r,r+.069,h,iron,8)
    disk(g,0,h,0,r+.043,.143,ochre,8)
    disk(g,0,h+.073,0,r,.047,molten,8,true)
    for(const fraction of [.258,.752])disk(g,0,h*fraction,0,r+.053,.079,brass,8)
  }
  socket(p,0,.335,.857,.471,.582,molten)
  for(let i=-1;i<2;i++)box(p,i*.124,.305,.897,.044,.499,.053,ink)
  const big=wheel(m,-.243,1.225,.542,.352)
  big.userData.part='gear'
  const small=wheel(m,.337,.983,.652,.227)
  small.userData.part='gear'
  const g=group(m)
  for(let i=0;i<9;i++)gem(g,.277*Math.sin(i*1.43),.18*i,.222*Math.cos(i*1.43),.041,light,true)
  bake(g)
  halo(m,0,.267,.988,1.174,molten,.68)
  const lava=halo(m,-.31,2.69,-.286,1.771,molten)
  return (t,on,time)=>{
    big.rotation.z=-time
    small.rotation.z=time*1.55
    g.position.set(-.263,2.749+.235*Math.sin(time*3.77),-.28)
    g.rotation.y=time*1.67
    lava.material.opacity=(on?.74:.33)+.191*Math.sin(t*7)
  }
}
function beacon({p,m,c}){
  const paint=tint(c,vermilion,.411)
  for(let i=0;i<6;i++){
    const r=.734-.067*i
    tube(p,0,.212+i*.424,0,r-.067,r,.424,i%2?ivory:paint,14)
  }
  socket(p,0,.296,.715,.227,.463)
  for(let i=1;i<4;i++)socket(p,0,.291+i*.574,.72-.096*i,.122,.214)
  disk(p,0,2.544,0,.684,.136,ink,16)
  hoop(p,0,2.797,0,.615,.027,brass)
  rays(p,12,.611,2.701,f=>disk(f,0,0,0,.018,.203,ink,6))
  disk(p,0,2.899,0,.304,.612,light,12,true)
  rays(p,6,.349,2.917,f=>disk(f,0,0,0,.032,.611,teal,6))
  disk(p,0,3.21,0,.457,.117,ink)
  tube(p,0,3.421,0,.084,.535,.304,paint)
  orb(p,0,3.622,0,.089,gold)
  const lamp=group(m,0,2.94,0)
  lamp.userData.part='lamp'
  orb(lamp,0,0,.339,.151,ice,true)
  const beamLight=halo(lamp,0,0,.516,2.13,'#fff194',.81)
  return (t,on,time)=>{lamp.rotation.y=time*1.719;beamLight.scale.setScalar(on?3.84:2.13)}
}
function garden({p,m,c,rng}){
  const hues=[tint(c,'#fa6791',.46),'#ffd34d','#f48bcc','#ffa859','#b997f0']
  orb(p,0,.149,0,.881,moss).scale.y=.169
  const buds=circle(7,(a,i)=>{
    const h=i===0?1.297:.457+rng()*.597
    const x=i?.476*Math.cos(a):0,z=i?.476*Math.sin(a):-.076
    const flower=group(m,x,.274,z)
    const stem=i?flower:group(flower)
    disk(stem,0,h*.5,0,.032,h,teal,6)
    for(const s of both)gem(stem,s*.167,h*(.52+s*.109),.01,.146,leaf).scale.set(1.629,.508,1)
    if(!i){
      stem.name='main-stem'
      stem.userData.pickPart='flower'
      bake(stem)
    }
    const head=group(flower,0,h,0)
    if(!i){head.userData.part='flower';head.name='main-bloom'}
    head.rotation.x=-.657
    head.rotation.y=x*.5
    head.scale.setScalar(i?.61:1.39)
    circle(7,angle=>{
      const petal=group(head)
      petal.rotation.z=angle
      gem(petal,0,.241,0,.147,hues[i%5]).scale.set(.99,1.361,.529)
    })
    orb(head,0,0,.043,.169,light,true)
    if(i)return bake(flower)
    bake(head)
    return flower
  })
  return (t,on,time)=>buds.forEach((o,i)=>o.rotation.z=Math.sin(time*1.9+i)*(on?.314:.113))
}
function crystal({p,m,c}){
  const glow=tint(c,'#31efeb',.39)
  tube(p,0,.223,0,.658,.947,.446,slate,8)
  circle(7,(a,i)=>{
    const g=group(p,.492*Math.sin(a),.237,.492*Math.cos(a))
    g.rotation.y=a
    g.rotation.x=.204
    const h=.546+.347*(i%3),color=tint(glow,azure,i*.14)
    tube(g,0,h*.5,0,.156,.216,h,color,5)
    tube(g,0,h+.179,0,.003,.156,.36,tint(color,ice,.41),5)
    disk(g,0,h*.848,0,.177,.036,light,5,true)
  })
  const jewel=group(m)
  jewel.userData.part='gem'
  tube(jewel,0,-.482,0,.429,0,.965,teal,6)
  tube(jewel,0,.284,0,0,.429,.57,glow,6)
  hoop(jewel,0,0,0,.535,.023,gold).rotation.z=.483
  orb(jewel,0,.063,.149,.217,ice,true)
  bake(jewel)
  const flash=halo(m,0,1.81,.321,1.651,mint)
  return (t,on,time)=>{
    jewel.rotation.y=time
    jewel.position.y=(on?2.36:1.922)+.132*Math.sin(time*1.934)
    flash.position.y=jewel.position.y
    flash.material.opacity=on?.78:.35
  }
}
function guardian({p,m,c,a}){
  const armor=tint(c,ink,.337)
  tube(p,0,.236,0,.613,.911,.472,slate,6)
  tube(p,0,.792,0,.526,.341,.797,armor,6)
  disk(p,0,1.17,0,.562,.104,brass,6)
  box(p,0,.883,.442,.276,.276,.072,brass,.023).rotation.z=pi/4
  gem(p,0,.885,.484,.108,mint,true).scale.y=1.11
  for(const s of both){
    const hand=group(p,s*.531,.843,0)
    hand.rotation.z=-s*.136
    gem(hand,0,.237,0,.34,armor)
    box(hand,0,0,.167,.36,.439,.437,tint(a,slate,.5),.066)
    disk(hand,0,.147,.167,.256,.086,brass,6)
  }
  const head=group(m)
  head.userData.part='head'
  ring(head,0,.254,-.333,.715,.051,gold)
  box(head,0,0,0,1.006,.724,.827,armor,.121)
  for(const s of both){
    box(head,s*.253,.041,.399,.318,.093,.053,mint,0,true).rotation.z=s*.266
    box(head,s*.266,.21,.411,.485,.118,.123,tint(a,gold,.365),.032).rotation.z=s*.214
    const horn=group(head,s*.413,.343,0)
    horn.rotation.z=-s*.322
    tube(horn,0,.228,0,.024,.174,.457,gold,6)
  }
  gem(head,0,.263,.442,.126,vermilion).scale.y=1.61
  bake(head)
  return (t,on,time)=>{
    head.position.y=(on?1.897:1.711)+.061*Math.sin(t*2)
    head.rotation.y=Math.sin(time*1.18)*.48
  }
}
function arch({p,m,c}){
  const block=tint(c,slate,.61)
  for(const side of both){
    for(let j=0;j<4;j++)box(p,side*.713,.136+j*.278,0,.36,.257,.503,j%2?block:slate,.023)
    box(p,side*.699,1.056,0,.416,.169,.606,ivory,.03)
  }
  for(let i=0;i<9;i++){
    const g=group(p,0,1.151,0)
    g.rotation.z=pi*(i-4)/9
    box(g,0,.69,0,.239,.343,.477,i===4?brass:i%2?block:slate,.023)
    gem(g,0,.693,.241,.066,i===4?light:mint,true)
  }
  disk(p,0,.106,0,.922,.212,ivory,10)
  socket(p,0,.934,-.074,1.114,1.53,teal)
  const pool=group(m,0,1.044,.036)
  pool.userData.part='portal'
  for(let i=0;i<2;i++)ring(pool,0,0,0,.369-i*.139,.022,mint,true)
  star(pool,0,0,0,.21)
  bake(pool)
  const glow=halo(m,0,1.042,.143,1.736,mint)
  return (t,on,time)=>{
    pool.rotation.z=time
    pool.scale.setScalar(((on?1.23:.97)+.094*Math.sin(t*3))*(pool.userData.scale||1))
    glow.material.opacity=on?.85:.326
  }
}

const forms={spire,citadel,observatory,grove,shrine,mill,forge,beacon,garden,crystal,guardian,arch}
export function landmark(item,spec){
  const root=group(),p=group(root),m=group(root)
  const builder=Object.hasOwn(forms,item.form)?forms[item.form]:arch
  const c=item.color||'#277ab7'
  const update=builder({p,m,c,a:item.accent||ivory,theme:spec.theme,sourceKind:item.sourceKind,
    rng:random(spec.seed+Math.round((item.x||0)*71+(item.z||0)*313))})
  bake(p)
  shade(root,2.77)
  root.scale.setScalar(item.r)
  const signal=halo(root,0,.393,.533,2.422,light)
  // Keep an unbroken rotational phase when the player activates the mechanism.
  let phase=0,last=0
  root.userData.update=s=>{
    const on=s.active?.has(item.id)
    const elapsed=Math.max(0,s.t-last)
    phase+=elapsed*(on?2.51:1)*(root.userData.speed??1)
    last=s.t
    signal.visible=!!on
    signal.material.opacity=.453+.136*Math.sin(s.t*4.2)
    update(root.userData.speed===undefined?s.t:phase,on,phase)
  }
  root.userData.update({t:0})
  return root
}
