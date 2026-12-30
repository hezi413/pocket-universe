import {clamp} from './map.js'

const delta=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a))
const bearing=(p,q)=>Math.atan2(q.x-p.x,q.z-p.z)
const smooth=(x,start,end)=>{
  const f=clamp((x-start)/(end-start),0,1)
  return f*f*(3-2*f)
}
const pulse=(x,duration)=>Math.sin(Math.PI*clamp(x/duration,0,1))

// Only the real robot owns this history. Slow motion, pause and replay use
// simulation seconds. A new world never inherits an earlier turn or landing.
export function animateRobot({base,parts,connect}){
  const {head,body,beacon,cell,eyes,feet,mouth}=parts
  for(const mesh of [beacon,cell,...eyes,mouth])mesh.material=mesh.material.clone()
  let world,last,plan,flight,mode,since,landed,phase,yaw,gaze,tilt,lean,stride
  return (s,home,wallTime)=>{
    const t=home?wallTime:s.clock
    const active=s.active,chosen=s.plan?.chosen
    const leg=chosen?.legs[active?.i],next=chosen?.legs[active?.i+1]
    const panic=!!s.fall,air=!!s.flight,charging=s.charging
    const tired=s.energy<35&&!charging
    const safe=s.job==='safe'
    const seated=s.aboard && leg?.kind==='sail'
    const current=home?'home':panic?'fall':air?'jump':seated?'ride':charging?'charge':
      !chosen?'help':!active?(safe?'shelter':'inspect'):safe?'escape':tired?'tired':'walk'
    const reset=world!==s||last>t
    if(reset){
      world=s;last=t;mode=null;flight=null;landed=-Infinity
      phase=stride=tilt=lean=0
      yaw=gaze=home?0:s.dir
    }
    const dt=t-last
    if(mode!==current||plan!==s.plan)since=t
    if(flight&&!panic&&flight!==s.flight)landed=t
    flight=s.flight;plan=s.plan;mode=current;last=t
    const age=t-since
    const follow=(a,b,speed)=>a+delta(a,b)*(1-Math.exp(-speed*dt))
    const beat=Math.sin(t*3)
    const stepRate=safe?14:tired?9:11
    phase+=stepRate*dt
    stride+=((s.walking&&!home&&!air?1:0)-stride)*(1-Math.exp(-20*dt))
    const walk=air||panic?0:stride*(tired?.63:1)
    const k=Math.sin(phase)*walk
    const jump=air?Math.sin(Math.PI*active.t/s.flight.duration):0
    const remaining=leg?leg.duration-active.t:Infinity
    const gather=next?.kind==='jump'&&!air?1-smooth(remaining,0,.24):0
    const dip=Math.max(gather,pulse(t-landed,.29))
    const scan=Math.sin(t*2.2)*.22
    let face=leg?bearing(leg.a,leg.b):s.dir,look=face,pitch=-.13,roll=0,hop=0
    let bend=tired?.14:0
    switch(current){
      case 'ride':
        face*=.64
        look=face+.22*Math.sin(3*t)
        pitch=-.24
        roll=.07*beat
        bend=-.12
        break
      case 'home':
        face=.17*Math.sin(t*.96)
        hop=pulse(age%5.6,.68)
        look=face+.38*Math.sin(t*1.41)*(1-hop)
        pitch=-.29+.06*beat
        roll=.15*hop
        break
      case 'inspect':
        // Briefly survey each new stop instead of waving at every waypoint.
        face=.23
        look=.22+.88*Math.sin(age*4.23)
        pitch=.28*pulse(age,.81)
        roll=.19*pulse(age,1.28)
        break
      case 'escape': {
        const alert=pulse(age,.67)
        const water=bearing(s.pos,s.map.pen)
        look=face+clamp(delta(face,water),-1.12,1.12)*alert
        pitch=.32*alert
        bend=.21
        break
      }
      case 'shelter': {
        const low=bearing(s.pos,s.map.L)
        const glance=1-smooth(age,1.5,2.6)
        face=-.42+.51*delta(-.42,low)*glance
        look=face+delta(face,low)*glance+.26*Math.sin(age*1.66)
        pitch=.24*glance
        bend=.16*pulse(age,.84)
        break
      }
      case 'help':
        face=0;look=scan;hop=pulse(age%1.15,.46);roll=-.15
        break
      case 'charge':
        face=0;look=0;pitch=-.16+.07*beat;bend=-.08
        break
      case 'jump':
        pitch=-.24+.45*smooth(active.t/s.flight.duration,.3,.92)
        bend=-.17*jump
        break
      case 'fall':
        pitch=-.22;bend=-.47
        break
      case 'tired':
        pitch=.33+.065*Math.sin(phase)
        break
      case 'walk':
        look+=scan
        roll=.06*Math.sin(t*2.65)
        break
    }
    // Eyes lead the torso into a bend. Read only the committed route.
    if(next&&!air&&remaining<.43){
      look=face+delta(face,bearing(next.a,next.b))*(1-smooth(remaining,0,.43))
    }
    // Open the visor slightly towards the camera on a side-on traversal.
    if(air||current==='walk'||current==='escape')
      look-=(air?.52:.34)*Math.sin(look)**3
    yaw=follow(yaw,face,air?22:8)
    gaze=follow(gaze,look,16)
    tilt=follow(tilt,pitch,13)
    lean=follow(lean,bend+.33*dip,14)
    const turn=clamp(delta(yaw,gaze),-.94,.94)
    base.rotation.y=yaw
    base.rotation.z=panic?s.fall.t*1.88:0
    head.rotation.set(tilt,turn,roll-.047*k-.085*turn,'YXZ')
    body.rotation.x=lean
    body.rotation.z=.105*k+(panic?.26*Math.sin(28*t):0)
    body.position.y=.2+.068*Math.abs(k)+.016*beat-.103*dip+.155*hop
    if(seated)body.position.y-=.18
    if(charging)body.position.y+=.065*(1+Math.sin(5*t))
    else if(tired&&!air)body.position.y-=.066
    const light=panic?'#ff341a':charging?'#00f6be':tired?'#ff601b':'#ffce39'
    beacon.material.color.set(light)
    beacon.scale.setScalar(charging?1.25+.36*Math.sin(5*t):tired?1.22+.37*Math.sin(7*t):1)
    cell.scale.x=home?1:Math.max(.07,s.energy/100)
    cell.position.x=.203*(1-cell.scale.x)
    cell.material.color.set(tired?light:'#69fff6')
    const blink=1-.92*pulse(t%3.87,.155)
    const worried=panic||current==='help'
    mouth.rotation.z=worried?Math.PI:0
    mouth.position.y=worried?-.144:-.098
    mouth.scale.y=safe&&active?.18:1
    for(let i=0;i<2;i++){
      const sign=i?1:-1
      eyes[i].position.x=.19*sign+.033*turn
      eyes[i].scale.y=panic?1.16:charging?.14:blink*(tired?.52:1)
      eyes[i].rotation.z=safe&&active?sign*-.19:0
      eyes[i].material.color.set(worried?'#ff9861':'#69fffa')
      const foot=feet[i],kick=panic?sign*Math.sin(24*t):0
      foot.position.x=sign*(.286+.052*jump+(panic?.105:0))
      foot.position.z=sign*(.215*k+.283*jump)+.21*kick
      foot.position.y=.225+.146*Math.max(0,sign*Math.cos(phase))*walk+
        (.177-.038*sign)*jump+.11*hop+.122*Math.abs(kick)
      foot.rotation.x=.33*k*sign-.54*sign*jump+.94*kick
      foot.rotation.z=sign*(.13*jump+(panic?.51:0))
      if(seated){
        foot.position.set(sign*.25,.22,.36)
        foot.rotation.x=-.56
      }
    }
    connect()
  }
}
