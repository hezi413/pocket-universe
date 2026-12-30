import test from 'node:test'
import assert from 'node:assert/strict'
import {framing,easeFrame} from '../src/tide/framing.js'
import {settled} from '../src/tide/transition.js'
import {defaultIsland,photoLayout} from '../src/tide/map.js'
import {createWorld,step,edit,FAST,SLOW,DT} from '../src/tide/sim.js'

const follow={follow:true}
const screens=[[1280,720],[390,844],[844,390]]
function visible(frame,point,[w,h]){
  const x=.5+(point.x-frame.x)/(frame.h*w/h)
  const y=frame.off-((point.y-frame.y)*Math.cos(settled.tilt)-
    (point.z-frame.z)*Math.sin(settled.tilt))/frame.h
  const top=w<h?.14*h+130:h<530?83:145
  const bottom=h<530?74:149
  assert.ok(x>.025&&x<.975&&y*h>=top&&y*h<=h-bottom,
    JSON.stringify({w,h,x,y,point,frame}))
}

test('flood decision shows the robot, the safe path and predicted failures',()=>{
  for(const screen of screens){
    const s=createWorld()
    const near=framing(s,follow,...screen)
    edit(s,'rate',FAST)
    const before=structuredClone(s)
    const shot=framing(s,follow,...screen)
    assert.ok(shot.h>near.h)
    visible(shot,s.pos,screen)
    for(const leg of s.plan.chosen.legs)visible(shot,leg.b,screen)
    for(const route of s.plan.options)if(route.risk)visible(shot,route.risk,screen)
    assert.deepEqual(s,before)
    for(let i=0;i<150;i++)step(s)
    assert.ok(framing(s,follow,...screen).h<shot.h)
  }
})

test('smoothed shots keep the robot and landing in view through both jumps and low gravity',()=>{
  for(const screen of screens)for(const gravity of [12,6]){
    const s=gravity===12?createWorld():createWorld(photoLayout([
      {x:.24,z:.34},{x:.76,z:.44},{x:.5,z:.39,a:.19,len:.3}
    ]))
    edit(s,'rate',FAST)
    if(gravity===12)edit(s,'island',defaultIsland(s.map))
    else edit(s,'g',gravity)
    const flights=new Set()
    let frame=framing(s,follow,...screen)
    for(let i=0;i<360;i++){
      step(s)
      const prev=frame
      frame=easeFrame(prev,framing(s,follow,...screen),DT)
      visible(frame,s.pos,screen)
      visible(frame,{...s.pos,y:s.pos.y+1.4},screen)
      if(s.flight){
        flights.add(s.flight)
        visible(frame,s.flight.b,screen)
      }
      assert.ok(Math.abs(frame.x-prev.x)<frame.h*screen[0]/screen[1]*.035)
    }
    assert.equal(flights.size,gravity===12?2:1)
    assert.equal(s.active,null)
    assert.ok(Math.abs(frame.x-s.pos.x)<.01)
  }
})

test('airborne edits keep the committed shot until support is checked',()=>{
  const s=createWorld()
  edit(s,'rate',FAST)
  edit(s,'island',defaultIsland(s.map))
  for(let i=0;i<87;i++)step(s)
  assert.ok(s.flight)
  const shot=framing(s,follow,390,844)
  edit(s,'island',null)
  assert.deepEqual(framing(s,follow,390,844),shot)
  for(let i=0;i<48;i++)step(s)
  assert.ok(s.fall)
  assert.deepEqual(framing(s,follow,390,844),framing(s,{},390,844))
})

test('editing, preview and rescue show the full scene, then tracking resumes',()=>{
  const s=createWorld()
  const shot=ui=>framing(s,ui,1280,720)
  const wide=shot({})
  for(const override of [{draw:true},{filter:'bridge'},{birth:1}])
    assert.deepEqual(shot({...follow,...override}),wide)
  edit(s,'rate',SLOW)
  for(let i=0;i<180;i++)step(s)
  edit(s,'pen',{...s.map.pen,z:3})
  assert.ok(s.fall)
  assert.deepEqual(shot(follow),wide)
  for(let i=0;i<120;i++)step(s)
  assert.ok(shot(follow).h<wide.h)
})

test('camera damping has the same response at different frame rates',()=>{
  const s=createWorld()
  const target=framing(s,follow,1280,720)
  const wide=framing(s,{},1280,720)
  const single=easeFrame(wide,target,.1)
  let frame=wide
  for(let i=0;i<6;i++)frame=easeFrame(frame,target,DT)
  for(const key of ['x','y','z','h'])assert.ok(Math.abs(frame[key]-single[key])<1e-9)
})
