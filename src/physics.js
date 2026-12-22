// Y is up. The controller owns horizontal steering; the same contact solver runs
// both the speculative worlds and the one visible on screen.
export const STEP=1/120, HALF=2.43, WIDTH=2.66, DEPTH=2.13, FOOT=.14
export const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v))
export const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
export function initial(){
  return {left:{x:-4.2,z:0,a:.085},right:{x:4.2,z:0,a:-.085},pen:null,g:12}
}
export function at(b,x,z=0){
  const c=Math.cos(b.a),s=Math.sin(b.a)
  return {x:b.x+c*x-s*z,z:b.z+s*x+c*z}
}
function local(b,p){
  const c=Math.cos(b.a),s=Math.sin(b.a),x=p.x-b.x,z=p.z-b.z
  return {x:c*x+s*z,z:c*z-s*x}
}
export function inside(b,p,margin=0){
  const v=local(b,p)
  return Math.abs(v.x)<=WIDTH-margin&&Math.abs(v.z)<=DEPTH-margin
}
// Separating axes for the two oriented hard covers.
export function separated(a,b){
  for(const base of [a.a,b.a])for(const angle of [base,base+Math.PI/2]){
    const radius=o=>WIDTH*Math.abs(Math.cos(angle-o.a))+DEPTH*Math.abs(Math.sin(angle-o.a))
    if(Math.abs((a.x-b.x)*Math.cos(angle)+(a.z-b.z)*Math.sin(angle))>radius(a)+radius(b)+.08)return true
  }
  return false
}
export function supports(w,p=w.pen){
  return p?[inside(w.left,at(p,-HALF),.23),inside(w.right,at(p,HALF),.23)]:[false,false]
}
export const stable=w=>supports(w).every(Boolean)
export const start=w=>at(w.left,.88,.12)
export const goal=w=>at(w.right,.09,.10)
const blend=(a,b,t)=>({x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t})
function edge(b,from,to){
  let lo=0,hi=1
  for(let j=0;j<18;j++){
    const t=(lo+hi)/2
    if(inside(b,blend(from,to,t),FOOT+.03))lo=t
    else hi=t
  }
  return blend(from,to,lo)
}
export function banks(w){
  const a=start(w),b=goal(w)
  const left=edge(w.left,a,b),right=edge(w.right,b,a)
  return {left,right,gap:distance(left,right)}
}
export function suggestion(w){
  // Search off-centre lanes too: after rotation a corner may be closer.
  const {left,right}=banks(w)
  const angle=Math.atan2(right.z-left.z,right.x-left.x)
  const mid=blend(left,right,.5)
  for(const dz of [0,.3,-.3,.6,-.6,.9,-.9])for(const da of [0,-.1,.1,-.22,.22,-.4,.4]){
    for(const dx of [0,.22,-.22]){
      const p={x:mid.x+dx,z:mid.z+dz,a:angle+da}
      if(supports(w,p).every(Boolean))return p
    }
  }
  return null
}
export function route(w,kind){
  const {left,right,gap}=banks(w),end=goal(w)
  const speed=1.98
  if(kind==='bridge'){
    if(!stable(w))return null
    return {kind,speed,points:[at(w.pen,-HALF),at(w.pen,HALF),end]}
  }
  if(kind==='jump'){
    const impulse=5.2,flight=2*impulse/w.g
    const maxSpeed=3.07
    return {kind,speed,points:[left,end],impulse,horizontal:Math.min(maxSpeed,(gap+.55)/flight),
      reach:maxSpeed*STEP*Math.ceil(flight/STEP-1-1e-8)}
  }
  return {kind,speed,points:[end]}
}
export function spawn(w){
  return {...start(w),y:0,vy:0,vx:0,vz:0,next:0,grounded:true,time:0,status:'moving',direction:1.3}
}
function supportHeight(w,p,kind){
  let y=inside(w.left,p,FOOT)||inside(w.right,p,FOOT)?0:-Infinity
  // Use the deck between its two ramps. On a short span the pencil can
  // extend behind the start or past the goal while the bot is on a book.
  if(kind==='bridge'&&p.next===1&&stable(w)){
    const u=local(w.pen,p)
    if(Math.abs(u.z)<=.42-FOOT&&Math.abs(u.x)<=HALF+.001){
      const ramp=clamp((HALF-Math.abs(u.x))/.30)
      y=Math.max(y,.455*ramp)
    }
  }
  return y
}
export function step(w,cmd,b,dt=STEP){
  if(b.status!=='moving')return
  b.time+=dt
  const target=cmd.points[b.next]
  if(b.grounded){
    const d=distance(b,target)
    const vel=Math.min(cmd.speed,d/dt)
    if(d<.001){
      if(b.next===cmd.points.length-1){
        b.status=distance(b,goal(w))<.18?'won':'missed'
        return
      }
      b.next++
      return
    }
    const dx=(target.x-b.x)/d,dz=(target.z-b.z)/d
    b.vx=dx*vel;b.vz=dz*vel;b.direction=Math.atan2(dx,dz)
    if(cmd.kind==='jump'&&b.next===1&&!b.launched){
      b.vy=cmd.impulse;b.vx=dx*cmd.horizontal;b.vz=dz*cmd.horizontal
      b.launched=true;b.grounded=false
    }
  }
  const prevY=b.y
  const future={x:b.x+b.vx*dt,z:b.z+b.vz*dt}
  // Once the feet have dropped below a book's top, its side blocks entry.
  if(prevY<-.002&&prevY>-2.9&&[w.left,w.right].some(o=>!inside(o,b,FOOT)&&inside(o,future,FOOT))){
    b.vx=b.vz=0;b.collided=true
  }
  b.x+=b.vx*dt;b.z+=b.vz*dt
  const floor=supportHeight(w,b,cmd.kind)
  const stepUp=b.grounded&&Math.abs(floor-b.y)<.055
  b.vy-=w.g*dt
  b.y+=b.vy*dt
  if(stepUp||(prevY>=floor-.0001&&b.y<=floor&&b.vy<=0)){
    b.y=floor;b.vy=0;b.grounded=true
  }else b.grounded=false
  if(b.y< -3.7)b.status='fell'
  if(b.time>10)b.status='missed'
}
export function simulate(w,kind){
  const cmd=route(w,kind)
  if(!cmd)return null
  const b=spawn(w),samples=[]
  for(let n=0;b.status==='moving';n++){
    if(!(n%4))samples.push({...b})
    step(w,cmd,b)
  }
  samples.push({...b})
  return {kind,cmd,samples,time:b.time,ok:b.status==='won',end:b}
}
export function forecast(w){
  // Counterfactuals: walk and jump unassisted, then try the current or proposed bridge.
  const bare={...w,pen:null}
  const walk=simulate(bare,'walk'),jump=simulate(bare,'jump')
  const proposed=suggestion(w)
  const bridge=simulate(w,'bridge') || (proposed?simulate({...w,pen:proposed},'bridge'):null)
  const choice=stable(w)&&bridge?.ok?bridge:jump.ok?jump:walk.ok?walk:null
  return {walk,jump,bridge,proposed,choice,gap:banks(w).gap}
}
