// Geometry is shared by the renderer, editor, forecast and execution.
export const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
export const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
export const lerp=(a,b,t)=>a+(b-a)*t
export const mix=(a,b,t)=>({x:lerp(a.x,b.x,t),z:lerp(a.z,b.z,t),y:lerp(a.y,b.y,t)})
export const low=-1.36, high=.59
export const pad=(x,z,y=0,bank)=>({x,z,y,bank})
export function sample(){
  return {
    L:{...pad(-4.55,0,0,'L'),a:.06},
    R:{...pad(4.55,0,.78,'R'),a:-.06},
    pen:{x:0,z:.48,a:0,len:5.15},island:null
  }
}
export function local(b,x,z){
  return pad(b.x+x*Math.cos(b.a)-z*Math.sin(b.a),b.z+x*Math.sin(b.a)+z*Math.cos(b.a),b.y,b.bank)
}
export function inside(b,p,margin=.11){
  const dx=p.x-b.x,dz=p.z-b.z,c=Math.cos(b.a),s=Math.sin(b.a)
  return Math.abs(dx*c+dz*s)<2.50-margin&&Math.abs(dz*c-dx*s)<2.0-margin
}
export function terrain(m){
  const {L,R,pen}=m
  const left=local(L,2.15,.41),right=local(R,-2.15,.41)
  const a=local(L,1.81,-.68),b=local(R,-1.81,-.68)
  const ridge=[a,pad(a.x,-3.72,1.09),pad((a.x+b.x)*.5,-4.22,1.42),pad(b.x,-3.72,1.12),b]
  const pl=local(pen,-pen.len/2,0),pr=local(pen,pen.len/2,0)
  const supports=[inside(L,pl),inside(R,pr)]
  const level=supports[0] ? .12 : supports[1] ? .90 : .07
  Object.assign(pl,{y:level,bank:'L'})
  Object.assign(pr,{y:supports.every(Boolean)?.9:level,bank:'R'})
  const mid=mix(left,right,.5)
  return {left,right,ridge,pl,pr,supports,mid,station:local(R,.12,.43),base:local(L,-.81,-.61)}
}
export function photoLayout(marks){
  // Normalise the two book centres into the playable area, maintaining offset and direction.
  if(marks.length!==3||marks.some(p=>!p||![p.x,p.z].every(Number.isFinite))||
    !Number.isFinite(marks[2].len)||!Number.isFinite(marks[2].a))throw Error('请标记两本书和笔的两端')
  const [l,r]=marks.slice(0,2).sort((a,b)=>a.x-b.x),p=marks[2]
  if(!p||r.x-l.x<.18)throw Error('请将两本书左右分开放置，再调整中心点')
  const gap=clamp(7.15+(r.x-l.x)*4,7.8,10.32),scale=gap/(r.x-l.x)
  const mz=(l.z+r.z)/2,mx=(l.x+r.x)/2
  const m=sample()
  for(const [b,k] of [[l,'L'],[r,'R']]){
    m[k].x=(b.x-mx)*scale;m[k].z=clamp((b.z-mz)*scale,-.96,.96);m[k].a=clamp(b.a||0,-.28,.28)
  }
  m.pen={x:clamp((p.x-mx)*scale,-5,5),z:clamp((p.z-mz)*scale,-2.5,3.25),a:p.a,len:clamp(p.len*scale,3.7,6.8)}
  return m
}
export const defaultIsland=m=>({...terrain(m).mid,y:.81,r:.66,bank:'I'})
