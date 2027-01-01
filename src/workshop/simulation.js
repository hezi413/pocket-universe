// The owner supplies Gizmo's Rapier world. A route only guides the steering
// force. Except for constrained passengers and rescue, Rapier owns position.
import R from '@dimforge/rapier3d-compat/rapier.es.js'
import {approachPoint, distanceToProp, exitPoints, isBox} from './footprint.js'
import {newJourney} from './adventure.js'
import {triggered} from './reactions.js'
import {gameSession,guidance} from './game.js'
export {distanceToProp}

const DT = 1 / 60, RADIUS = .24, WALK = 2.15
const dist = (p, q) => Math.hypot(p.x - q.x, p.z - q.z)
const clamp = (x, min, max) => Math.max(min, Math.min(max, x))
const quat = angle => ({x:0, y:Math.sin(angle / 2), z:0, w:Math.cos(angle / 2)})
const smooth = u => u * u * (3 - 2 * u)
const point = (p, y = 0) => ({x:p.x, y, z:p.z})

// The rails, bridges and their graphics share the same local coordinate system.
function axis({a, b}) {
  const length = dist(a,b), dx = (b.x-a.x)/length, dz = (b.z-a.z)/length
  return {
    length, dx, dz, yaw:Math.atan2(-dz,dx),
    at:(u,v=0) => ({x:a.x+dx*u-dz*v, z:a.z+dz*u+dx*v}),
    along:p => (p.x-a.x)*dx+(p.z-a.z)*dz,
    side:p => (p.z-a.z)*dx-(p.x-a.x)*dz
  }
}

function polygon(land) {
  const edges = land.outline.map(([x,z], i, pts) => {
    const [x1,z1] = pts[(i+1)%pts.length]
    const dx = x1-x, dz = z1-z, sign = Math.sign(dx*(land.z-z)-dz*(land.x-x))
    const scale = sign / (Math.hypot(dx,dz) || 1)
    return {x,z, nx:-dz*scale, nz:dx*scale}
  })
  return (p, margin) => edges.every(e => (p.x-e.x)*e.nx+(p.z-e.z)*e.nz >= margin)
}

// Flood the walkable grid, then shorten only segments with continuous clearance.
// Explicitly check both sides of diagonal moves so a tree cannot be cut through.
function navigator(spec, removed) {
  const islands = spec.lands.map(polygon)
  const bridges = spec.links.map(link => ({...link,...axis(link)}))
  // A portrait photograph can extend beyond the original 30 by 20 board.
  // Include the actual shore and one cell of water at its furthest point.
  const vertices=spec.lands.flatMap(l=>l.outline),step=.2
  const extent=axis=>Math.max(...vertices.map(v=>Math.abs(v[axis])))
  const count=axis=>2*Math.ceil(extent(axis)/step)+3
  const width=Math.max(151,count(0)),height=Math.max(101,count(1)),cells=width*height
  const points = Array.from({length:cells},(_,i)=>({
    x:(i%width-(width-1)/2)*step,
    z:(Math.floor(i/width)-(height-1)/2)*step
  }))
  const legal = new Uint8Array(cells)
  const reached = new Int32Array(cells), queue = new Int32Array(cells)
  function supported(p,margin=0) {
    return islands.some(contains=>contains(p,margin)) || bridges.some(b=>
      !removed.has(b.id) && Math.abs(b.side(p))<=b.width/2-margin &&
      b.along(p)>=0 && b.along(p)<=b.length)
  }
  const safe = p => supported(p,.12) && !spec.props.some(o=>!o.sensor&&distanceToProp(p,o)<RADIUS+.085)
  function update(){
    for(let i=0;i<cells;i++) legal[i] = safe(points[i])
  }
  update()

  function path(from,to,radius,avoid,canStop) {
    if(isBox(to)||to.round){
      const edge=approachPoint(from,to)
      if(canStop(edge) && clear(from,edge)) return [edge]
    }
    const free = i => legal[i] && !avoid(points[i])
    let start=-1, nearest=.54
    for(let i=0;i<cells;i++) {
      const p=points[i]
      if(Math.abs(p.x-from.x)>nearest || Math.abs(p.z-from.z)>nearest) continue
      const d=dist(p,from)
      if(d<nearest && free(i)){ start=i; nearest=d }
    }
    if(start<0) return null
    reached.fill(-1)
    reached[start]=queue[0]=start
    let head=0, tail=1, end=-1, nearestOnLand=Infinity
    while(head<tail) {
      const i=queue[head++]
      const d=distanceToProp(points[i],to)
      if(d<=radius && canStop(points[i])){end=i;break}
      // A large landmark may occupy the entire preferred landing zone. Keep
      // the closest reachable point actually inside this island as a fallback.
      if(to.outline && d<nearestOnLand && canStop(points[i])){end=i;nearestOnLand=d}
      for(let dz=-1;dz<=1;dz++) for(let dx=-1;dx<=1;dx++) {
        const next=i+dz*width+dx
        if(reached[next]!==-1 || !free(next) || Math.abs(points[next].x-points[i].x)>.3) continue
        if(dx && dz && (!free(i+dx) || !free(i+dz*width))) continue
        reached[next]=i
        queue[tail++]=next
      }
    }
    if(end<0) return null
    const route=[]
    for(let i=end;i!==start;i=reached[i]) route.push(points[i])
    route.push(points[start])
    route.reverse()
    function clear(a,b) {
      const n=Math.ceil(dist(a,b)/.08)
      for(let j=1;j<=n;j++) {
        const p={x:a.x+(b.x-a.x)*j/n,z:a.z+(b.z-a.z)*j/n}
        if(!safe(p) || avoid(p)) return false
      }
      return true
    }
    if(radius<=.25 && canStop(to) && clear(route.at(-1),to)) route.push(to)
    const result=[]
    let p=from
    for(let i=0;i<route.length;){
      let j=route.length-1
      while(j>i && !clear(p,route[j])) j--
      result.push(p=route[j])
      i=j+1
    }
    return result
  }
  return {path, update, safe, supported, bridges,cellRadius:step*Math.SQRT1_2+1e-6}
}

export function simulate(world, spec) {
  const {rail,spawn,actorScale=1}=spec
  // Keep the route planner's generous margins. Shrink the actual character
  // capsule with the drawing, including boarding, jumps and rescue height.
  let HALF=.5*actorScale
  const radius=RADIUS*actorScale
  const stride=()=>WALK*(s.dash?1.71:s.boost?1.29:1)*(dry()?1:.58)
  const line=rail && axis(rail)
  const s={
    t:0, water:spec.water, rain:!!spec.rain, flood:false, auto:true, phase:'idle',
    path:[], goal:null, rocks:[], removed:new Set(spec.links.filter(l=>l.open===false).map(l=>l.id)),
    active:new Set(), eruptions:Object.create(null), crossing:null, portal:null,
    message:'', log:[],
    actor:{...point(spawn),yaw:0,walking:false,seated:false,hit:false,airborne:false},
    vehicle:line ? {...point(rail.a),yaw:line.yaw,distance:0,speed:0} : null,
    indoors:!!spec.room,jumps:0,rides:0,step,action,steer,resize,dispose,install
  }
  s.journey=newJourney(spec,s,say)
  let manual=null, jumpAt=-1
  const nav=navigator(spec,s.removed), actor=s.actor, train=s.vehicle
  const items=spec.props.filter(o=>o.kind==='desk'||o.kind==='landmark')
  const {bridgeId,startId,goalId,portals=[]}=spec.projection||{}
  const pencil=nav.bridges.find(l=>l.id===bridgeId)
  const start=spec.lands.find(l=>l.id===startId), goal=spec.lands.find(l=>l.id===goalId)
  const atStart=start&&polygon(start), atGoal=goal&&polygon(goal)
  if(pencil && start && goal && start!==goal) s.crossing={state:'approach',reached:false}
  const gates=items.filter(o=>o.form==='arch'&&portals?.includes(o.id))
  // A single tabletop has no neighbouring islands to explore. Include
  // open patches between visits, even when the only object is nearby.
  const patrol=spec.desk ? spec.lands.flatMap(l=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v])=>({
    name:'桌面空地', x:l.x+u*l.rx*.65, z:l.z+v*l.rz*.65
  }))) : spec.lands
  const places=spec.desk ? [...spec.props,...patrol] : [...patrol,...spec.props]
  const boat=rail?.kind==='boat'
  const bodies=new Set(), decks=new Map(), debris=[]
  const oldStep=world.timestep
  world.timestep=DT
  function body(desc,p,y=0,yaw=0) {
    const b=world.createRigidBody(desc.setTranslation(p.x,y,p.z).setRotation(quat(yaw)))
    bodies.add(b)
    return b
  }
  function dispose(){
    for(const b of bodies) world.removeRigidBody(b)
    bodies.clear()
    world.timestep=oldStep
  }
  for(const land of spec.lands) {
    const vertices=land.outline.flatMap(([x,z])=>[x,0,z,x,-2,z])
    const hull=R.ColliderDesc.convexHull(new Float32Array(vertices))
    if(hull) world.createCollider(hull,body(R.RigidBodyDesc.fixed(),{x:0,z:0}))
  }
  if(spec.room){
    const {rx,rz,outline}=spec.lands[0],z=outline[0][1]+rz
    for(const k of [-1,1]){
      world.createCollider(R.ColliderDesc.cuboid(rx+.2,1,.1),body(R.RigidBodyDesc.fixed(),{x:0,z:z+k*(rz+.1)},1))
      world.createCollider(R.ColliderDesc.cuboid(.1,1,rz+.2),body(R.RigidBodyDesc.fixed(),{x:k*(rx+.1),z},1))
    }
  }
  for(const bridge of nav.bridges) {
    const b=body(R.RigidBodyDesc.fixed(),bridge.at(bridge.length/2),-.1,bridge.yaw)
    world.createCollider(R.ColliderDesc.cuboid(bridge.length/2,.1,bridge.width/2),b)
    if(s.removed.has(bridge.id)) b.setEnabled(false)
    decks.set(bridge.id,b)
  }
  for(const o of spec.props) {
    if(o.sensor)continue
    const h=o.h>0 ? o.h/2 : Math.max(.7,o.r)
    const shape=isBox(o) ? R.ColliderDesc.cuboid(o.w/2,h,o.d/2) : R.ColliderDesc.cylinder(h,o.r)
    world.createCollider(shape,body(R.RigidBodyDesc.fixed(),o,h,o.yaw||0))
  }
  const bot=body(R.RigidBodyDesc.dynamic().lockRotations().setCanSleep(false).setCcdEnabled(true),spawn,HALF+.008)
  const capsule=world.createCollider(R.ColliderDesc.capsule(HALF-radius,radius).setFriction(0).setMass(1),bot)
  function resize(scale){
    const height=scale/2,r=RADIUS*scale
    if(!Number.isFinite(scale)||scale<.48||scale>1.1)throw Error('伙伴比例超出范围')
    if(height>HALF&&spec.props.some(o=>!o.sensor&&distanceToProp(actor,o)<r-.001))
      throw Error('身边空间不足，先走到开阔处再放大伙伴')
    const p=bot.translation()
    capsule.setShape(new R.Capsule(height-r,r))
    capsule.setMass(1)
    // Keep the soles at exactly the same height, even during a jump.
    bot.setTranslation(point(p,p.y+height-HALF),true)
    HALF=height
    spec.actorScale=scale
  }
  const carriage=train && body(R.RigidBodyDesc.kinematicPositionBased(),train,0,line.yaw)
  if(train){
    const part=(x,y,w,h)=>world.createCollider(R.ColliderDesc.cuboid(w/2,h/2,.56)
      .setTranslation(x,y,0).setCollisionGroups(0x0002ffff),carriage)
    part(0,.26,3.2,.52)
    part(.54,.98,2.05,.92)
    part(-1,1.81,1.2,.18)
  }
  world.updateSceneQueries()

  let stopped=2.5, station=0, destination=1, transfer=null, ticket=null, queued=null
  let idle=1.2, visit=0, stagger=0, blocked=0, lastDistance=Infinity, yieldUntil=0
  let objective=null, waitTime=0, passage=null, stable=0, glowUntil=0
  const isMounted=()=>['boarding','riding','alighting'].includes(s.phase)
  const platform=i=>line.at(i*line.length-.86,1.2)
  const seat=()=>point(line.at(train.distance-.86),.68)
  const onTrack=(p,clearance=1.04)=>line && Math.abs(line.side(p))<clearance && line.along(p)>-2 && line.along(p)<line.length+2
  const nearTrain=p=>line && Math.abs(line.side(p))<.96 && Math.abs(line.along(p)-train.distance)<2
  const dry=()=>s.water<.08

  // Treat the feet as a horizontal trigger even during the jump. Leaving the
  // ground must not rearm a spring and make the character bounce forever.
  let bounced=false
  function playerRules(){
    const game=s.game
    let spring=false,light=!!game&&game.powers.light>game.clock,dash=!!game&&game.powers.boost>game.clock
    if(!isMounted())for(const rule of spec.playerRules||[]){
      const on=rule.on==='near'?distanceToProp(actor,rule.source)<1.14:triggered(rule,s)
      if(!on)continue
      if(rule.mode==='bounce')spring=true
      if(rule.mode==='dash')dash=true
      if(rule.mode==='light')light=true
    }
    s.dash=dash
    if(light!==!!s.light){
      bot.setGravityScale(light?.5:1,true)
      s.light=light
    }
    if(game?.bounce&&!isMounted()&&!actor.airborne&&!actor.hit){
      game.bounce=false
      bot.applyImpulse({x:0,y:5.25,z:0},true)
      jumpAt=s.t;s.launched=s.t
    }
    if(!spring)bounced=false
    else if(!bounced&&!actor.airborne&&!actor.hit&&s.t-jumpAt>.4&&nav.supported(actor)){
      bounced=true
      jumpAt=s.t
      // Automated routes should still land on the path. When piloting,
      // keep the approach speed for long jumps and take the risk of a fall.
      const v=bot.linvel()
      bot.applyImpulse({x:manual?0:-v.x,y:5.25,z:manual?0:-v.z},true)
      s.launched=s.t
      say('弹起！')
    }
  }

  function say(msg){
    if(s.message===msg) return
    s.message=msg
    s.log.unshift(msg)
    if(s.log.length>24) s.log.pop()
  }
  function rest(seconds=1.25){
    if(s.portal) closeGates()
    s.phase='idle'; s.goal=null; s.path=[]; ticket=null; objective=null
    blocked=0; lastDistance=Infinity; idle=seconds; yieldUntil=0; waitTime=0
  }
  function route(to,radius,from=actor,landing=null){
    // Approaching a named place should not leave the character standing on
    // active tracks. Clicking the rails directly still permits risky crossings.
    const contains=to.outline && polygon(to)
    const canStop=p=>(!to.id || !onTrack(p)) && (!contains || contains(p,.12)) && (!landing || landing(p,.24))
    const find=avoid=>nav.path(from,to,radius,avoid,canStop)
    // Do not press another floor control on the way to a named station.
    // Manual steering is unrestricted. Starting and destination pads stay open.
    if(spec.room?.custom){
      const skip=spec.props.filter(o=>o.pad&&distanceToProp(from,o)>.08&&distanceToProp(to,o)>.08)
      if(skip.length){
        const clean=find(p=>skip.some(o=>distanceToProp(p,o)<.05))
        if(clean)return clean
      }
    }
    // Prefer paths clear of the entire railway. Cross only if necessary.
    let path
    if(line && !onTrack(from) && !onTrack(to)) path=find(onTrack)
    if(!path) path=find(nearTrain)
    return path || (line ? find(()=>false) : null)
  }
  function walk(to,label,radius=.2,path=route(to,radius)){
    if(!path) return false
    objective={to,label,radius}
    s.goal=path.at(-1)
    s.path=path
    s.phase='walk'; blocked=0; lastDistance=Infinity
    say((path.length>1?'绕开障碍，':'')+'前往'+label)
    return true
  }

  // Walking to the lip and walking across the gap are separate plans. Keep
  // the destination while the player changes support under either plan.
  function waitAtShore(){
    rest(Infinity)
    s.crossing.state='waiting'
    say(s.removed.has(pencil.id)?'前面是断崖，等你用笔搭桥':'桥头有障碍，暂时无法抵达对岸')
  }
  function cross(to=goal,radius=.55){
    passage={to,radius}
    stable=0
    const label=to.name||'对岸'
    const path=route(to,radius,actor,atGoal)
    if(walk(to,label,radius,path)){
      s.crossing.state='crossing'
      say((s.removed.has(pencil.id)?'找到绕行路线，':'桥面可通行，')+'前往'+label)
      return
    }
    // Ask the flood fill for the closest *reachable* point on the starting
    // shore. A blocked endpoint or a reversed segment must not strand us.
    const lip=dist(start,pencil.a)<dist(start,pencil.b)?pencil.a:pencil.b
    const edge={...start,x:lip.x,z:lip.z}
    const approach=nav.path(actor,edge,.16,onTrack,p=>atStart(p,.36)&&!onTrack(p))
    if(approach && dist(actor,approach.at(-1))>.18){
      walk(edge,'桥头',.16,approach)
      s.crossing.state='approach'
      say(s.removed.has(pencil.id)?'对岸没有通路，先到崖边等你搭桥':'前方受阻，先去桥头')
    }else waitAtShore()
  }
  function checkLanding(v){
    if(!passage||s.phase!=='idle'||s.crossing.state!=='crossing')return
    if(actor.airborne||actor.hit||Math.hypot(v.x,v.z)>.12||!atGoal(actor,.12)){
      stable=0
      return
    }
    if(++stable<12)return
    s.crossing.state='arrived'
    s.crossing.reached=true
    say('过岸成功，已在'+(passage.to.name||goal.name)+'站稳')
    passage=null
    idle=5
  }

  // Gates are paired by the program. Requesting one never bypasses the
  // walk to the entrance, and an occupied exit is checked again on arrival.
  const gateFloors=spec.lands.map(polygon)
  function gateExit(gate){
    const shores=gateFloors.filter(inside=>inside(gate,0))
    for(const gap of [.46,.68,.88])for(const p of exitPoints(gate,gap)){
      if(shores.some(inside=>inside(p,.32))&&nav.safe(p)&&!onTrack(p,1.25)&&
        !debris.some(({b,r})=>dist(b.translation(),p)<r+RADIUS+.15))return p
    }
  }
  function closeGates(){
    s.portal=null
    glowUntil=0
    for(const gate of gates)s.active.delete(gate.id)
  }
  function enterGate(gate){
    if(isMounted()||actor.airborne||actor.hit||!nav.supported(actor)){
      say('等伙伴站稳后再穿过星门')
      return
    }
    const other=gates.find(o=>o!==gate), exit=gateExit(other)
    if(!exit){say(other.name+'附近没有安全的出口');return}
    const path=route(gate,.54)
    if(!path){say('走不到'+gate.name+'，请从另一扇门进入');return}
    rest()
    if(passage)s.crossing.state='paused'
    passage=null
    s.portal={from:gate.id,to:other.id,exit}
    glowUntil=0
    for(const o of gates)s.active.add(o.id)
    walk(gate,gate.name,.54,path)
    say('先走到'+gate.name+'，再穿过星门去'+other.name)
  }
  function leaveGate(){
    const to=gates.find(o=>o.id===s.portal.to)
    const from=gates.find(o=>o.id===s.portal.from)
    const p=gateExit(to)
    if(!p||distanceToProp(actor,from)>.7){
      rest()
      say('星门通路受阻，留在原地')
      return
    }
    // This explicit mechanism is the only discontinuous move between shores.
    bot.setTranslation(point(p,HALF+.008),true)
    bot.setLinvel({x:0,y:0,z:0},true)
    Object.assign(actor,point(p),{yaw:Math.atan2(p.x-to.x,p.z-to.z)})
    s.portal=null
    glowUntil=s.t+1.3
    rest(2.1)
    say('穿过'+from.name+'，落在'+to.name+'旁（'+p.x.toFixed(1)+'，'+p.z.toFixed(1)+'）')
  }
  function ride(after,walkingPath){
    if(!train){say('这里没有列车');return false}
    const order=[0,1].sort((a,b)=>dist(actor,platform(a))-dist(actor,platform(b)))
    for(const i of order){
      const p=platform(i)
      const exit=platform(1-i)
      if(!nav.safe(p) || !nav.safe(exit)) continue
      const before=route(p,.2)
      if(!before) continue
      if(after){
        const last=route(after.to,after.radius,exit)
        if(!last) continue
        if(walkingPath){
          if(distanceToProp(exit,after.to)>=distanceToProp(actor,after.to)) continue
          // A bridge may share the railway alignment. Do not plan a turn
          // or stop on the tracks if we can take the train instead.
          if(!walkingPath.some(p=>onTrack(p)) || last.some(p=>onTrack(p))){
            if(i!==station || stopped<=0) continue
            const speed=Math.min(rail.speed,Math.sqrt(5*line.length))
            const arrival=pathTime(actor,before)
            const eta=stopped+1.44+line.length/speed+speed/5+pathTime(exit,last)
            if(arrival>stopped || eta>=pathTime(actor,walkingPath)) continue
          }
        }
      }
      if(walk(p,boat?'码头':'站台',.2,before)){
        ticket=i
        if(after){
          queued={op:'go',target:after.to.id}
          say((walkingPath?'避开轨道，':'步行不通，')+'先'+(boat?'坐船':'乘车')+'再去'+after.to.name)
        }
        return true
      }
    }
    if(!after) say('无法走到站台，检查入口和桥面')
    return false
  }
  function pathTime(from,path){
    let elapsed=0, crossing=false
    for(const p of path){
      elapsed+=dist(from,p)/(stride())
      const enters=onTrack(p)||line.side(p)*line.side(from)<0 &&
        Math.max(line.along(p),line.along(from))>-2 &&
        Math.min(line.along(p),line.along(from))<line.length+2
      // Estimate a half station dwell of delay per distinct crossing.
      if(enters && !crossing) elapsed+=1.25
      crossing=onTrack(p)
      from=p
    }
    return elapsed
  }
  function explore(){
    if(passage){cross(passage.to,passage.radius);return}
    if(s.flood && train && ride()) return
    for(let i=0;i<places.length;i++){
      const o=places[visit++ % places.length]
      if(distanceToProp(actor,o)<.95 || onTrack(o) || o.kind==='volcano' && s.t-s.eruptions[o.id]<6) continue
      if(walk(o,o.name,o.outline ? Math.max(.8,Math.min(o.rx,o.rz)*.6) : .58)) return
    }
    if(train && ride()) return
    idle=4
    say('附近探索完了，先歇一会儿')
  }
  function activate(id,enabled){
    const item=id==null ? items.reduce((best,o)=>
      !best || distanceToProp(actor,o)<distanceToProp(actor,best) ? o : best,null)
      : items.find(o=>o.id===id)||spec.props.find(o=>o.id===id&&o.switch)
    if(!item){say('找不到可激活的景物');return}
    if(gates.length===2&&gates.includes(item)){
      if(enabled===false){
        if(s.portal)rest()
        else closeGates()
        say('星门已关闭')
      }else enterGate(item)
      return
    }
    const on=!s.active.delete(item.id)
    if(on) s.active.add(item.id)
    if(item.kind!=='desk'){say((on?'唤醒了':'关闭了')+item.name);return}
    const lit=items.filter(o=>s.active.has(o.id)).length
    const count=lit+'/'+items.length
    const complete=lit===items.length ? '，桌面物件已全部点亮！' : ''
    say((on?'点亮了':'熄灭了')+item.name+'（'+count+'）'+complete)
  }
  function erupt(id){
    const o=spec.props.find(o=>o.kind==='volcano' && (!id||id===o.id))
    if(!o){say('这片区域没有火山');return}
    if(s.t-s.eruptions[o.id]<1) return
    s.eruptions[o.id]=s.t
    const vent=o.h>0 ? o.h+.25 : Math.max(1.65,2.25*o.r)
    for(let i=0;i<9;i++){
      const angle=i*2.4+s.t, speed=1.6+(i%5)*.76, r=.105+.032*(i%4)
      const b=body(R.RigidBodyDesc.dynamic().setCcdEnabled(true)
        .setLinvel(speed*Math.cos(angle),3+(i%4),speed*Math.sin(angle)),o,vent+i*.4)
      const collider=world.createCollider(R.ColliderDesc.ball(r).setRestitution(.4).setMass(.6),b)
      debris.push({b,collider,r,until:s.t+5})
    }
    say(o.name+'喷发了，注意落石')
    if(s.auto && !isMounted() && distanceToProp(actor,o)<5){
      rest()
      explore()
    }
  }
  function changeBridge(id){
    if(!decks.size){say('没有可以移动的桥');return}
    id=id || pencil?.id || nav.bridges.slice().sort((a,b)=>dist(actor,a.at(a.length/2))-dist(actor,b.at(b.length/2)))[0].id
    if(!decks.has(id)){say('找不到这座桥');return}
    const restore=s.removed.has(id)
    if(restore) s.removed.delete(id)
    else s.removed.add(id)
    decks.get(id).setEnabled(restore)
    nav.update()
    say(restore?(id===bridgeId?'笔桥已搭好':'桥已恢复'):'桥已移走')
    if(!isMounted() && (!nav.supported(actor)||actor.y<-.12)){
      if(passage)s.crossing.state='fallen'
      rest();say('脚下失去支撑')
    }else if(passage){
      cross(passage.to,passage.radius)
    }else if(s.phase==='walk'){
      if(!walk(objective.to,objective.label,objective.radius)){
        rest();say('桥面中断，尝试乘车或恢复桥面')
      }
    }
  }
  function steer(x,z){
    const len=Math.hypot(x,z)
    if(!len){manual=null;return}
    if(isMounted()||actor.hit)return
    if(!manual){
      action('stop')
      say('手动移动 · 空格跳跃 · E 互动')
    }
    manual={x:x/len,z:z/len}
  }
  function action(op,target,enabled){
    if(op==='tap'&&spec.props.some(o=>o.id===target&&o.tappable))return s.game?.fire('tap',s,say,target)
    if(op==='use'||op==='interact'||op==='enter'){
      return s.journey.request(op,target,false,enabled)
    }
    if(op==='jump'){
      if(actor.airborne||actor.hit||isMounted()||s.t-jumpAt<.36||!nav.supported(actor))return
      jumpAt=s.t
      s.journey.cancel()
      bot.applyImpulse({x:0,y:s.pollen?4.25:3.07,z:0},true)
      s.jumps++
      s.game?.fire('jump',s,say)
      return
    }
    if(op==='activate'){activate(target,enabled);return}
    if(op==='rain'){s.rain=!s.rain;say(s.rain?'下雨了':'雨停了');return}
    if(op==='erupt'){erupt(target);return}
    if(op==='bridge'){changeBridge(target);return}
    if(op==='flood'){
      s.flood=!s.flood
      say(s.flood?'潮水上涨，低地会变慢':'潮水开始回落')
      if(s.flood && s.auto && train && !isMounted()){rest();ride()}
      return
    }
    if(!['stop','ride','auto','go'].includes(op)) return
    manual=null
    if(op!=='go'||s.journey.work?.o.id!==target)s.journey.cancel()
    if(isMounted()){
      if(op==='ride'){say('已经在车上了');return}
      queued={op,target}
      say('到站下车后执行')
      return
    }
    s.auto=op==='auto' && !s.auto
    queued=null
    if(passage){
      passage=null
      s.crossing.state='paused'
    }
    rest()
    if(op==='go'){
      if(target==='opposite')target=goalId
      const p=typeof target==='string' ? [...spec.props,...spec.lands].find(o=>o.id===target) : target
      if(!p || !Number.isFinite(p.x)|| !Number.isFinite(p.z)){say('找不到目的地');return}
      const o=p.id ? p : spec.props.find(item=>distanceToProp(p,item)<=0) || p
      if(o.sensor){
        if(!walk({x:o.x,z:o.z},o.name,nav.cellRadius))say(o.name+'暂时不可达')
        return
      }
      const radius=o.r || isBox(o) ? .56 : o.outline ? Math.max(1.25,Math.min(o.rx,o.rz)*.56) : .2
      if(s.crossing && atGoal(o,0) && !atGoal(actor,0)){
        cross(o,o===goal ? .55 : radius)
        return
      }
      const path=route(o,radius)
      if(train && o.id && ride({to:o,radius},path)) return
      if(!walk(o,o.name||'指定位置',radius,path)) say(train?'步行无法抵达，可尝试乘车':'没有可以抵达的步行路线')
    }else if(op==='ride') ride()
    else if(s.auto && s.crossing && !s.crossing.reached) cross()
    else if(s.auto) explore()
    else say('原地等待')
  }

  function beginTransfer(board){
    if(!board)s.rides++
    s.phase=board?'boarding':'alighting'
    transfer={start:s.t, from:{...actor}, to:board?seat():point(platform(station))}
    actor.walking=false; actor.seated=false
    actor.yaw=line.yaw
    // Match the platform with a short step animation. Only disable collisions
    // with the host vehicle; rocks and other dynamic objects still see the rider.
    capsule.setCollisionGroups(0x0001fffd)
    bot.setBodyType(R.RigidBodyType.KinematicPositionBased,true)
    say(boat ? (board?'船已靠岸，正在登船':'到港，正在下船')
      : (board?'列车停稳，正在上车':'到站，正在下车'))
  }
  function moveTrain(){
    if(!train) return
    if(s.phase==='waiting' && station===ticket && stopped>0 && dist(actor,platform(station))<.24){
      beginTransfer(true)
    }
    if(s.phase==='riding' && station!==ticket && stopped>0){
      const exit=platform(station)
      if(!nav.safe(exit)||debris.some(({b,r})=>dist(b.translation(),exit)<r+RADIUS)){
        say('出口有障碍，等待安全下车')
        return
      }
      if(s.auto && s.flood && !dry() && !queued){
        say('站台积水，在车上等待退潮')
        return
      }
      beginTransfer(false)
    }
    if(stopped>0){
      if(!transfer) stopped=Math.max(0,stopped-DT)
      train.speed=0
    }else{
      const end=destination*line.length, d=end-train.distance
      const speed=Math.min(rail.speed,Math.abs(train.speed)+5*DT,Math.sqrt(10*Math.abs(d)))
      train.speed=Math.sign(d)*speed
      train.distance=clamp(train.distance+train.speed*DT,0,line.length)
      if(Math.abs(end-train.distance)<.001){
        train.distance=end; train.speed=0; station=destination;destination=1-station;stopped=2.5
      }
    }
    Object.assign(train,line.at(train.distance))
    carriage.setNextKinematicTranslation(point(train))
  }
  function rideStep(){
    const p=seat()
    if(transfer){
      const {start,from,to}=transfer, u=clamp((s.t-start)/.72,0,1)
      for(const k of ['x','y','z']) p[k]=from[k]+(to[k]-from[k])*smooth(u)
      p.y+=Math.sin(Math.PI*u)*.21
      if(u>=1){
        transfer=null
        if(s.phase==='boarding'){
          s.phase='riding';actor.seated=true
          say('已坐稳，前往另一站')
        }else{
          capsule.setCollisionGroups(0x0001ffff)
          bot.setBodyType(R.RigidBodyType.Dynamic,true)
          bot.setTranslation(point(p,HALF+.005),true)
          bot.setLinvel({x:0,y:0,z:0},true)
          rest(2)
          say(boat?'已下船，抵达对岸':'已下车，抵达对岸')
          if(queued){const {op,target}=queued;queued=null;action(op,target)}
          return
        }
      }
    }
    bot.setNextKinematicTranslation(point(p,p.y+HALF))
  }

  function arrive(){
    s.goal=null
    if(s.portal){
      leaveGate()
    }else if(passage){
      if(s.crossing.state==='approach') waitAtShore()
      else rest(1)
    }else if(ticket!==null){
      s.phase='waiting'
      say(boat?'在码头等船靠岸':'在站台候车，等列车停稳')
    }else{
      const label=objective.label
      rest(2.1)
      say('抵达'+label)
    }
  }

  // Predict both the walker (through upcoming corners) and the train (including
  // departure from a standstill). Don't stop someone who is already on the rails.
  function crossingBlocked(speed){
    if(!line || onTrack(s.goal) || onTrack(actor,.82)) return false
    let p=actor, i=0, u=train.distance, v=Math.abs(train.speed), crossing=false
    let end=destination*line.length, depart=stopped
    // Only decide about the next crossing. A shallow approach can leave a
    // walker exposed for longer than the usual two-second preview.
    const dt=.1
    for(let t=dt;t<=7 && i<s.path.length;t+=dt){
      if(t>depart){
        const d=end-u
        v=Math.min(rail.speed,v+5*dt,Math.sqrt(10*Math.abs(d)))
        u+=Math.sign(d)*Math.min(Math.abs(d),v*dt)
        if(Math.abs(end-u)<.001){
          u=end; end=line.length-end; depart=t+2.5; v=0
        }
      }
      let remaining=dt*speed
      while(i<s.path.length && remaining>0){
        const q=s.path[i], d=dist(p,q)
        if(d<=remaining){p=q;i++}
        else p={x:p.x+(q.x-p.x)*remaining/d,z:p.z+(q.z-p.z)*remaining/d}
        remaining-=d
      }
      if(onTrack(p,.91)){
        crossing=true
        if(Math.abs(line.along(p)-u)<2.17) return true
      }else if(crossing || t>2) break
    }
    return false
  }

  function driveActor(){
    if(isMounted()){rideStep();return}
    const v=bot.linvel()
    if(stagger>0 || actor.airborne || !nav.supported(actor)) return
    if((s.auto||passage) && s.phase==='idle' && (idle-=DT)<=0) explore()
    let vx=0, vz=0
    if(manual){
      vx=manual.x*stride();vz=manual.z*stride()
      actor.yaw=Math.atan2(vx,vz)
    }else if(s.phase==='walk'){
      while(s.path.length && dist(actor,s.path[0])<.09){
        s.path.shift()
        lastDistance=Infinity; blocked=0
      }
      if(!s.path.length){
        if(!s.portal)arrive()
        else if(Math.hypot(v.x,v.z)<.12){arrive();return}
      }
      else{
        const target=s.path[0], d=dist(actor,target)
        const speed=Math.min(stride(),d*9)
        vx=speed*(target.x-actor.x)/d; vz=speed*(target.z-actor.z)/d
        if(crossingBlocked(speed)) yieldUntil=s.t+.12
        if(yieldUntil>s.t){
          vx=vz=0
          say(boat?'船只经过，等它驶离':'列车经过，等它驶离')
          if((waitTime+=DT)>1.5){
            waitTime=0
            const next=route(objective.to,objective.radius)
            if(next){
              s.goal=next.at(-1)
              s.path=next
              blocked=0; lastDistance=Infinity
            }
          }
        }else if(yieldUntil){
          yieldUntil=0;waitTime=0
          say('继续前往'+objective.label)
        }
        if(vx||vz){
          actor.yaw=Math.atan2(vx,vz)
          if(d<lastDistance-.01){blocked=0;lastDistance=d}
          else if((blocked+=DT)>1){
            rest(1)
            say('前方被挡住，停步观察')
          }
        }
      }
    }
    const delta=Math.hypot(vx-v.x,vz-v.z)
    const gain=Math.min(1,20*DT/(delta||1))
    bot.applyImpulse({x:(vx-v.x)*gain,y:0,z:(vz-v.z)*gain},true)
  }

  function contacts(){
    let floor=false, trainContact=false, rockContact=false
    world.contactPairsWith(capsule, other=>{
      world.contactPair(capsule,other,manifold=>{
        if(!manifold.numSolverContacts()) return
        if(carriage && other.parent()===carriage) trainContact=true
        else if(debris.some(r=>r.collider.handle===other.handle)) rockContact=true
        else if(Math.abs(manifold.normal().y)>.7) floor=true
      })
    })
    if(stagger<=0 && (trainContact && Math.abs(train.speed)>.7 || rockContact)){
      if(s.shield||s.game?.shield){
        if(s.game?.shield)s.game.shield=false
        else s.shield=false
        stagger=.39
        say('防护罩吸收了冲击')
        actor.airborne=!floor
        return
      }
      const side=trainContact ? Math.sign(line.side(actor))||1 : 0
      // Rapier supplies the contact impulse. Add a small arcade-style lift so
      // glancing impacts can actually carry a passenger off the deck.
      const dv=trainContact ? 1+Math.abs(train.speed)*.52 : 0
      bot.applyImpulse({x:side?-line.dz*side*dv:0,y:side?4.2:2.2,z:side?line.dx*side*dv:0},true)
      stagger=trainContact ? .92 : .55
      s.journey.cancel();manual=null
      rest(1)
      say(trainContact?'被列车撞飞，等落地再行动':'被落石击中')
    }
    actor.airborne=!floor
  }

  function rescue(){
    s.journey.cancel();manual=null
    bot.setTranslation(point(spawn,HALF+.012),true)
    bot.setLinvel({x:0,y:0,z:0},true)
    rest(1.3)
    Object.assign(actor,point(spawn),{airborne:false,walking:false,hit:false})
    stagger=0
    say('落水了，已救回出发点')
  }

  function step(){
    s.t+=DT
    if(glowUntil&&s.t>=glowUntil)closeGates()
    stagger=Math.max(0,stagger-DT)
    s.water=clamp(s.water+DT*(s.flood ? .38 : -.48),spec.water,.25)
    moveTrain()
    driveActor()
    playerRules()
    world.step()
    Object.assign(actor,bot.translation())
    actor.y-=HALF
    if(isMounted()) actor.airborne=false
    else contacts()
    actor.hit=stagger>0
    const v=bot.linvel()
    actor.walking=(!!manual||s.phase==='walk') && !actor.airborne && Math.hypot(v.x,v.z)>.1
    if(actor.y<Math.min(-.4,s.water-.14)) rescue()
    checkLanding(v)
    if(!passage)s.journey.tick(DT)
    s.game?.tick(DT,s,say)
    s.rocks=[]
    for(let i=debris.length-1;i>=0;i--){
      const {b,until,r}=debris[i], p=b.translation()
      if(s.t>=until || p.y<s.water-r){
        world.removeRigidBody(b); bodies.delete(b); debris.splice(i,1)
      }else s.rocks.push({...p,r})
    }
  }
  function install(session,event='start'){
    s.game=session
    if(!session)return
    if(event!=='exit')s.auto=false
    session.attach(s,say,event)
    say(guidance(session,!!s.indoors))
  }
  if(spec.game)install(spec.session||gameSession(spec.game),spec.room?'enter':'start')
  else if(spec.room){s.auto=false;say(spec.room.plant?'点选花键，或走到键上按 E':'点选棱镜或走近后按 E 调整')}
  else if(s.crossing)cross()
  else say('自由探索 · 点击地面指定目的地')
  return s
}
