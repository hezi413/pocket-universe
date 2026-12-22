import test from 'node:test'
import assert from 'node:assert/strict'
import {initial,forecast,spawn,step,supports,stable,separated,simulate,goal,distance} from '../src/physics.js'
import {detect,hue} from '../src/detector.js'

test('walk falls, jump hits the wall, bridge requires a real placement',()=>{
  const w=initial(),before=structuredClone(w)
  const p=forecast(w)
  assert.deepEqual(w,before)
  assert.equal(p.choice,null)
  assert.equal(p.walk.end.status,'fell')
  assert.equal(p.jump.end.collided,true)
  assert.equal(p.bridge.ok,true)
  w.pen=p.proposed
  assert.equal(forecast(w).choice.kind,'bridge')
  assert.deepEqual(supports(w,{x:-1,z:0,a:0}),[true,false])
  assert.deepEqual(supports(w,{x:1,z:0,a:0}),[false,true])
  assert.deepEqual(supports(w,{x:0,z:0,a:1.3}),[false,false])
})

test('gap and gravity change the selected action without moving the start by hand',()=>{
  const w=initial()
  w.g=7
  const low=forecast(w)
  assert.equal(low.choice.kind,'jump')
  assert.ok(low.jump.cmd.reach>low.gap)
  w.g=12
  w.right.x=3.1
  assert.equal(forecast(w).choice.kind,'jump')
  w.left.x=-5.25;w.right.x=5.25
  const far=forecast(w)
  assert.equal(far.proposed,null)
  assert.equal(far.bridge,null)
  assert.equal(far.choice,null)
  w.left.x=-2.9;w.right.x=2.9;w.left.a=w.right.a=0
  assert.equal(separated(w.left,w.right),true)
  w.left.a=.54
  assert.equal(separated(w.left,w.right),false)
})

test('removing support during the crossing changes the outcome',()=>{
  const w=initial(),b=spawn(w)
  w.pen=forecast(w).proposed
  const predicted=forecast(w).choice
  for(let i=0;i<200;i++)step(w,predicted.cmd,b)
  assert.ok(Math.abs(b.x)<.3&&b.y>0&&b.grounded)
  w.pen=null
  for(let i=0;i<160;i++)step(w,predicted.cmd,b)
  assert.equal(b.status,'fell')
  assert.equal(predicted.end.status,'won')
})

test('rotating and shifting books changes contact points and simulated routes',()=>{
  const w=initial()
  w.right.a=.37;w.left.a=-.32;w.right.z=.77;w.left.z=-.43
  w.pen=forecast(w).proposed
  assert.ok(stable(w))
  assert.ok(Math.abs(w.pen.a)>.02)
  assert.equal(simulate(w,'bridge').ok,true)
  w.right.x=5.4
  assert.equal(stable(w),false)
  assert.equal(simulate(w,'bridge'),null)
})

test('the pencil may extend behind the robot on a narrow gap',()=>{
  const w=initial()
  w.left.x=-3.1;w.right.x=3.1
  const p=forecast(w)
  assert.ok(p.bridge.cmd.points[0].x<spawn(w).x)
  assert.equal(p.bridge.ok,true)
  assert.equal(p.choice.kind,'jump')
})

test('the chosen action reaches the goal with matching time over varied layouts',()=>{
  let tried=0
  for(let i=0;i<90;i++){
    const w=initial()
    w.g=i%2?12:7
    w.left.x=-3.4-(i%8)*.21;w.left.z=Math.sin(i)*1.42
    w.right.z=Math.cos(i)*1.51;w.right.a=Math.sin(i/5)*.7
    if(!separated(w.left,w.right))continue
    if(i%3)w.pen=forecast(w).proposed
    const plan=forecast(w)
    if(!plan.choice)continue
    const b=spawn(w)
    for(let n=0;n<1250&&b.status==='moving';n++)step(w,plan.choice.cmd,b)
    assert.equal(b.status,'won')
    assert.equal(b.time,plan.choice.time)
    assert.ok(distance(b,goal(w))<.18)
    tried++
  }
  assert.ok(tried>45)
})

test('test the colour detector on supported, unsupported, occluded and slanted rods',()=>{
  const boxes=[{x:10,y:15,w:50,h:65},{x:130,y:15,w:50,h:65}]
  const pick=hue(250,152,12)
  function rod(x0,x1,slope=0,covered=false){
    const pixels=new Uint8Array(200*100*4)
    for(let x=x0;x<=x1;x++)for(let y=0;y<6;y++){
      if(covered&&x>80&&x<101)continue
      const i=(Math.round(y+40+slope*(x-90))*200+x)*4
      pixels.set([250,152,12,255],i)
    }
    return detect(pixels,200,100,boxes,pick).seen
  }
  assert.equal(rod(28,154),true)
  assert.equal(rod(25,153,.28),true)
  assert.equal(rod(35,98),false)
  assert.equal(rod(75,162),false)
  assert.equal(rod(30,166,0,true),false)
  assert.equal(rod(0,0),false)
  assert.equal(hue(155,155,155),-1)
})
