import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {observe} from '../src/workshop/desk.js'
import {compile} from '../src/workshop/program.js'
import {proportions,photoTilt,fitsShore} from '../src/workshop/proportions.js'
import {gapBetween,gapToSegment} from '../src/workshop/footprint.js'
import {dimensions} from '../src/workshop/art-district.js'
import {summit} from '../src/workshop/art-summit.js'
import {model} from '../src/workshop/art.js'

const studio=JSON.parse(readFileSync(new URL('../examples/workshop/studio.json',import.meta.url)))
const near=(a,b,eps=1e-6)=>assert.ok(Math.abs(a-b)<eps,a+' differs from '+b)

test('projecting the inferred footprint back through the overview preserves tilt and aspect',()=>{
  for(const degrees of [0,19,-19,45,-45,78,90]){
    // Form an axis-aligned observation of a 6 x 1.5 rectangle on a 20 x 20 plane.
    const theta=degrees*Math.PI/180,c=Math.abs(Math.cos(theta)),s=Math.abs(Math.sin(theta))
    const yaw=Math.atan2(Math.sin(theta)*Math.sin(photoTilt),Math.cos(theta))
    const bbox=[0,0,(c*6+s*1.5)*50,(s*6+c*1.5)*50]
    const o=proportions({w:6,d:1.5,bbox,object:'keyboard',yaw},{w:20,d:20})
    near(Math.atan2(Math.sin(o.yaw)*Math.sin(photoTilt),Math.cos(o.yaw)),yaw)
    near(o.w/o.d,4)
    assert.ok(o.box&&!o.round)
  }
})

test('measurement and source orientation survive a manual edit to a thin, angled object',()=>{
  const image={title:'风谷',objects:[['tube','斜放软管',100,300,580,520,-21,'#abcdef','#fbede5','mill','风车']]}
  const source=()=>compile(image,711).projection.sources[0]
  const first=source()
  assert.ok(first.w/first.d>3)
  near(first.sourceYaw,21*Math.PI/180)
  image.objects[0][6]=21
  const next=source()
  near(next.yaw,-first.yaw)
  near(next.w,first.w)
  near(next.d,first.d)
  image.objects[0][4]=370
  assert.ok(source().w<first.w)
})

test('the studio retains its scale hierarchy and proportions while reserving walking space',()=>{
  for(const geography of ['isles','valley','sky','rift']){
    const spec=compile({...studio.program,geography},studio.seed)
    const {props,projection,links,lands}=spec
    const item=k=>projection.sources.find(o=>o.object===k)
    const keys=item('keyboard'),calc=item('calculator'),screen=item('monitor'),bottle=item('bottle')
    assert.ok(keys.w>1.6*calc.w&&screen.w>1.25*keys.w)
    assert.ok(keys.w>2*keys.d&&calc.w>2*calc.d&&screen.w>4*screen.d)
    assert.ok(bottle.round&&bottle.h>2*bottle.w&&bottle.h>2*item('jar').h)
    assert.ok(item('tissue').yaw<0&&item('tube').yaw>0)
    for(const [i,p] of props.entries()){
      assert.ok(fitsShore(lands.find(o=>o.id===p.land),p,.669))
      for(const q of props.slice(0,i))assert.ok(gapBetween(p,q)>.85)
      for(const link of links)assert.ok(gapToSegment(p,link)>link.width/2+.12)
      if(!p.sourceKind)continue
      const src=projection.sources.find(o=>o.id===p.id)
      for(const k of ['w','d','h','yaw','box','round'])assert.equal(src[k],p[k])
      const raw=observe(studio.program.objects[src.i],src.i,studio.seed)
      const target=proportions(raw,projection.frame,src.sourceYaw)
      assert.ok(src.scale>0&&src.scale<=1)
      for(const k of ['w','d','h'])near(p[k],target[k]*src.scale)
    }
  }
})

test('a tall volcano meets its collision height and the bridge is visible beside it',()=>{
  const spec=compile(studio.program,studio.seed)
  const p=spec.props.find(o=>o.kind==='volcano')
  const core=model(p,spec),root=summit(p,spec,core)
  const {radius,height}=dimensions(root)
  near(height,p.h,.01)
  near(radius,p.r,.05)
  near(core.scale.x,core.scale.y)
  near(core.scale.x,core.scale.z)
  assert.ok(spec.links.length)
  for(const l of spec.links){
    const x=(l.a.x+l.b.x)/2
    assert.ok(Math.abs(x-p.x)>p.r+l.width/2)
  }
})
