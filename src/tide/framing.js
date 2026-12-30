import {clamp,lerp,mix} from './map.js'
import {position} from './sim.js'
import {settled} from './transition.js'

// The orthographic camera has no yaw. Fit the route in screen space so
// height and depth share the vertical allowance between the HUD and footer.
const cos=Math.cos(settled.tilt),sin=Math.sin(settled.tilt)
const up=p=>p.y*cos-p.z*sin
function fit(points,ar,room,minH,padding){
  const xs=points.map(p=>p.x),ys=points.map(up)
  const l=Math.min(...xs),r=Math.max(...xs),b=Math.min(...ys),t=Math.max(...ys)
  return {x:(l+r)/2,y:((b+t)/2+.48)/cos,z:0,
    h:Math.max(minH,(r-l+padding)/ar,(t-b+padding)/room)}
}

// Treat consecutive jumps as one shot. Use the committed legs even when
// a platform is moved during flight and the next plan is still pending.
function jumpShot(legs,i,progress,ar,room,h){
  let first=i,last=i
  while(legs[first-1]?.kind==='jump')first--
  while(legs[last+1]?.kind==='jump')last++
  const points=[legs[first].a]
  for(let j=first;j<=last;j++){
    const e=legs[j]
    const peak=e.duration/2+(up(e.b)-up(e.a))/(cos*e.g*e.duration)
    points.push(position(e,clamp(peak,0,e.duration)),e.b)
  }
  const shot=fit(points,ar,room,h,3.1)
  // Lead the flight a little, keeping the destination in the same shot.
  const focus=mix(legs[i].a,legs[i].b,clamp(progress+.16,0,1))
  shot.x=lerp(shot.x,focus.x,.24)
  return shot
}

function blend(shot,other,weight){
  for(const key of ['x','y','z','h'])shot[key]=lerp(shot[key],other[key],weight)
}

export function framing(s,ui,width,height){
  const ar=width/height
  const home=ui.home
  const top=home?.249:ar<1?Math.min(.45,.14+130/height):height<530?83/height:height<631?108/height:145/height
  const bottom=home?(ar<1?.23:.19):Math.min(.31,(height<530?74:height<631?98:149)/height)
  const room=Math.max(.27,1-top-bottom)
  const off=(1+top-bottom)*.5
  const full=Math.max((home?21.8:17.5)/ar,8.74/room)
  const wide={x:0,y:.35,z:0,h:full,off}
  if(!ui.follow||home||ui.draw||ui.filter||ui.birth||s.fall||!s.plan?.chosen)return wide
  const p=s.pos
  const {chosen,options,start}=s.plan,legs=chosen.legs
  const i=s.active?.i,leg=legs[i]
  const h=Math.max(5.8/ar,4.5/room)
  let shot={x:p.x,y:Math.max(p.y,s.water)+.45,z:p.z,h}
  const jump=leg?.kind==='jump'?i:
    leg&&legs[i+1]?.kind==='jump'&&leg.duration-s.active.t<.78?i+1:null
  if(jump!==null){
    const progress=jump===i?s.active.t/leg.duration:0
    shot=jumpShot(legs,jump,progress,ar,room,h)
  }
  else if(leg){
    const lead=Math.min(.64,leg.len*(1-s.active.t/leg.duration))
    shot.x+=lead*Math.sin(s.dir)
    shot.z+=lead*Math.cos(s.dir)
  }
  const previous=leg?i-1:legs.length-1
  const landed=leg?s.active.t:s.clock-start-chosen.cost
  if(legs[previous]?.kind==='jump'&&jump===null&&landed<.65){
    const t=clamp(landed/.65,0,1)
    blend(shot,jumpShot(legs,previous,1,ar,room,h),1-t*t*(3-2*t))
  }
  // Hold while comparing routes, then ease into the chosen path before
  // takeoff. Simulation time keeps the cue in sync with pause and slow-mo.
  if(leg&&leg.kind!=='jump'&&s.job==='safe'&&options.length>1){
    const remaining=Math.max(start+1.35,ui.slowUntil||0)-s.clock
    const weight=clamp(Math.min(remaining,jump===null?Infinity:leg.duration-s.active.t)/.7,0,1)
    if(weight>0){
      const points=[p]
      for(const route of options){
        if(route.ok)for(const e of route.legs)points.push(e.b)
        else if(route.risk)points.push(route.risk)
      }
      const overview=fit(points,ar,room,h*1.24,3.6)
      blend(shot,overview,weight)
    }
  }
  return {...shot,h:Math.min(full,shot.h),off}
}

// Use wall time for damping so toggling follow also works while paused.
// Pull out promptly on danger, but give the landing room to settle.
export function easeFrame(previous,target,dt){
  if(!previous)return target
  const frame={...target}
  for(const key of ['x','y','z','h']){
    const speed=key==='h'?(target.h>previous.h?8:3.6):5.5
    frame[key]=lerp(previous[key],target[key],1-Math.exp(-speed*dt))
  }
  return frame
}
