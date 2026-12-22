import test from 'node:test'
import assert from 'node:assert/strict'
import {supports,Journey} from '../src/bridge.js'
import {detect,hue} from '../src/detector.js'
function advance(trip,seconds,signal){
  for(let i=0;i<Math.round(seconds*60);i++)trip.update(1/60,signal)
  return trip.state
}
test('both ends of the pencil must touch the two islands',()=>{
  assert.deepEqual(supports(0,0,0),[true,true])
  assert.deepEqual(supports(-1,0,0),[true,false])
  assert.deepEqual(supports(1,0,0),[false,true])
  assert.deepEqual(supports(0,0,1.3),[false,false])
})
test('one end and early withdrawal cannot send the bot across',()=>{
  const t=new Journey()
  assert.equal(advance(t,2,false),'waiting')
  assert.equal(advance(t,.5,true),'waiting')
  assert.equal(advance(t,4,false),'waiting')
  assert.equal(advance(t,.94,true),'lighting')
  assert.equal(advance(t,2,false),'waiting')
})
test('crossing pauses on occlusion and returns to shore after withdrawal',()=>{
  const t=new Journey()
  assert.equal(advance(t,2,false),'waiting')
  assert.equal(advance(t,3,true),'crossing')
  const paused=t.t
  advance(t,.3,null);assert.equal(t.t,paused)
  advance(t,.5,true);assert.ok(t.t>paused)
  assert.equal(advance(t,2,false),'waiting')
  assert.equal(advance(t,8,true),'won')
  t.reset();assert.equal(t.state,'approach')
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
