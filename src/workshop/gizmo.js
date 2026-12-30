// Gizmo 0.3.4 adapters. Headless means *we* supply the camera, clock and renderer.
// Import only the runtime slice (aliases in build.mjs), not the editor/Node file APIs.
import {createHeadlessECSContext} from 'gizmo/automation/headlessContext'
import {getResource,setResource,getModule,addSystem,runSystems,clearECS} from 'gizmo/core/ecs'
import {spawn} from 'gizmo/core/spawn'
import {Transform} from 'gizmo/core/components/Transform'
import {syncObject3DTransformFromECS} from 'gizmo/core/systems/bodyRendering'
import {getAllEntities,deleteWorld,removeEntity} from 'bitecs'
import * as T from 'three'
import {simulate} from './simulation.js'
import {model} from './art.js'
import {cliff,crossing,ghostCrossing} from './art-cliffs.js'
import {landmark} from './art-projection.js'
import {district} from './art-district.js'
import {grade} from './art-direction.js'
import {dress} from './art-edits.js'
import {playArt,rewardArt} from './art-play.js'
import {roomModel} from './art-room.js'
import {summit} from './art-summit.js'

const shapeDefs={
  ball:['sphere',{radius:.5}],box:['roundedBox',{radius:.1,segments:2}],
  tube:['cylinder',{radius:.5,height:1}],cone:['cone',{radius:.5,height:1}],
  ring:['torus',{majorRadius:.43,minorRadius:.07}]
}
const registeredMeshes=new WeakSet()
// Only data from the allowlisted program reaches Gizmo's module resolver.
function sculpture(ctx,parts,r,car=false){
  const root=new T.Group(), movers=[]
  const meshes=getModule(ctx,'mesh')
  for(const [index,p] of parts.entries()){
    const [type,params]=shapeDefs[p.kind]
    const [w,h,d]=p.size,ring=p.kind==='ring'
    const thin=ring&&Math.min(w,h,d)<.11*Math.max(w,h,d)
    const geometry=meshes.get(meshes.resolve({type,params:thin?{majorRadius:.472,minorRadius:.028}:params}))
    registeredMeshes.add(geometry)
    const group=new T.Group()
    root.add(group)
    if(!car)group.userData.part='piece'+index
    const material=new T.MeshStandardMaterial({color:p.color,roughness:.4,metalness:p.kind==='ring'?.65:.18})
    if(p.motion==='bob'){material.emissive.set(p.color);material.emissiveIntensity=.36}
    if(ring){material.emissive.set(p.color);material.emissiveIntensity=.38}
    for(let j=0;j<p.repeat;j++){
      const part=new T.Mesh(geometry,material),angle=2*Math.PI*j/p.repeat
      part.position.set(p.x,p.y,p.z).applyAxisAngle(T.Object3D.DEFAULT_UP,angle)
      part.rotation.y=angle
      // Gizmo has already rotated the torus onto the XZ plane. Only turn
      // it upright when the requested thin axis is X or Z.
      if(ring){
        const thickness=thin?.056:.14
        const wire=(size,u,v)=>Math.min(Math.min(u,v)*1.6,size/thickness)
        part.rotation.order='YXZ'
        if(d<Math.min(h,w)*.46){
          part.rotation.x=Math.PI/2
          part.scale.set(w,wire(d,w,h),h)
        }else if(w<Math.min(h,d)*.46){
          part.rotation.z=Math.PI/2
          part.scale.set(h,wire(w,h,d),d)
        }else part.scale.set(w,wire(h,w,d),d)
      }else part.scale.set(w,h,d)
      part.castShadow=part.receiveShadow=true
      group.add(part)
    }
    let phase=0
    if(p.motion==='spin'){
      // One part spins on its own axle. Radial copies rotate as a unit.
      const pivot=p.repeat===1?group.children[0]:group
      movers.push(dt=>{
        phase+=dt*(group.userData.speed??1)
        pivot.rotation.y=phase*.9
        if(p.kind==='ring'&&p.size[1]<Math.min(p.size[0],p.size[2])*.46)
          pivot.rotation.z=.17*Math.sin(phase*1.25+index)
      })
    }
    if(p.motion==='bob')movers.push(dt=>{
      phase+=dt*(group.userData.speed??1)
      group.position.y=.075*Math.sin(phase*3)
    })
  }
  // Keep the boarding aperture and the footprint clear, including during spin.
  const bounds=new T.Box3().setFromObject(root),size=bounds.getSize(new T.Vector3())
  let radius=0
  for(const p of parts){
    const extent=p.kind==='box'?Math.hypot(p.size[0],p.size[2]):Math.max(p.size[0],p.size[2])
    radius=Math.max(radius,Math.hypot(p.x,p.z)+.5*extent)
  }
  root.scale.setScalar(Math.min(r/radius,3.4/size.y))
  root.position.y=-bounds.min.y*root.scale.y
  if(car){
    // Fit a generated shell to the standard seat/chassis. Keep the long axis along X.
    const center=bounds.getCenter(new T.Vector3())
    root.scale.set(1.72/size.x,Math.min(.93/size.y,1.8),1.04/size.z)
    root.position.set(.61-center.x*root.scale.x,.69-bounds.min.y*root.scale.y,-center.z*root.scale.z)
  }
  const result=new T.Group()
  result.add(root)
  let last=0
  result.userData.update=s=>{
    const dt=Math.max(0,s.t-last)*(result.userData.speed??1)
    last=s.t
    movers.forEach(fn=>fn(dt))
  }
  return result
}

function disposeTree(root){
  const geometries=new Set(),materials=new Set()
  root.traverse(node=>{
    if(node.isInstancedMesh)node.dispose()
    if(node.isLight)node.shadow?.dispose()
    if(node.geometry&&!registeredMeshes.has(node.geometry))geometries.add(node.geometry)
    if(node.material)for(const m of [].concat(node.material))materials.add(m)
  })
  for(const g of geometries)g.dispose()
  for(const m of materials){m.map?.dispose();m.dispose()}
}
export async function createRuntime(spec){
  const ctx=await createHeadlessECSContext()
  ctx.isPlaying=true
  setResource(ctx,'editorMode',false)
  setResource(ctx,'metadata',{title:spec.title,description:spec.story})
  const {worldRoot,scene}=ctx.three,objects=getResource(ctx,'renderObjects')
  scene.add(worldRoot)
  const records=[],rocks=[]
  let sim
  function dispose(){
    sim?.dispose()
    disposeTree(scene)
    for(const eid of getAllEntities(ctx))removeEntity(ctx,eid)
    clearECS(ctx)
    ctx.rapier.world.free()
    deleteWorld(ctx)
  }
  function geometry(item){
    if(spec.room&&item.type!=='actor')return roomModel(item,spec,(parts,r)=>sculpture(ctx,parts,r))
    if(spec.projection){
      if(item.type==='land')return cliff(item,spec)
      if(item.type==='prop'&&item.sourceKind){
        const core=item.kind==='landmark'?landmark(item,spec):
          item.kind==='sculpt'?sculpture(ctx,item.parts,item.r):model(item,spec)
        core.userData.part='core'
        const node=item.box?district(item,spec,core):summit(item,spec,core)
        node.rotation.y=item.yaw
        return node
      }
      if(item.kind==='landmark')return landmark(item,spec)
      if(item.type==='link'){
        const deck=crossing(item,spec)
        if(!item.pencil)return deck
        const wrapper=new T.Group(),ghost=ghostCrossing(item,spec)
        const target=new T.Mesh(new T.BoxGeometry(Math.hypot(item.a.x-item.b.x,item.a.z-item.b.z),.15,item.width),
          new T.MeshBasicMaterial({colorWrite:false,depthWrite:false}))
        ghost.add(target)
        wrapper.add(ghost,deck)
        wrapper.userData.update=s=>{
          ghost.visible=s.removed.has(item.id)
          deck.visible=!ghost.visible
          if(ghost.visible)ghost.userData.update(s)
        }
        return wrapper
      }
    }
    return item.kind==='sculpt'?sculpture(ctx,item.parts,item.r):model(item,spec)
  }
  function drawItem(item){
    let node=geometry(item)
    if(item.type==='prop'&&!spec.room){
      let core=node.children.find(o=>o.userData.part==='core')
      if(!core&&(item.extra||item.reactions||spec.game)){
        core=node
        node=new T.Group()
        node.add(core)
        node.userData.update=s=>core.userData.update?.(s)
      }
      grade(node,item,spec)
      dress(node,core||node,item,spec,(parts,r)=>sculpture(ctx,parts,r))
    }
    if(item.type==='vehicle'&&spec.rail.kind==='custom'){
      const body=sculpture(ctx,spec.rail.body,1,true)
      node.add(body)
      const gears=node.userData.update
      node.userData.update=s=>{gears?.(s);body.userData.update(s)}
    }
    if(item.type==='land'||item.type==='prop')node.position.set(item.x,0,item.z)
    if(item.type!=='prop'&&!spec.room)grade(node,item,spec)
    if(item.type==='prop')rewardArt(node,item)
    node.userData.item=item
    return node
  }
  function add(item){
    const node=drawItem(item)
    const {position:p,quaternion:q,scale:v}=node
    const id=spawn(ctx,{Info:{name:item.name||item.id,description:item.type},
      Transform:{x:p.x,y:p.y,z:p.z,qx:q.x,qy:q.y,qz:q.z,qw:q.w,sx:v.x,sy:v.y,sz:v.z}})
    objects.set(id,node);worldRoot.add(node)
    const record={item,node,id}
    records.push(record)
    return record
  }
  function move({id},p){
    Transform.x[id]=p.x;Transform.y[id]=p.y;Transform.z[id]=p.z
    Transform.qy[id]=Math.sin((p.yaw||0)/2);Transform.qw[id]=Math.cos((p.yaw||0)/2)
    if(p.r)Transform.sx[id]=Transform.sy[id]=Transform.sz[id]=p.r
    syncObject3DTransformFromECS(ctx,id)
  }
  try{
    sim=simulate(ctx.rapier.world,spec)
    setResource(ctx,'simulation',sim)
    const base=add({id:'weather',type:'atmosphere'})
    for(const item of [...spec.lands,...spec.links,...spec.props])add(item)
    if(spec.rail)add(spec.rail)
    const vehicle=spec.rail&&add({id:'vehicle',type:'vehicle',name:'列车'})
    const actor=add({id:'actor',type:'actor',name:'伙伴'})
    const feedback=playArt(spec,worldRoot)
    function sync(){
      feedback(sim)
      const size=spec.actorScale||1
      Transform.sx[actor.id]=Transform.sy[actor.id]=Transform.sz[actor.id]=size
      move(actor,sim.actor)
      if(vehicle)move(vehicle,sim.vehicle)
      while(rocks.length<sim.rocks.length)rocks.push(add({type:'rock',id:'rock'+rocks.length}))
      rocks.forEach((o,i)=>{
        o.node.visible=!!sim.rocks[i]
        if(o.node.visible)move(o,sim.rocks[i])
      })
      for(const {item,node} of records){
        if(item.type==='link'&&!item.pencil)node.visible=!sim.removed.has(item.id)
        node.userData.update?.(sim)
      }
    }
    // The same ECS records, rigid bodies, clocks and current journey survive
    // art changes. Build replacements before disposing any visible objects.
    function redraw(target){
      const dirty=records.filter(({item})=>target?target instanceof Set?target.has(item):item===target:
        ['prop','land','link','rail','vehicle','atmosphere'].includes(item.type))
      const nodes=dirty.map(({item})=>drawItem(item))
      dirty.forEach((record,i)=>{
        const previous=record.node
        record.node=nodes[i]
        const {x,y,z}=record.node.scale
        Transform.sx[record.id]=x;Transform.sy[record.id]=y;Transform.sz[record.id]=z
        objects.set(record.id,record.node)
        worldRoot.add(record.node)
        previous.removeFromParent()
        disposeTree(previous)
      })
      sync()
    }
    // All three wheeled shells use the same Rapier carriage, door and seat.
    // Replacing the drawing leaves velocity, passengers and queued trips intact.
    function changeShell(kind){
      const rail=spec.rail
      if(!rail||rail.kind==='boat'||!['steam','tram','custom'].includes(kind)||
        (kind==='custom'&&!rail.body.length))throw Error('此线路没有这种车体')
      if(kind===rail.kind)return
      rail.kind=kind
      redraw(vehicle.item)
    }
    addSystem(ctx,c=>getResource(c,'simulation').step())
    // Sync once per rendered frame even after several physics steps.
    sync()
    return {ctx,spec,scene,sim,records,extents:base.node.userData.extents,dispose,sync,changeShell,redraw,
      step:()=>runSystems(ctx)}
  }catch(e){dispose();throw e}
}
