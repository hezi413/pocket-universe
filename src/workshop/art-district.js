// A broad footprint is a neighbourhood around an intact, animated landmark.
// Its local +X and +Z align with the same box that blocks the walking route.
import {Box3} from 'three'
import {pi,ink,brass,light,both,tint,group,box,tube,gem,beam,ring,bake,random} from './art-forms.js'

const pearl='#fff0ca',ocean='#18527e',lagoon='#49e9ed',clay='#c05839',rockGreen='#278f7c'
const limit=(x,lo,hi)=>Math.min(hi,Math.max(lo,x))

// All segments have real height. In particular the last course is the
// floor for the original model and for the smaller flanking structures.
function courses(p,w,d,y,layers){
  let bottom=0
  for(const [fraction,scale,color] of layers){
    const thickness=y*fraction
    box(p,0,bottom+thickness/2,0,w*scale,thickness,d*scale,color,
      Math.min(w*.057,d*.09,thickness*.42))
    bottom+=thickness
  }
}

function city({p:foundation,buildings,w,d,h,deck,c,accent,rng,reserve,kind}){
  const dark=kind==='calculator'||kind==='phone'
  const base=tint(c,ink,dark ? .56 : .72)
  const stone=tint(c,dark?'#63779a':pearl,dark ? .3 : .38)
  const tile=tint(accent,dark?'#29599c':'#167e9a',.83)
  courses(foundation,w,d,deck,[[.52,1,base],[.13,.99,brass],[.35,.96,tint(base,ink,.72)]])
  const p=group(buildings,0,-deck,0)
  const nx=limit(Math.round(w/.68),3,11),nz=limit(Math.round(d/.68),2,5)
  const dx=w*.89/nx,dz=d*.86/nz,unit=Math.min(dx,dz)
  for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){
    const x=(i-(nx-1)/2)*dx,z=(j-(nz-1)/2)*dz
    if(Math.abs(x)<reserve+.37*dx&&Math.abs(z)<reserve+.37*dz)continue
    const edge=i===0||i===nx-1
    const tower=edge&&j===0
    const bh=Math.min(unit*1.92,h-deck)*(.18+rng()*.21+.22*(1-j/(nz-1))+(tower ? .21 : 0))
    const cap=Math.min(unit*.105,bh*.23,(h-deck-bh)*.24)
    const roof=tower?clay:((i+2*j)%5===0?tile:tint(stone,pearl,rng()*.24))
    const front=z+.39*dz
    box(p,x,deck+bh*.5,z,dx*.78,bh,dz*.78,tint(base,stone,.1+rng()*.28))
    box(p,x,deck+bh,z,dx*.88,cap,dz*.88,roof)
    for(const sign of both){
      box(p,x+sign*.155*dx,deck+.55*bh,front,dx*.13,bh*.37,.016,light,0,true)
    }
    if(tower||((j+i*2)%4===1&&!dark)){
      const peak=tower?3.3:2.6
      tube(p,x,deck+bh+cap*(.5+peak/2),z,unit*.035,unit*.62,cap*peak,tower?clay:tile,4).rotation.y=pi/4
      gem(p,x,deck+bh+cap*(peak+.5),z,cap*.46,brass)
    }else if((i+j)%3===0){
      box(p,x,deck+bh+cap*.55,z,unit*.33,.012,unit*.33,brass).rotation.y=pi/4
    }
  }
  // A foreshortened keyboard can be nearly square. If its centre covers
  // every ordinary tile, keep the four corner houses at a smaller footprint.
  if(!p.children.length){
    const u=Math.min(w,d)*.115
    for(const a of both)for(const b of both){
      const x=a*w*.39,z=b*d*.39,bh=Math.min((h-deck)*.48,u*1.38)
      box(p,x,deck+bh/2,z,u,bh,u,stone)
      box(p,x,deck+bh,z,u*1.12,bh*.14,u*1.12,b<0?clay:tile)
      for(const s of both)box(p,x+s*u*.19,deck+bh*.51,z+u*.503,u*.16,bh*.45,u*.04,light,0,true)
    }
  }
}

// Behind the central instrument, a row of stargazing chapels follows the
// width of the screen. Their pointed cupolas carry a glowing constellation.
function skywall({p:foundation,buildings,w,d,h,deck,c,accent,reserve}){
  const wall=tint(c,ink,.68),tile=tint(accent,ocean,.65)
  courses(foundation,w,d,deck,[[.49,1,wall],[.16,.99,brass],[.35,.96,tile]])
  const p=group(buildings,0,-deck,0)
  const span=w*.456-reserve
  if(span<=0)return
  const n=limit(Math.round(span/.74),1,7),pitch=span/n
  const r=Math.min(pitch*.42,d*.29,(h-deck)*.22)
  for(const s of both){
    let previous
    for(let j=0;j<n;j++){
      const t=(j+.5)/n
      const x=s*(reserve+pitch*(j+.5)),z=(t*t*.31-.12)*d
      const height=(h-deck)*(.23+.25*t+(j%2)*.12)
      const dome=deck+height
      tube(p,x,deck+height*.5,z,r*.91,r*.91,height,wall,8)
      for(const u of [.1,.82])tube(p,x,deck+height*u,z,r*.98,r*.98,.123*r,brass,8)
      tube(p,x,dome,z,r,r,.19*r,brass,8)
      tube(p,x,dome+.5*r,z,.05*r,.96*r,r,tile,8)
      const tip=[x,dome+1.44*r,z]
      beam(p,[x,dome,z],tip,.047*r,brass)
      gem(p,...tip,r*.25,light,true).scale.y=1.34
      if(previous)beam(p,previous,tip,.035*r,lagoon,5,true)
      previous=tip
      for(const k of [-1,0,1]){
        const pane=group(p,x,deck+.55*height,z)
        pane.rotation.y=(k+.5)*pi/4
        box(pane,0,-height*.07,.85*r,r*.29,height*.47,r*.06,lagoon,0,true)
      }
    }
    const x=s*(reserve+pitch*(n-.5)),y=deck+.25*(h-deck),z=d*.314
    const radius=Math.min(r*.78,d*.127,y*.64)
    ring(p,x,y,z,radius,radius*.105,brass)
    gem(p,x,y,z,radius*.46,lagoon,true)
    if(d*.25>r){
      box(p,s*w*.224,deck*.54,d*.394,w*.39,deck*.94,d*.036,brass)
      for(let j=0;j<n;j++){
        const a=s*(reserve+pitch*(j+.5))
        gem(p,a,deck*1.07,d*.394,r*.24,lagoon,true)
      }
    }
  }
}

// The long silhouette stays continuous along its length. A narrow aqueduct
// threads the individual spans, with a little watch light at each end.
function conduit({p,w,d,h,deck,c,accent,reserve}){
  const rock=tint(c,clay,.29),gold=tint(c,brass,.54)
  const stream=tint(accent,'#009ecf',.94)
  const n=limit(Math.round(w/d*1.65),3,13),dx=w/(n+.93)
  box(p,0,deck*.08,0,w*.985,deck*.16,d,rock,Math.min(deck*.05,d*.04))
  box(p,0,deck*.81,0,w,deck*.2,d*.84,gold)
  for(const s of both)box(p,0,deck*.92,s*d*.345,w,deck*.16,d*.16,gold)
  box(p,0,deck*.93,0,w*.95,deck*.1,d*.49,stream,0,true)
  for(let j=0;j<=n;j++){
    const x=(j-n/2)*dx
    box(p,x,deck*.42,0,dx*.29,deck*.64,d*.69,rock)
    box(p,x,deck*.61,0,dx*.52,deck*.21,d*.765,gold)
    box(p,x,deck*.24,0,dx*.49,deck*.18,d*.82,pearl)
    if((j&&j<n)||Math.abs(x)<reserve)continue
    const u=Math.min(dx*.42,d*.32,(h-deck)*.2)
    tube(p,x,deck+u*.65,0,u*.69,u,u*1.4,rock,8)
    tube(p,x,deck+u*1.64,0,.71*u,.71*u,.66*u,light,8,true)
    tube(p,x,deck+u*2.31,0,.06*u,.94*u,u,gold,6)
  }
}

function terraces({p,w,d,deck,h,c,accent,rng,reserve,kind}){
  const paper=kind==='tissue'||kind==='book'
  const stone=tint(c,paper?'#ed9747':ink,.49)
  const rim=paper?pearl:tint(accent,brass,.39)
  const grass=tint(c,paper?'#79ba64':'#429999',.77)
  courses(p,w,d,deck,[[.26,.97,stone],[.09,1,rim],[.23,.94,c],[.09,.91,rim],[.23,.86,stone],[.10,.83,grass]])
  const base=Math.min(w,d,h-deck)
  for(const s of both)for(const k of both){
    const x=w*s*.31,z=d*k*.31
    const r=base*(.082+.032*rng())
    if(Math.hypot(x,z)<reserve+r)continue
    const y=deck+r*.57
    gem(p,x,y,z,r,tint(rockGreen,grass,.43)).scale.set(1,.85,1.2)
    gem(p,x+r*.4,y+r*.69,z-r*.43,r*.79,grass)
    if(k<0||s>0){
      const height=r*(1.58+rng()*1.17)
      tube(p,x,deck+height*.69,z,r*.15,r*.26,height*1.3,'#905837',6)
      for(let i=0;i<2;i++)tube(p,x,deck+height*(1.14+.34*i),z,.04*r,r*(1.12-.34*i),height*.87,i?'#62baa1':'#098477',7)
    }
    for(const i of both)gem(p,x+i*r*.62,y+r*.49,z+r*.7,r*.34,i>0?rim:'#fc8355')
  }
  for(let i=0;i<3;i++){
    const width=Math.min(.27*w,.56*d)
    box(p,0,deck*(.17+.32*i),d*(.475-.037*i),width,deck*.31,d*.05,rim)
  }
  const front=.4*d
  for(let i=0;i<5;i++){
    const z=front-i*.068*d
    if(z<=reserve)break
    const x=Math.sin(i*.86)*.046*w
    tube(p,x,deck+.004,z,base*.059,base*.064,.016,pearl,6).scale.x=1.24
  }
  if(paper){
    // Two little paper sails fold over the lip of the terraces.
    for(const sign of both){
      const sail=group(p,sign*.274*w,deck+.13*base,.19*d)
      if(Math.hypot(sail.position.x,sail.position.z)<reserve+.107*base)continue
      for(const wing of both){
        const tip=gem(sail,wing*.059*base,.035*base,0,.096*base,pearl)
        tip.rotation.z=wing*.59
        tip.scale.set(1,.22,.54)
      }
    }
  }
}

function plinth(p,y,top,r,c){
  const h=top-y
  tube(p,0,y+h*.5,0,r,r,h,tint(c,ink,.68),8).rotation.y=pi/8
  tube(p,0,top-h*.07,0,r*1.05,r*1.05,h*.14,brass,8).rotation.y=pi/8
  if(h<r*.35)return
  tube(p,0,y+h*.09,0,r*1.04,r*1.04,h*.18,tint(c,ink,.43),8).rotation.y=pi/8
  for(let i=0;i<8;i++){
    const face=group(p,0,y,0)
    face.rotation.y=i*pi/4
    const door=i%4===0
    const span=(door ? .44 : .26)*r
    box(face,0,h*.50,r*.919,span,h*.53,r*.04,brass)
    box(face,0,h*.47,r*.95,span*.62,h*.48,r*.026,door?ocean:lagoon,0,!door)
    if(door)gem(face,0,h*.69,r*.966,Math.min(r,h)*.105,light,true)
  }
}

// Exclude additive glow, contact shadows and eruption particles when finding
// the original solid's size. Fit uniformly so wheels and orbits stay round.
export function dimensions(core){
  const bounds=new Box3(),current=new Box3()
  core.updateMatrixWorld(true)
  core.traverse(m=>{
    if(!m.isMesh||m.material.transparent||m.isInstancedMesh)return
    if(!m.geometry.boundingBox)m.geometry.computeBoundingBox()
    bounds.union(current.copy(m.geometry.boundingBox).applyMatrix4(m.matrixWorld))
  })
  if(bounds.isEmpty())return {height:1,radius:1}
  const {min,max}=bounds
  return {height:Math.max(.001,max.y),radius:Math.max(.001,-min.x,max.x,-min.z,max.z)}
}

export function district(item,spec,core){
  const root=group(),p=group(root)
  const kind=item.sourceKind
  const long=['pen','tube','clip','eraser'].includes(kind)
  const type=long?conduit:kind==='monitor'?skywall:
    ['keyboard','calculator','phone','laptop'].includes(kind)?city:terraces
  const {w,d,h}=item,short=Math.min(w,d)
  const deck=Math.min(short*.47,h*(type===terraces ? .31 : type===conduit ? .28 : .13))
  const {height,radius:visible}=dimensions(core)
  // A rotating custom assembly sweeps its full source radius over time.
  const radius=item.kind==='sculpt'?Math.max(visible,item.r):visible
  const compact=type===city&&Math.max(w,d)<short*1.55
  const scale=Math.min(short*(compact?.313:.432)/radius,(h-deck)/height)
  core.scale.multiplyScalar(scale)
  const reserve=radius*scale
  const base=h-scale*height
  const c=item.color||'#6682bc',accent=item.accent||pearl
  const rng=random((spec.seed||0)+Math.round(w*311+d*197))
  const swap=(long||type===skywall)&&d>w
  if(swap)p.rotation.y=pi/2
  // Bake the surrounding houses relative to the top of the deck. They keep
  // their footprint and windows when height changes, independently of the core.
  const buildings=(type===city||type===skywall)&&group(root,0,deck,0)
  type({p,buildings,w:swap?d:w,d:swap?w:d,h,deck,c,accent,reserve,rng,kind})
  if(buildings){
    buildings.name='district-houses'
    buildings.userData.part='houses'
    buildings.rotation.y=p.rotation.y
    bake(buildings)
  }
  if(base>deck+.001)plinth(p,deck,base,reserve,c)
  bake(p)
  core.position.y+=base
  root.add(core)
  if(core.userData.update)root.userData.update=s=>core.userData.update(s)
  return root
}
