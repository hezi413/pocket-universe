import * as T from 'three'
import {box,group,shape,tube} from '../art.js'
import {berth,deckHeight} from './ferry.js'

// Use the actual polylines both as extrusion contours and as raised ink.
// Even an open stroke with no interior leaves a visible mark.
function relief(root,lines,color,depth) {
  lines.forEach((line,i)=>{
    const path = line.map(([x,y])=>new T.Vector2(x,y))
    const z = i*.002
    if (Math.abs(T.ShapeUtils.area(path))>.002) {
      const geometry=new T.ExtrudeGeometry(new T.Shape(path),{depth,bevelEnabled:false})
      shape(root,geometry,i%2?'#fff1c8':color,0,0,z-depth)
    }
    const curve=new T.CurvePath()
    for(let j=1;j<path.length;j++) {
      const point=p=>new T.Vector3(p.x,p.y,z+.006)
      curve.add(new T.LineCurve3(point(path[j-1]),point(path[j])))
    }
    if (curve.getLength()>.001) {
      const ink=new T.TubeGeometry(curve,Math.min(180,Math.max(20,path.length*2)),.018,5,false)
      shape(root,ink,'#174657',0,0,0)
    }
  })
}

function bounds(points) {
  const xs=points.map(p=>p[0]), ys=points.map(p=>p[1])
  const left=Math.min(...xs), top=Math.min(...ys)
  return {left,top,w:Math.max(1,Math.max(...xs)-left),h:Math.max(1,Math.max(...ys)-top)}
}

function buildSketch(root,item,key) {
  const {strokes,color}=item
  const {left,top,w,h}=bounds(strokes.flat())
  const x=u=>(u-left)/w-.5
  const y=v=>.5-(v-top)/h
  if(key==='boat'){
    // Widest stroke forms the hull in side view. Additional strokes become
    // upright reliefs on the far gunwale, behind the passenger.
    const hull=strokes.reduce((a,b)=>bounds(a).w>=bounds(b).w?a:b)
    const base=bounds(hull)
    const hullPoints=hull.map(([u,v])=>[1.76*x(u),.34-.42*(v-base.top)/base.h])
    const side=group(root,0,0,.34)
    relief(side,[hullPoints],color,.68)
    const rig=group(root,-.16,0,-.25)
    const detailScale=1.14/Math.max(h*.62,base.top-top)
    const lowerScale=.42/Math.max(base.h,top+h-base.top)
    const details=strokes.filter(stroke=>stroke!==hull).map(stroke=>
      stroke.map(([u,v])=>[1.76*x(u),.34+(base.top-v)*(v<base.top?detailScale:lowerScale)]))
    relief(rig,details,'#ffe497',.065)
    box(root,0,.19,0,1.20,.34,.63,color,.105)
    box(root,0,deckHeight-.034,0,1.32,.068,.72,'#ffdf97',.03)
    box(root,.20,deckHeight+.035,.055,.45,.11,.4,'#a24b2c',.045)
    box(root,0,.315,.36,1.45,.052,.05,'#fff2ca',.022)
    for (const u of [-.46,.46]) {
      const ring=shape(root,new T.TorusGeometry(.072,.025,6,16),'#fff9de',u,.196,.374)
      ring.rotation.y=.1
    }
    return
  }
  const span=key==='island'?1.85:1.65
  const factor=span/Math.max(w,h)
  const lines=strokes.map(line=>line.map(([u,v])=>[factor*w*x(u),factor*h*y(v)]))
  if(key==='island'){
    const platform=group(root)
    platform.rotation.x=-Math.PI/2
    relief(platform,lines,color,.24)
    tube(root,0,-.21,0,.43,.29,.38,'#ebb769',16)
    tube(root,0,-1.45,0,.27,.45,2.4,'#628381',12)
  }else{
    tube(root,0,.05,0,.57,.64,.18,'#ffe1a3',24)
    const art=group(root,0,.14+h*factor/2,.11)
    relief(art,lines,color,.22)
  }
}

export function creations(world) {
  const models=['boat','island','sculpture'].map(key=>({key,root:group(world)}))
  return {
    platform:models[1].root,
    update(s,map) {
      for(const model of models){
        const {key,root}=model, item=map[key]
        root.visible=!!item?.strokes
        if(model.strokes!==item?.strokes){
          root.traverse(o=>o.geometry?.dispose())
          root.clear()
          model.strokes=item?.strokes
          if(root.visible)buildSketch(root,item,key)
        }
        if(!root.visible)continue
        if(key==='boat'){
          const sailing=s.aboard && s.plan?.chosen.legs[s.active.i]?.kind==='sail'
          const p=sailing?s.pos:berth(map,item.bank)
          root.position.set(p.x,s.water,p.z)
        }else if(key==='island'){
          root.position.copy(item)
          root.scale.set(item.r,1,item.r)
        }else root.position.set(0,s.water,3.85)
      }
    }
  }
}
