// Sizes in the photo plane and in the world differ along the depth axis.
// Undo the overview camera's foreshortening before rotating a footprint.
import {clamp} from './values.js'

export const photoTilt=.925
const depth=Math.sin(photoTilt),vertical=Math.cos(photoTilt)
const narrow=new Set(['pen','tube','clip'])
const flats=new Set(['keyboard','calculator','book','tissue','box','laptop','eraser','phone','mouse'])
const standing=new Set(['bottle','mug','jar','plant','figure','speaker','lamp','clock'])

// An axis-aligned detection enclosing a spun rectangle has sides
// C*w + S*d and S*w + C*d. Around 45 degrees the difference is ill
// conditioned, so give the object's typical ratio more weight there.
function fitRectangle(width,deep,yaw,prior,slender){
  const c=Math.abs(Math.cos(yaw)),s=Math.abs(Math.sin(yaw))
  const sum=(width+deep)/(c+s),k=(c-s)/(c+s)
  const confidence=slender ? .038 : .008+.095*Math.pow(1-Math.abs(k),3)
  const skew=(width-deep)/(width+deep)
  const guess=(prior-1)/(prior+1)
  const q=clamp((k*skew+confidence*guess)/(k*k+confidence),slender ? .49 : -.81,slender ? .89 : .81)
  return [sum*(1+q)*.5,sum*(1-q)*.5]
}

export function proportions(o,frame,sourceYaw=o.yaw){
  const [l,t,r,b]=o.bbox
  const width=frame.w*(r-l)/1000,deep=frame.d*(b-t)/1000
  const kind=o.object,screen=kind==='monitor',slender=narrow.has(kind)
  const bar=kind==='bottle'&&width>2*deep
  const box=flats.has(kind)||slender||screen||bar||
    (!standing.has(kind)&&Math.max(width/deep,deep/width)>1.35)
  // Respect a supplied tilt even when the older desk renderer inferred a
  // quarter turn for the default model. Vertical pens often arrive at 0°.
  const angle=slender&&deep>2*width&&Math.abs(sourceYaw)<.35 ? sourceYaw-Math.PI/2 : sourceYaw
  const yaw=box?Math.atan2(Math.sin(angle)/depth,Math.cos(angle)):angle
  let w,d,h
  if(screen){
    // The screen occupies vertical space, not a full rectangle of ground.
    w=clamp(width*.92,1.35,14.5)
    d=clamp(Math.min(w*.22,deep*.57),.77,2.64)
    h=clamp((deep*depth-.55*d*depth)/vertical,Math.min(w*.28,3.8),Math.min(w*.76,5.8))
  }else if(box){
    const [a,b]=fitRectangle(width,deep,yaw,bar?4:Math.max(o.w/o.d,o.d/o.w),slender||bar)
    const scale=Math.min(.9,12/Math.max(a,b),7.2/Math.min(a,b))
    w=Math.max(a*scale,.44)
    d=Math.max(b*scale,.4)
    // Give thin objects a low skyline and leave a little relief on flat books.
    const short=Math.min(w,d),long=Math.max(w,d)
    h=clamp(short*.54+long*.18,.68,slender?1.46:3.5)
  }else{
    const diameter=clamp(width*.85,.59,kind==='bottle'?4.5:3.55)
    w=d=diameter
    const rising=(deep*depth-diameter*depth*.6)/vertical
    const cap=kind==='bottle'?15.6:kind==='jar'?3.3:5.5
    h=clamp(rising,Math.max(.9,w*.94),Math.min(cap,w*4.05))
  }
  return {box,round:!box,w,d,h,yaw,sourceYaw,r:box?Math.min(w,d)*.43:w/2}
}

export function resized(o,k){
  const {box,round,w,d,h,r,yaw}=o
  return {box,round,w:w*k,d:d*k,h:h===undefined?undefined:h*k,r:r*k,yaw}
}

// A convex cliff must contain every corner of an oriented district plus
// the walkable rim. Project the footprint onto each shore's inward normal.
export function fitsShore(land,o,margin){
  const c=Math.cos(o.yaw),s=Math.sin(o.yaw)
  return land.outline.every(([x,z],i,pts)=>{
    const next=pts[(i+1)%pts.length]
    const u=z-next[1],v=next[0]-x,len=Math.hypot(u,v)
    const extent=o.box?(Math.abs(c*u-s*v)*o.w+Math.abs(s*u+c*v)*o.d)*.5:o.r*len
    return u*(o.x-x)+v*(o.z-z)>=margin*len+extent
  })
}
