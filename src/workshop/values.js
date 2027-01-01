// Only these typed values and primitive parts can reach the renderer.
export const clamp=(v,min,max,fallback=min)=>Number.isFinite(v)?Math.max(min,Math.min(max,v)):fallback
export const pick=(value,choices)=>choices.includes(value)?value:choices[0]
export const color=(v,fallback)=>typeof v==='string'&&/^#[a-f0-9]{6}$/i.test(v)?v:fallback
export const label=(v,fallback,n=16)=>typeof v==='string'&&v.trim()?v.trim().slice(0,n):fallback
export const list=v=>Array.isArray(v)?v:[]
const shapes=['box','ball','tube','cone','ring']
export const events=['rain','flood','bridge','ride','erupt','activate']
export const avatars=['robot','fox','rabbit','cat']
export const playerScale=(size,photo)=>clamp(size,.48,1.1,photo?.66:.82)
// The low side terraces of broad districts can support a second landmark.
export const sideSlots=o=>o?.sideSlots===true||!!(o?.box&&o.w>2.4&&o.w>1.45*o.d&&
  ['keyboard','calculator','laptop','phone'].includes(o.sourceKind))
export function parts(source){
  const out=[]
  let count=0
  for(const row of list(source).slice(0,20)){
    if(!Array.isArray(row))continue
    const [kind,x,y,z,w,h,d,c,motion,n]=row
    if(!shapes.includes(kind)||![x,y,z,w,h,d].every(Number.isFinite))continue
    const repeat=Math.round(clamp(n,1,10))
    if(count+repeat>72)break
    count+=repeat
    out.push({kind,x:clamp(x,-2,2),y:clamp(y,0,3),z:clamp(z,-2,2),
      size:[w,h,d].map(a=>clamp(a,.035,3)),color:color(c,'#ffd490'),
      motion:pick(motion,['still','spin','bob']),repeat,
      ...(label(row[10],'',10)?{label:label(row[10],'',10)}:{})})
  }
  return out
}
