import {clamp,mix} from './map.js'
import {position} from './sim.js'

// Keep the whole jump in view, including its peak under reduced gravity.
// Track the current leg even if the player moves the destination mid-flight.
export function framing(s,ui,width,height){
  const ar=width/height
  const home=ui.home
  const top=home?.249:ar<1?Math.min(.45,.14+130/height):height<530?83/height:height<631?108/height:145/height
  const bottom=home?(ar<1?.23:.19):Math.min(.31,(height<530?74:height<631?98:149)/height)
  const room=Math.max(.27,1-top-bottom)
  const off=(1+top-bottom)*.5
  const full=Math.max(17.5/ar,8.74/room)
  if(!ui.follow||home||ui.draw||ui.filter)return {x:0,y:.35,z:0,h:full,off}
  const p=s.pos
  const legs=s.plan?.chosen?.legs
  const leg=legs?.[s.active?.i]
  const next=legs?.[s.active?.i+1]
  const jump=s.flight || (leg?.kind==='jump'?leg:
    next?.kind==='jump'&&leg.duration-s.active.t<.78?next:null)
  let focus={...p,y:Math.max(p.y,s.water)+.45}
  let h=Math.max(5.8/ar,4.5/room)
  if(jump){
    const peak=position(jump,clamp(5.5/jump.g,0,jump.duration))
    const a=jump.a,b=jump.b
    focus=mix(a,b,.5)
    const rise=peak.y-Math.min(a.y,b.y)
    focus.y=Math.min(a.y,b.y)+rise*.5+.64
    h=Math.max(h,(Math.abs(a.x-b.x)+3.1)/ar,(rise+Math.abs(a.z-b.z)*.62+2.9)/room)
  }else if(leg){
    focus.x+=.64*Math.sin(s.dir)
    focus.z+=.64*Math.cos(s.dir)
  }
  return {...focus,h:Math.min(full,h),off}
}
