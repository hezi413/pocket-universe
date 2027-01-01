const clamp = (x, min, max) => Math.max(min, Math.min(max, x))

// A projected district keeps r for the centerpiece. Its occupied ground is
// the entire oriented box. Old desk programs predate the explicit box flag.
export const isBox = o => o.box===true || (o.kind==='desk' && !o.round)

function rectDistance(x,z,w,d) {
  const dx=Math.abs(x)-w/2, dz=Math.abs(z)-d/2
  return Math.hypot(Math.max(dx,0),Math.max(dz,0))+Math.min(0,Math.max(dx,dz))
}

// Signed horizontal clearance in the same local frame as the Rapier body.
export function distanceToProp(p,o) {
  if(!isBox(o)) return Math.hypot(p.x-o.x,p.z-o.z)-(o.r||0)
  const c=Math.cos(o.yaw||0), s=Math.sin(o.yaw||0), x=p.x-o.x, z=p.z-o.z
  return rectDistance(x*c-z*s,x*s+z*c,o.w,o.d)
}

// Support radii against the two normals of a. For disjoint rectangles the
// Euclidean minimum always includes a corner, even if the sides are parallel.
function boxGap(a,b,c,s,corners) {
  const ca=Math.cos(a.yaw||0),sa=Math.sin(a.yaw||0)
  const dx=b.x-a.x,dz=b.z-a.z,x=dx*ca-dz*sa,z=dx*sa+dz*ca
  const u=b.w*c/2,v=b.w*s/2,p=b.d*s/2,q=b.d*c/2
  if(!corners)return Math.max(Math.abs(x)-a.w/2-Math.abs(u)-Math.abs(p),
    Math.abs(z)-a.d/2-Math.abs(v)-Math.abs(q))
  return Math.min(
    rectDistance(x+u+p,z-v+q,a.w,a.d),rectDistance(x+u-p,z-v-q,a.w,a.d),
    rectDistance(x-u+p,z+v+q,a.w,a.d),rectDistance(x-u-p,z+v-q,a.w,a.d))
}

export function gapBetween(a,b) {
  if(!isBox(a))return distanceToProp(a,b)-(a.r||0)
  if(!isBox(b))return distanceToProp(b,a)-(b.r||0)
  const theta=(b.yaw||0)-(a.yaw||0),c=Math.cos(theta),s=Math.sin(theta)
  const gap=Math.max(boxGap(a,b,c,s,false),boxGap(b,a,c,-s,false))
  if(gap<=0)return gap
  return Math.min(boxGap(a,b,c,s,true),boxGap(b,a,c,-s,true))
}

// This measures to the centreline. Add the road half-width to the minimum
// clearance at the call site. Treat a finite segment as a zero-depth box.
export function gapToSegment(o,{a,b}) {
  const x=b.x-a.x,z=b.z-a.z,len=Math.hypot(x,z)
  if(!len)return distanceToProp(a,o)
  if(!isBox(o)){
    const t=clamp(((o.x-a.x)*x+(o.z-a.z)*z)/(len*len),0,1)
    return Math.hypot(o.x-a.x-x*t,o.z-a.z-z*t)-(o.r||0)
  }
  return gapBetween(o,{box:true,x:(a.x+b.x)/2,z:(a.z+b.z)/2,w:len,d:0,yaw:-Math.atan2(z,x)})
}

// A straight approach should land opposite the walker, even if many points
// along a long edge take the same number of diagonal grid steps.
export function approachPoint(p,o) {
  let x=o.x, z=o.z
  if(isBox(o)){
    const c=Math.cos(o.yaw||0), s=Math.sin(o.yaw||0)
    const u=clamp((p.x-x)*c-(p.z-z)*s,-o.w/2,o.w/2)
    const v=clamp((p.x-x)*s+(p.z-z)*c,-o.d/2,o.d/2)
    x+=u*c+v*s
    z+=v*c-u*s
  }
  const scale=((isBox(o)?0:o.r)+.42)/(Math.hypot(p.x-x,p.z-z)||1)
  return {x:x+(p.x-x)*scale, z:z+(p.z-z)*scale}
}

// Sample rectangular gates evenly along the whole frontage, then the back
// and ends. A radial search from the middle can miss both ends of a long gate.
export function* exitPoints(o,gap){
  if(!isBox(o)){
    for(let i=0;i<32;i++){
      const a=i*Math.PI/16,r=o.r+gap
      yield {x:o.x+Math.sin(a)*r,z:o.z+Math.cos(a)*r}
    }
    return
  }
  const c=Math.cos(o.yaw||0),s=Math.sin(o.yaw||0)
  for(const front of [true,false]){
    const along=(front?o.w:o.d)/2, out=(front?o.d:o.w)/2+gap
    const n=Math.ceil(along/.35)
    for(let i=0;i<=2*n;i++)for(const sign of [1,-1]){
      const t=(i%2?1:-1)*Math.ceil(i/2)*along/n
      const u=front?t:out*sign,v=front?out*sign:t
      yield {x:o.x+u*c+v*s,z:o.z+v*c-u*s}
    }
  }
}
