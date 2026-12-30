// The model builders use local coordinates. Bake a static assembly once, leaving
// moving parts (wheels, rotors, limbs) in their own coordinate frames.
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

export const pi = Math.PI, tau = 2 * pi
export const ink = '#21314f', brass = '#ffb540', light = '#fff2b2', copper = '#b96635'
export const both = [-1, 1]
export const vec = (x,y,z) => new T.Vector3(x,y,z)
export const tint = (c, b, t) => new T.Color(c).lerp(new T.Color(b), t)
export function random(seed) {
  let n = (seed >>> 0) || 1
  return () => (n = Math.imul(n, 1664525) + 1013904223 >>> 0) / 4294967296
}
export function place(parent, o, x=0, y=0, z=0) {
  parent?.add(o)
  o.position.set(x,y,z)
  return o
}
export const group = (p,x,y,z) => place(p,new T.Group(),x,y,z)
export function part(p, geo, color, x=0, y=0, z=0, lit=false) {
  const mat = lit ? new T.MeshBasicMaterial({color}) : new T.MeshStandardMaterial({color,roughness:.67})
  const o = place(p,new T.Mesh(geo,mat),x,y,z)
  o.receiveShadow = o.castShadow = !lit
  return o
}
export function box(p,x,y,z,w,h,d,c,r=0,lit=false) {
  const geo = r ? new RoundedBoxGeometry(w,h,d,1,r) : new T.BoxGeometry(w,h,d)
  return part(p,geo,c,x,y,z,lit)
}
export const orb = (p,x,y,z,r,c,lit=false) => part(p,new T.SphereGeometry(r,12,8),c,x,y,z,lit)
export const gem = (p,x,y,z,r,c,lit=false) => part(p,new T.IcosahedronGeometry(r),c,x,y,z,lit)
export const tube = (p,x,y,z,a,b,h,c,n=12,lit=false) => part(p,new T.CylinderGeometry(a,b,h,n),c,x,y,z,lit)
export const ring = (p,x,y,z,r,d,c,lit=false) => part(p,new T.TorusGeometry(r,d,6,28),c,x,y,z,lit)
export function beam(p,a,b,r,c,n=8,lit=false) {
  const A = vec(...a), B = vec(...b), mid = A.clone().lerp(B,.5)
  const o = tube(p,mid.x,mid.y,mid.z,r,r,A.distanceTo(B),c,n,lit)
  o.quaternion.setFromUnitVectors(vec(0,1,0),B.sub(A).normalize())
  return o
}
export function stripe(p,pts,r,c,lit=false) {
  const path = new T.CatmullRomCurve3(pts.map(a=>vec(...a)))
  return part(p,new T.TubeGeometry(path,pts.length*3,r,5),c,0,0,0,lit)
}
// A tiny radial mask shared by lamplight sprites and soft contact shadows.
const pixels=new Uint8Array(64*64*4)
for(let i=0;i<4096;i++){
  const r=Math.hypot((i%64-31.5)/32,(Math.floor(i/64)-31.5)/32)
  pixels.set([255,255,255,255*Math.max(0,1-r*r)**3],i*4)
}
const mask=new T.DataTexture(pixels,64,64)
mask.magFilter=mask.minFilter=T.LinearFilter
mask.needsUpdate=true
export function halo(g,x,y,z,size,color,opacity=.45) {
  const material=new T.SpriteMaterial({map:mask,color,opacity,transparent:true,depthWrite:false,blending:T.AdditiveBlending})
  const sprite=place(g,new T.Sprite(material),x,y,z)
  sprite.raycast=()=>{}
  sprite.scale.setScalar(size)
  return sprite
}
export function shade(g,size) {
  const material=new T.MeshBasicMaterial({map:mask,color:ink,transparent:true,opacity:.45,depthWrite:false})
  const o=place(g,new T.Mesh(new T.PlaneGeometry(size,size),material),0,.009,0)
  o.raycast=()=>{}
  o.rotation.x=-pi/2
  return o
}
export function bake(g) {
  const batches = [[],[]]
  g.updateWorldMatrix(true,true)
  const inv = g.matrixWorld.clone().invert()
  g.traverse(o=>{
    if (!o.isMesh) return
    const a = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry
    a.applyMatrix4(inv.clone().multiply(o.matrixWorld))
    a.deleteAttribute('uv')
    const colors = new Float32Array(a.attributes.position.count*3)
    for(let i=0;i<colors.length;i+=3) o.material.color.toArray(colors,i)
    a.setAttribute('color',new T.BufferAttribute(colors,3))
    batches[o.material.isMeshBasicMaterial ? 1 : 0].push(a)
  })
  g.clear()
  batches.forEach((bits,i)=>{
    if (!bits.length) return
    const o = part(g,mergeGeometries(bits),'#ffffff',0,0,0,!!i)
    o.material.vertexColors = true
  })
  return g
}
