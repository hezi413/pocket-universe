import * as T from 'three'
import {batch,group,shape,tube} from '../art.js'
import {clamp} from './map.js'

const white='#fffcf0'
function gull(parent){
  const bird=group(parent)
  const body=group(bird)
  shape(body,new T.IcosahedronGeometry(.099,1),white,0,0,0).scale.set(.79,.81,2.12)
  shape(body,new T.IcosahedronGeometry(.08,1),white,0,.048,.156)
  tube(body,0,.041,.26,.003,.042,.126,'#f39e27',6).rotation.x=Math.PI/2
  tube(body,0,.012,-.185,.05,.105,.223,white,5).rotation.x=Math.PI/2
  batch(body)
  const wings=[]
  for(const side of [-1,1]){
    const wing=group(bird)
    // Shoulder, wrist, and swept primary feathers.
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute([
      0,0,.09, 0,0,-.106, .26,.123,.08, .29,.105,-.077,
      .435,.059,.011, .435,.056,-.093, .588,-.044,-.144
    ],3))
    const colors=[]
    for(let i=0;i<7;i++)colors.push(...new T.Color(i<4?white:i<6?'#b6cbd2':'#294256').toArray())
    geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    geo.setIndex([0,1,2,1,3,2,2,3,4,3,5,4,4,5,6])
    geo.computeVertexNormals()
    shape(wing,geo,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,flatShading:true}),0,0,0)
    wing.scale.x=side
    wings.push(wing)
  }
  return {bird,wings}
}

export function wildlife(world,prop){
  const flock=[gull(world),gull(world),gull(world)]
  const dinghy=prop(world,'boat',0,0,0,.56)
  const wake=group(world)
  for(const sign of [-1,1]){
    for(let i=0;i<4;i++){
      const dash=tube(wake,-.44-i*.189,.012,sign*(.174+i*.063),.009,.018,.15,white,5)
      dash.rotation.z=Math.PI/2
      dash.rotation.y=sign*.31
    }
  }
  batch(wake)
  return (m,water,t,elapsed)=>{
    const visible=clamp((elapsed-1.1)/.66,0,1)
    flock.forEach(({bird,wings},i)=>{
      const side=i===2?1:-1
      const a=t*.289+i*.62
      bird.visible=visible>0
      bird.scale.setScalar(visible*(i===1?.574:.779))
      const bank=i===2?m.R:m.L
      bird.position.set(bank.x+side*(3.85+1.87*Math.cos(a)),
        3.36+.18*Math.sin(a*3)+.25*i,bank.z+.74+1.83*Math.sin(a))
      bird.rotation.set(.077*Math.cos(a*3),Math.atan2(-side*1.87*Math.sin(a),2.01*Math.cos(a)),.25*side,'YXZ')
      const flap=.22+.55*Math.sin(7*t+i)*clamp(Math.sin(t*1.79+i)*2,0,1)
      wings[0].rotation.z=-flap
      wings[1].rotation.z=flap
    })
    // Beyond the buoy line, never on a playable route.
    const a=t*.154-.18
    dinghy.visible=wake.visible=visible>0
    dinghy.scale.setScalar(.59*visible)
    dinghy.position.set(2.38*Math.sin(a),water+.022*Math.cos(t*2.18),5.36+.29*Math.cos(a))
    dinghy.rotation.set(.047*Math.sin(1.41*t),Math.atan2(.29*Math.sin(a),2.38*Math.cos(a)),.04*Math.cos(1.37*t),'YXZ')
    wake.position.copy(dinghy.position)
    wake.position.y=water
    wake.rotation.y=dinghy.rotation.y
    wake.scale.setScalar(visible*(.2+.83*Math.abs(Math.cos(a))))
  }
}
