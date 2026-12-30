import * as T from 'three'
import {batch,box,group,shape,tube} from '../art.js'
import {clamp} from './map.js'

const cream='#fff1cc',tile='#ce5236',ink='#284458',mint='#37968d'
const pi=Math.PI

function terrace(root,x,z,w,d,y){
  const bottom=-1.78
  box(root,x,(bottom+y)/2,z,w,y-bottom,d,'#aaa49b',.09)
  box(root,x,y-.18,z,w+.04,.12,d+.04,'#827e73')
  box(root,x,y-.065,z,w+.1,.13,d+.09,'#ebd3ac',.055)
  const n=Math.ceil(w/.55)
  for(let i=0;i<n;i++)
    box(root,x-w/2+w/n*(i+.5),y-.14,z+d/2,w/n-.015,.18,.12,'#e7ccb0')
}

function headland(root,x,z,r,y,angle){
  const rock=tube(root,x,(y-1.8)/2,z,r,r*1.18,y+1.8,'#859596',8)
  rock.rotation.y=angle
  tube(root,x,y-.16,z,r*1.03,r*1.04,.22,'#b5ab88',8).rotation.y=angle
  tube(root,x,y-.04,z,r,r*1.04,.12,'#93b972',8).rotation.y=angle
}

function parasol(root,x,y,z,color){
  tube(root,x,y+.44,z,.024,.032,.88,ink,7)
  tube(root,x,y+.33,z,.236,.21,.065,'#b6754b',12)
  for(let i=0;i<10;i++){
    const a=i*pi/5
    shape(root,new T.CylinderGeometry(.034,.51,.185,1,1,true,a,pi/5),
      i%2?cream:color,x,y+.835,z)
  }
  for(const s of [-1,1]){
    tube(root,x+s*.323,y+.109,z,.109,.077,.22,'#a46846',7)
    tube(root,x+s*.323,y+.213,z,.118,.118,.049,cream,8)
  }
}

function mill(root,x,y,z){
  const base=group(root,x,y,z),wall=group(base)
  tube(wall,0,.875,0,.425,.606,1.75,cream,16)
  tube(wall,0,.125,0,.62,.65,.25,'#be9672',16)
  tube(wall,0,1.698,0,.504,.503,.098,ink,16)
  tube(wall,0,1.978,0,.066,.56,.51,tile,16)
  box(wall,0,.298,.605,.268,.594,.104,mint,.04)
  for(const side of [-1,1])box(wall,side*.305,1,.398,.114,.237,.112,ink)
  batch(wall)
  const rotor=group(base,0,1.51,.643)
  for(let i=0;i<4;i++){
    const blade=group(rotor)
    blade.rotation.z=i*pi/2
    box(blade,0,.599,0,.049,1.24,.05,'#754833')
    box(blade,.117,.803,.004,.201,.806,.03,'#fff6d9')
    box(blade,.117,1.13,.023,.2,.085,.019,tile)
    for(const dy of [.405,.67,.935,1.205])box(blade,.113,dy,.021,.248,.021,.024,'#ba865f')
  }
  tube(rotor,0,0,.042,.133,.136,.18,tile,14).rotation.x=pi/2
  batch(rotor)
  rotor.scale.setScalar(.91)
  return rotor
}

// The hillside sits behind and outside the editable book. Everything here
// uses book-local coordinates and never enters the navigation map.
export function district(world,side,prop){
  const root=group(world),masonry=group(root)
  const x=u=>u*side
  const add=(key,u,y,z,scale,yaw=0)=>prop(root,key,x(u),y,z,scale,side*yaw)
  const west=side<0,deck=west?.06:.63
  terrace(masonry,x(1.45),-3.04,3.66,2.15,deck+.67)
  terrace(masonry,x(3.54),-1.34,2.13,2.53,deck+.36)
  terrace(masonry,x(3.39),1.11,1.76,2.47,deck-.27)
  terrace(masonry,x(4.72),-.81,1.41,2.13,deck+.29)
  add('ring',4.93,deck-.36,.31,.75)
  for(const [u,z,r,h] of [[.32,-4.58,1.06,1.44],[1.5,-4.87,1.18,1.77],
    [2.65,-4.41,.98,1.52],[3.68,-3.71,1.09,.93],[4.64,-2.89,.8,.48],
    [5.17,-2.16,.58,.07],[5.33,-1.45,.405,-.42],[4.33,1.34,.51,-.58]]){
    headland(masonry,x(u),z,r,h,u)
  }
  // Rows step down towards the water. Each roof has a different silhouette.
  add(west?'saffron':'cafe',.37,deck+.67,-3.04,west?.664:.635,-.09)
  add(west?'rose':'blue',1.66,deck+.67,-3.06,west?.707:.62,.035)
  add(west?'blue':'rose',2.88,deck+.67,-3.22,west?.576:.61,-.07)
  add(west?'cafe':'saffron',4.66,deck+.29,-.83,.565,.09)
  let rotor
  if(west)rotor=mill(root,x(3.38),deck+.36,-1.36)
  else{
    add('mint',3.25,deck+.36,-1.33,.731,.09)
    add('pot',2.75,deck+.36,-.38,.82)
  }
  for(const [u,z,h,s] of [[.04,-4.52,1.44,.43],[.71,-4.84,1.44,.72],
    [1.31,-5.14,1.77,.51],[2.19,-4.56,1.77,.68],[2.61,-4.57,1.52,.42],
    [3.53,-3.56,.93,.76],[4.48,-2.9,.48,.66],[4.91,-2.53,.48,.44],
    [5.13,-.03,deck+.29,.51],[4,.34,deck-.27,.42]])add('tree',u,h,z,s)
  add('lamp',4.03,deck-.27,1.94,.644)
  add('pot',2.774,deck-.27,1.98,.81)
  parasol(masonry,x(3.45),deck-.27,1.23,west?tile:mint)
  // Stairs, recessed boathouse doors and a small mooring.
  for(let i=0;i<6;i++)
    box(masonry,x(2.94),deck+.092-.105*i,-.02+.135*i,.64,.338,.15,i%2?cream:'#d7b88c')
  for(let i=0;i<5;i++){
    const y=deck-.83-i*.21
    for(const u of [2.66,3.38,4.11])
      box(masonry,x(u),y,2.378,.136,.195,.12,i%2?'#d9c6a9':'#ceba9f')
  }
  for(const u of [3.53,3.98,4.41,4.84,5.27])
    tube(masonry,x(u),deck+.532,.199,.022,.026,.553,ink,7)
  box(masonry,x(4.4),deck+.804,.199,1.8,.045,.045,ink)
  for(const u of [3,3.77]){
    const top=deck-.86
    box(masonry,x(u),top-.332,2.35,.548,.71,.052,ink)
    tube(masonry,x(u),top,2.35,.274,.274,.055,ink,14).rotation.x=pi/2
    for(let j=-2;j<=2;j++)
      box(masonry,x(u)+j*.092,top-.273,2.39,.08,.702,.022,west?mint:tile)
  }
  add('jetty',3.33,-1.51,2.83,.753,pi/2)
  // A tiny offshore skerry is separate from the book and rises with the coast.
  for(const [u,z,r,h] of [[3.49,4.56,.556,-.69],[3.91,4.09,.4,-.94],[2.92,4.64,.28,-1.08]])
    headland(masonry,x(u),z,r,h,z)
  if(west){
    add('tree',3.49,-.68,4.56,.419)
    add('tree',3.82,-.94,4.22,.265)
  }else{
    tube(masonry,x(3.49),-.46,4.56,.135,.227,.492,cream,10)
    tube(masonry,x(3.49),-.19,4.56,.16,.16,.118,tile,10)
    tube(masonry,x(3.49),-.061,4.56,.076,.076,.16,'#ffce57',10)
    tube(masonry,x(3.49),.068,4.56,.016,.14,.107,tile,10)
  }
  const flags=bunting(root,masonry,x(4.18),deck-.26,2.284)
  batch(masonry)
  return (book,time,stage,elapsed)=>{
    const amount=clamp((elapsed-.78)/.85,0,1)
    root.visible=amount>0
    root.position.set(book.x,-5.5*(1-amount)**3,book.z)
    root.rotation.y=-book.a
    root.scale.y=stage.bridge
    if(rotor)rotor.rotation.z=.51+time*.51
    flags(time)
  }
}

function bunting(root,stone,x,y,z){
  const pole=2.02,span=1.56,side=Math.sign(x)
  const at=t=>new T.Vector3(x-t*side*span,y+pole-.22*Math.sin(pi*t),z)
  for(const t of [0,1]){
    const p=at(t)
    tube(stone,p.x,y+pole/2,z,.021,.034,pole,ink,7)
    tube(stone,p.x,p.y,z,.046,.046,.067,'#edaa3b',8)
  }
  const line=new T.CatmullRomCurve3(Array.from({length:9},(_,i)=>at(i/8)))
  shape(stone,new T.TubeGeometry(line,16,.011,5),ink,0,0,0)
  const flags=Array.from({length:7},(_,i)=>{
    const t=(i+1)/8,p=at(t),flag=group(root,p.x,p.y,z)
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute([-.087,0,0, .087,0,0, .022,-.213,0],3))
    geo.computeVertexNormals()
    const color=[tile,cream,'#ffb228',mint][i%4]
    shape(flag,geo,new T.MeshStandardMaterial({color,side:T.DoubleSide}),0,0,0)
    flag.rotation.z=side*.42*Math.cos(pi*t)
    return flag
  })
  return time=>flags.forEach((flag,i)=>flag.rotation.x=-.32+.42*Math.sin(time*3.7+i*.83))
}

// Inlaid stones stay flush with the book surface, away from the route markers.
export function paving(root,side){
  const stones=group(root)
  for(let row=0;row<7;row++){
    for(let i=0;i<12;i++){
      const x=(i-5.5)*.39+.09*(row%2),z=1.78-row*.278
      const k=(i*17+row*31+i*row*3)%19
      if(k<7||Math.abs(x)<1.71&&z<1.32&&z>.21)continue
      box(stones,x,.001,z,.369,.005,.256,['#e8d2b0','#f4e3c4','#e6ceaa'][k%3])
    }
  }
  for(let i=0;i<13;i++)
    box(stones,(i-6)*.38,.005,1.925,.371,.022,.13,i%2?'#f5e4c2':'#dfc49b')
  const x=side*1.52
  for(const h of [.224,.396])box(stones,x,h,1.812,.65,.027,.029,ink)
  for(const dx of [-.34,0,.34])tube(stones,x+dx,.222,1.812,.022,.026,.44,ink,7)
  batch(stones)
}
