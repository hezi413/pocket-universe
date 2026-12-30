// Small mechanisms belong to the measured object. Nothing here changes its
// footprint, and switching effects never moves a collider or the player.
import {group,box,tube,ring,orb,gem,beam,halo,bake,random,pi,tau,brass,ink,light} from './art-forms.js'
const cyan='#79f9ff',rose='#fd7786',jade='#45c09c'
const many=(n,fn)=>Array.from({length:n},(_,i)=>fn(i))
function orbit(root){
  const sat=group(root), star=gem(sat,0,.39,0,.22,'#ffcc58',true)
  halo(sat,0,.39,0,1.2,brass)
  for(const s of [-1,1]){
    const frame=group(sat,0,.4,0)
    frame.rotation.z=s*.37
    ring(frame,0,0,0,s>0?.69:.94,.016,brass).rotation.x=pi/2
    orb(frame,s>0?.69:-.94,0,0,.11,s>0?rose:cyan)
  }
  return (t,on)=>{sat.rotation.y=t*(on?1.65:.36);star.rotation.z=t}
}
function spring(root){
  const drops=many(18,i=>orb(root,0,0,0,.098,i%4?cyan:'#e3fffb',i%3===0))
  return (t,on)=>{
    drops.forEach((p,i)=>{
      const a=i*2.4,u=(t*.82+i/18)%1,r=(.48+i%3*.26)*u
      p.position.set(Math.cos(a)*r,4*u*(1-u)*(on?1.6:.75)+.08,Math.sin(a)*r)
      p.scale.set(.72,1.2+Math.abs(u-.5),.72).multiplyScalar(Math.sin(pi*u)**.48)
    })
  }
}
function garden(root){
  const flowers=many(7,i=>{
    const a=i*2.4,x=Math.cos(a),z=Math.sin(a),r=i?.18+i*.107:0
    const plant=group(root,x*r,0,z*r)
    const h=i?.38+(i%3)*.17:1.04
    beam(plant,[0,0,0],[0,h,0],.025,jade)
    const head=group(plant,0,h,0)
    for(let j=0;j<5;j++){
      const b=j*tau/5
      orb(head,.155*Math.sin(b),.155*Math.cos(b),0,.102,i%3===0?rose:i%3===1?light:'#b58dfe').scale.z=.46
    }
    orb(head,0,0,.03,.11,'#ffbf41')
    head.rotation.set(-.46,x*.86,0)
    orb(plant,.093,h*.44,0,.093,jade).scale.set(1.86,.58,.6)
    return bake(plant)
  })
  return (t,on)=>flowers.forEach((g,i)=>{g.rotation.z=Math.sin(t*1.9+i)*.15;g.scale.y=on?1:.76})
}
function kites(root){
  const birds=many(4,i=>{
    const g=group(root)
    const wings=[-1,1].map(side=>{
      const wing=group(g)
      const fold=tube(wing,side*.16,0,0,0,.133,.45,i%2?light:'#fff9fd',3)
      fold.rotation.z=-pi/2*side
      return wing
    })
    gem(g,0,0,0,.138,i%2?rose:brass).scale.set(.57,.62,1.8)
    return {g,wings}
  })
  return (t,on)=>birds.forEach(({g,wings},i)=>{
    const a=t*.93+i*1.57,r=(.65+i*.14)*(on?1.24:1)
    g.position.set(r*Math.cos(a),.38+.22*i+Math.sin(t*2+i)*.13,r*Math.sin(a))
    g.rotation.y=-a
    wings.forEach((w,j)=>w.rotation.z=(j?1:-1)*(.24+Math.sin(t*7+i)*.53))
  })
}
function pulse(root){
  const rings=many(4,i=>{
    const o=ring(root,0,0,0,1,.029,i%2?cyan:'#fff5bf',true)
    o.rotation.x=pi/2
    return o
  })
  return t=>rings.forEach((o,i)=>{
    const u=(i/4+t*.62)%1
    o.position.y=.08+u
    o.scale.set(.22+u*.8,.22+u*.8,Math.max(.02,1-u))
  })
}
function city(root,rand,item){
  if(['calculator','laptop','phone','monitor'].includes(item.object)){
    // An equalizer of luminous high-rises on electronic displays.
    const blocks=many(7,i=>{
      const g=group(root,(i-3)*.28,0,i%2*.29)
      const h=2+Math.round(4*rand())
      box(g,0,h*.12,0,.25,h*.24,.24,i%2?'#456eb1':ink,.022)
      for(let j=0;j<h;j++)box(g,0,.113+j*.24,.126,.177,.079,.02,j%2?cyan:light,0,true)
      box(g,0,h*.24,0,.26,.034,.25,cyan,0,true)
      return bake(g)
    })
    return (t,on)=>blocks.forEach((o,i)=>o.scale.y=on ? .8+.36*Math.sin(t*5+i) : .66)
  }
  if(['box','book','tissue'].includes(item.object)){
    // The corners of the object become the four turrets of a paper fort.
    const fort=group(root)
    for(const side of [-1,1]){
      box(fort,0,.195,.41*side,1.34,.39,.15,'#f5be72',.03)
      box(fort,.67*side,.195,0,.15,.39,.83,'#f5be72',.03)
      for(const z of [-.41,.41]){
        tube(fort,.67*side,.32,z,.212,.212,.64,'#fff3c7',8)
        tube(fort,.67*side,.84,z,0,.281,.47,side>0?rose:'#459eb1',8)
        box(fort,.67*side,.442,z+.21,.075,.137,.013,ink)
      }
    }
    box(fort,0,.16,.486,.29,.32,.025,'#853950',.016)
    tube(fort,0,.565,0,.303,.344,1.13,'#fce7b7',8)
    tube(fort,0,1.41,0,0,.391,.6,'#6768d6',8)
    orb(fort,0,1.73,0,.077,light,true)
    bake(fort)
    return (t,on)=>{fort.scale.y=on?1+.052*Math.sin(t*2):.74}
  }
  const units=many(9,i=>{
    const tower=group(root,(i%3-1)*.61,0,(Math.floor(i/3)-1)*.46)
    const n=1+Math.floor(3*rand())+(i===4?2:0)
    box(tower,0,.133*n,0,.46,n*.266,.36,[ink,'#6b6299','#3c839a'][i%3],.026)
    for(let j=0;j<n;j++){
      for(const x of [-.113,.113])box(tower,x,.13+.26*j,.184,.11,.119,.015,rand()>.35?light:cyan,0,true)
    }
    const y=n*.266
    tube(tower,0,y+.113,0,0,.365,.27,i%3===0?rose:brass,4).rotation.y=pi/4
    if(i===4){
      beam(tower,[0,y,0],[0,y+.58,0],.022,brass)
      orb(tower,0,y+.58,0,.08,light,true)
    }
    return bake(tower)
  })
  return (t,on)=>units.forEach((o,i)=>o.scale.y=on?1+.11*Math.sin(t*2+i):.8)
}
function lantern(root){
  const lamps=many(5,i=>{
    const o=group(root)
    tube(o,0,0,0,.136,.18,.34,i%2?'#ff9d65':light,8,true)
    ring(o,0,-.17,0,.18,.026,brass).rotation.x=pi/2
    halo(o,0,0,0,.82,brass,.72)
    return o
  })
  return (t,on)=>lamps.forEach((o,i)=>{
    const u=(i/5+t*.22)%1,a=i*2.4+t
    o.position.set(Math.cos(a)*.61,u*(on?2.35:1.47),Math.sin(a)*.51)
    o.scale.setScalar(Math.sin(pi*u)**.45)
  })
}
function fireflies(root,rand){
  const swarm=many(12,i=>{
    const o=group(root),c=i%2?cyan:light
    orb(o,0,0,0,.048,c,true)
    halo(o,0,0,0,.52,c,.62)
    return {o,phase:rand()*tau}
  })
  return t=>swarm.forEach(({o,phase},i)=>{
    const a=t*.84+phase,r=.41+Math.sin(i)*.38
    o.position.set(r*Math.cos(a),.6+.45*Math.sin(a*1.6+i),r*Math.sin(a))
  })
}

export function enchant(body,item,spec){
  const g=group(body,0,item.h,0)
  const rand=random(spec.seed+Number(item.id.slice(4))*176)
  const play=({spring,orbit,kites,pulse,city,garden,lantern,fireflies})[item.spell](g,rand,item)
  const size=Math.min(1.37,Math.max(.57,Math.sqrt(item.w*item.d)*.41))
  if(['keyboard','calculator','book','phone'].includes(item.object))g.position.z=-item.d*.28
  const signal=halo(body,0,item.h+.15,0,size*2,cyan,.38)
  const update=body.userData.update
  let grow=0,last=0
  body.userData.update=s=>{
    update?.(s)
    const on=s.active.has(item.id)
    grow+=Math.max(-.14,Math.min(.14,(s.t-last)*4*(on?1:-1)))
    grow=Math.min(1,Math.max(0,grow));last=s.t
    const resting=['city','garden','orbit'].includes(item.spell)?.74:.43
    const scale=resting+(1.13-resting)*grow
    g.scale.setScalar(size*scale)
    signal.material.opacity=(.14+grow*.5)*(.87+.13*Math.cos(3*s.t))
    play(s.t,on)
  }
  return body
}
