import * as T from 'three'
import {pi, both, ink, brass, light, tint, group, place, part, box, tube, orb, gem, stripe, bake} from './art-forms.js'
import {land,prop} from './art-places.js'
import {link,rail,vehicle} from './art-transit.js'
import {atmosphere} from './art-sea.js'

const ivory='#fff5dc', red='#e95335'
function headFor(p,kind,color) {
  if(kind==='robot'){
    box(p,0,0,0,.585,.424,.434,ivory,.122)
    box(p,0,-.015,.149,.517,.329,.204,ink,.101)
    tube(p,0,.248,0,.014,.017,.156,ink)
    orb(p,0,.331,0,.048,brass,true)
    for(const s of both){
      tube(p,.288*s,0,0,.102,.102,.053,color).rotation.z=pi*.5
      box(p,.096*s,-.016,.26,.049,.108,.023,'#8fffef',.018,true)
    }
    stripe(p,[[-.035,-.068,.259],[0,-.088,.259],[.035,-.068,.259]],.009,light,true)
    return
  }
  const rabbit=kind==='rabbit', fox=kind==='fox'
  orb(p,0,0,0,.273,color).scale.set(1,.871,.922)
  for(const s of both){
    const ear=group(p,.162*s,.126,0)
    ear.rotation.z=-s*(rabbit?.189:.345)
    if(rabbit) {
      ear.position.x=.105*s
      orb(ear,0,.118,0,.081,color).scale.y=2.059
      orb(ear,0,.135,.038,.049,'#ffaca1').scale.y=2.062
    }else{
      tube(ear,0,.083,0,.019,.13,.244,color,7)
      tube(ear,0,.075,.045,.015,.079,.179,fox?ink:'#ff9b90',7)
    }
    if(fox)gem(p,.179*s,-.087,.045,.123,color).scale.set(1.3,.778,1.21)
    orb(p,.093*s,-.091,.141,.124,ivory).scale.set(1.113,.921,.95)
    orb(p,.111*s,.015,.23,.035,ink).scale.y=1.388
    orb(p,.11*s,.032,.256,.012,light,true)
    orb(p,.182*s,-.046,.196,.034,'#ff997a').scale.y=.533
  }
  orb(p,0,-.052,.264,.039,rabbit?'#ec907d':ink)
}

function actor({kind,color,portrait}){
  const g=group(),root=group(g,0,.4,0),body=group(root),face=group(root,0,.275,.02)
  const cap=kind==='robot'?ivory:color
  box(body,0,-.043,0,.309,.327,.259,cap,.09)
  box(body,0,-.052,.009,.244,.284,.278,ivory,.085)
  box(body,0,-.052,-.133,.285,.251,.112,ink,.048)
  box(body,0,.078,0,.348,.076,.315,red,.033)
  box(body,.113,.039,-.153,.075,.071,.235,red,.024).rotation.y=.238
  orb(body,0,.062,.16,.036,brass)
  bake(body)
  if(portrait && typeof document!=='undefined'){
    // This texture is optional and local. Never fetch arbitrary URLs from a world.
    const jpeg=portrait.replace(/^data:image\/jpeg;base64,/,'')
    if(jpeg.length<=1500000 && /^\/9j\/[A-Za-z0-9+/]+=*$/.test(jpeg)){
      const tex=new T.TextureLoader().load('data:image/jpeg;base64,'+jpeg)
      tex.colorSpace=T.SRGBColorSpace
      const picture=place(body,new T.Mesh(new T.PlaneGeometry(.229,.187),new T.MeshBasicMaterial({map:tex})),0,-.052,-.191)
      picture.rotation.y=pi
    }
  }
  headFor(face,kind,color)
  bake(face)
  const limbs=both.map(side=>{
    const leg=group(root,.086*side,-.175,0)
    box(leg,0,-.108,.022,.138,.198,.179,kind==='robot'?ink:color,.05)
    box(leg,0,-.159,.05,.144,.115,.193,cap,.055)
    bake(leg)
    const arm=group(root,.178*side,.017,0)
    orb(arm,0,-.09,0,.065,cap).scale.y=1.652
    orb(arm,0,-.176,0,.059,kind==='robot'?color:ivory)
    bake(arm)
    return {leg,arm,side}
  })
  g.userData.update=({actor:a,t})=>{
    const walk=a.walking?Math.sin(t*13):0
    root.position.y=.4+.031*Math.abs(walk)+.008*Math.sin(t*3.6)+(a.seated?.022:0)
    root.rotation.z=a.hit?Math.sin(12*t)*1.73:.047*walk
    face.rotation.z=a.working?.13*Math.sin(13*t):.03*Math.sin(t*3.1)
    face.rotation.y=a.walking?0:.211*Math.sin(t*2.368)
    for(const {leg,arm,side} of limbs){
      leg.rotation.x=a.seated?-1.23:side*walk*.73
      arm.rotation.x=a.working?-1.28+.4*Math.sin(18*t):a.seated?-.849:-side*walk*.844
      arm.rotation.z=side*(a.airborne?1.96:.212)
    }
  }
  return g
}

// Geometry is authored in local coordinates. The simulation owns the world
// transform. Rail and bridge span groups carry their own center and heading.
export function model(item,spec) {
  switch(item.type){
    case 'actor': {
      const player=actor({...spec.avatar,...item})
      player.scale.setScalar(spec.actorScale||1)
      return player
    }
    case 'vehicle': return vehicle({...spec.rail,...item})
    case 'land': return land(item,spec)
    case 'link': return link(item)
    case 'prop': return prop(item,spec)
    case 'rail': return rail(item)
    case 'atmosphere': return atmosphere(spec)
    case 'rock': {
      const g=group()
      gem(g,0,0,0,1,'#c23822')
      for(const s of both)gem(g,s*.48,.26,-s*.29,.454,'#ff9032',true)
      return bake(g)
    }
    default: throw new Error('未知美术对象 '+item.type)
  }
}
