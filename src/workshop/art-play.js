// Lightweight visual feedback outside the ECS. This layer has no colliders and
// is never included in the pick ray. Coordinates always come from the simulation.
import * as T from 'three'
import {bake,box,brass,gem,group,halo,ink,light,orb,place,ring,tau,tube} from './art-forms.js'
import {nextStep,tasks} from './adventure.js'
import {gameLights} from './art-game.js'

function badge(parent){
  const root=group(parent)
  const diamond=gem(root,0,0,0,.127,'#85ffef',true)
  diamond.scale.y=1.45
  tube(root,0,-.2,0,.102,0,.11,light,4,true)
  ring(root,0,0,0,.202,.014,light,true)
  halo(root,0,0,0,.92,'#ffee88')
  return {root,diamond}
}
function parcel(parent,kind){
  const g=group(parent),c=tasks[kind].color
  if(kind==='grow'){
    tube(g,0,0,0,.111,.11,.19,'#188fce',8)
    tube(g,0,.018,0,.114,.115,.102,c,8,true)
    tube(g,0,.114,0,.074,.102,.051,brass,8)
    tube(g,0,.154,0,.043,.043,.052,ink,8)
    ring(g,0,.153,0,.091,.015,brass)
  }else if(kind==='power'){
    for(const sign of [-1,1])box(g,0,.124*sign,0,.204,.054,.19,ink,.015)
    box(g,0,0,0,.174,.215,.161,c,.014,true)
    box(g,0,.167,0,.127,.033,.12,brass)
    box(g,.035,.04,.09,.061,.097,.022,ink).rotation.z=-.42
    box(g,0,-.022,.09,.064,.078,.022,ink).rotation.z=-.42
  }else{
    gem(g,0,.02,0,.152,c,true)
    ring(g,0,0,0,.186,.024,brass).rotation.x=.89
    ring(g,0,0,0,.177,.014,light,true).rotation.y=.92
  }
  bake(g);halo(g,0,.09,0,.91,c,.8)
  return g
}
function outline(root){
  const corners=[new T.Vector3(-.5,0,.5),new T.Vector3(.5,0,.5),new T.Vector3(.5,0,-.5),new T.Vector3(-.5,0,-.5)]
  const square=place(root,new T.LineLoop(new T.BufferGeometry().setFromPoints(corners),new T.LineBasicMaterial({color:'#fff8bc'})))
  const circle=ring(root,0,0,0,1,.017,'#fff8bc',true)
  circle.rotation.x=-Math.PI/2
  return (o,h)=>{
    square.visible=!!o?.box;circle.visible=!!o&&!o.box
    if(!o)return
    const target=o.box?square:circle
    target.position.set(o.x,h,o.z)
    if(o.box){
      target.rotation.y=o.yaw
      target.scale.set(o.w+.25,1,o.d+.25)
    }else target.scale.setScalar(o.r+.15)
  }
}
function burst(parent){
  const count=80
  const field=place(parent,new T.InstancedMesh(new T.OctahedronGeometry(.074),new T.MeshBasicMaterial(),count))
  field.frustumCulled=false
  const pose=new T.Object3D(),c=new T.Color()
  return (t,o,kind,paint)=>{
    const fireworks=kind==='signal'
    field.visible=!!o&&t>=0&&t<(fireworks?7:1.65)
    if(!field.visible)return
    const n=field.count=fireworks?count:32
    for(let i=0;i<n;i++){
      const a=tau*i/n,v=(i*1.618)%1,f=fireworks?Math.floor(t/1.75):0
      const k=fireworks?(t%1.75):t
      const x=o.x+Math.sin(f*4.9)*(fireworks?1.39:0),z=o.z+Math.cos(f*7)*(fireworks?.82:0)
      const lift=fireworks?Math.min(1,k/.38)*3:0
      const u=fireworks?Math.max(0,k-.38):k
      const r=u*(fireworks?3.4:1.18)*(.28+v*.72)
      pose.position.set(x+Math.sin(a)*r,(o.h||o.r*1.48)+lift+u*(1.57+Math.sin(i*1.56)*1.4)-1.91*u*u,z+Math.cos(a)*r)
      pose.scale.setScalar((fireworks?.98:.78)*Math.max(0,1.34-u))
      pose.rotation.y=i+t
      pose.updateMatrix()
      field.setMatrixAt(i,pose.matrix)
      field.setColorAt(i,c.set(i%4===0?light:paint||(fireworks?['#ff5460','#77ffff','#ff8dfa','#ffcc54'][(i+f)%4]:tasks[kind]?.color||brass)))
    }
    field.instanceMatrix.needsUpdate=field.instanceColor.needsUpdate=true
  }
}
// A delivery is visible after the transient flash, even in an edited world.
export function rewardArt(node,o){
  if(o.station)return
  const flower=node.getObjectByProperty('name','main-bloom')
  const size=flower?.scale.clone(),update=node.userData.update
  const rewards=new Map()
  let showing,reward,started
  node.userData.update=s=>{
    update?.(s)
    const kind=s.journey.rewards.get(o.id)
    if(!kind)return
    if(kind!==showing){
      if(reward)reward.visible=false
      if(flower)flower.scale.copy(size)
      showing=kind;started=s.journey.burst?.id===o.id?s.journey.burst.t:s.t-2
      reward=rewards.get(kind)
    }
    if(!reward){
      reward=group(node)
      rewards.set(kind,reward)
      reward.name='reward-'+kind
      const color=tasks[kind].color,h=(o.h||o.r*1.9)/node.scale.y
      if(kind==='grow'){
        const spread=(o.box?Math.min(o.w,o.d)*.32:o.r*1.05)/node.scale.x
        for(let i=0;i<14;i++){
          const a=tau*i/14
          const x=spread*Math.cos(a),z=spread*Math.sin(a)
          const bud=group(reward,x,h*.24,z)
          const high=.195+.062*(i%3)
          tube(bud,0,0,0,.019,.029,2*high,'#61b14a',5)
          for(let j=0;j<5;j++)gem(bud,Math.cos(j*tau/5)*.092,high,Math.sin(j*tau/5)*.092,.072,i%2?'#f484cb':'#fff0ad',true)
          orb(bud,0,high+.044,0,.07,brass)
        }
        bake(reward)
      }else{
        const width=(o.box?o.w:1.45*o.r)/node.scale.x
        const y=h*(kind==='power'?.28:.94)
        for(const sign of [-1,1]){
          const tip=group(reward,width*.42*sign,y,0)
          tube(tip,0,.2,0,.015,.039,.42,brass)
          gem(tip,0,.46,0,.105,color,true)
          halo(tip,0,.46,0,1.44,color,.94)
        }
        if(kind==='power')box(reward,0,y,.012,width*.84,.045,.065,color,0,true)
        else for(let i=0;i<3;i++)ring(reward,0,h+.27+i*.18,0,.22+i*.126,.018,color,true).rotation.x=Math.PI/2
      }
    }
    reward.visible=true
    const u=Math.min(1,Math.max(.001,(s.t-started)*1.08))
    reward.scale.setScalar(u)
    if(flower&&kind==='grow')flower.scale.copy(size).multiplyScalar(1+u*.42)
  }
}
export function playArt(spec,root){
  const {root:marker,diamond}=badge(root),select=outline(root),showBurst=burst(root)
  const lights=gameLights(root,spec)
  const parcels=Object.fromEntries(Object.keys(tasks).map(k=>[k,parcel(root,k)]))
  const circle=ring(root,0,0,0,.282,.022,'#b4ffff',true)
  circle.rotation.x=Math.PI/2
  const shield=ring(root,0,0,0,.43,.029,'#97faff',true)
  const pulse=group(root)
  for(let i=0;i<3;i++)ring(pulse,0,.13*i,0,.37-i*.046,.019,i===1?light:'#78efff',true).rotation.x=Math.PI/2
  bake(pulse)
  const wake=group(root)
  for(const side of [-1,1]){
    for(let i=0;i<3;i++)box(wake,side*.187,.19+i*.068,-.36,.027,.027,.64-i*.14,i%2?light:brass,0,true)
  }
  bake(wake)
  const tool=group(root)
  for(let i=0;i<7;i++)gem(tool,.32*Math.sin(tau*i/7),0,.32*Math.cos(tau*i/7),.041,light,true)
  bake(tool)
  const find=id=>spec.props.find(p=>p.id===id)
  return s=>{
    const a=s.actor,j=s.journey,t=s.t,step=nextStep(j)
    const o=find(step?.target),floor=Math.max(s.water,0)+.056
    const scale=spec.actorScale||1
    select(find(s.selected),floor)
    lights(s)
    marker.visible=!!o&&(!s.game||!!j.cargo||s.showMissions)
    if(o){
      diamond.material.color.set(step.task.color)
      marker.position.set(o.x,(o.h||o.r*2.55)+.54+.11*Math.sin(t*3.27),o.z)
      marker.rotation.y=t*.72
    }
    circle.visible=!a.seated&&!a.airborne
    circle.position.set(a.x,Math.max(a.y+.045,floor),a.z)
    circle.scale.setScalar(scale*(1.24+.15*Math.sin(t*3.2)))
    shield.visible=!!(s.shield||s.game?.shield)
    shield.position.set(a.x,a.y+.37,a.z)
    shield.rotation.set(1.27,0,t*2.5)
    pulse.visible=!!s.light||t-s.launched<1.16
    if(pulse.visible){
      pulse.position.set(a.x,a.y+.11+.054*Math.sin(t*5),a.z)
      pulse.scale.setScalar(.92+.19*Math.cos(t*5))
    }
    wake.visible=!!s.dash&&a.walking
    if(wake.visible){
      wake.rotation.y=a.yaw
      wake.position.set(a.x,a.y,a.z)
    }
    tool.visible=!!a.working
    tool.position.set(a.x,a.y+.39,a.z);tool.rotation.y=t*6
    for(const [key,object] of Object.entries(parcels)){
      object.visible=!!j.cargo&&step?.m.kind===key&&!a.seated
      if(!object.visible)continue
      object.position.set(a.x+.32*Math.cos(a.yaw),a.y+scale*.86+Math.sin(t*4)*.062,a.z-.32*Math.sin(a.yaw))
      object.rotation.y=t*1.87
    }
    const flash=s.game?.burst
    if(flash&&s.game.clock-flash.t<1.65&&find(flash.id))showBurst(s.game.clock-flash.t,find(flash.id),'visit',flash.color)
    else showBurst(t-j.burst?.t,find(j.burst?.id),j.burst?.kind)
  }
}
