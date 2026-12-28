import {Vector3} from 'three'
import {clamp,lerp,local} from './map.js'

// Reuse the background canvas above WebGL only during the photo handoff.
// Photo pixels never enter the map, history, GLB files or saved game.
export function transition(canvas){
  const ctx=canvas.getContext('2d')
  canvas.style.pointerEvents='none'
  canvas.hidden=true
  return (src,elapsed,m,land,cam)=>{
    if(!src||elapsed>=1.18){
      if(!canvas.hidden){canvas.hidden=true;canvas.width=1;canvas.height=1}
      return
    }
    canvas.hidden=false
    canvas.style.zIndex=1
    const w=innerWidth,h=innerHeight
    if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
    ctx.clearRect(0,0,w,h)
    const {photo,rect,marks}=src
    const progress=clamp((elapsed-.08)/.61,0,1)
    const f=progress*progress*(3-2*progress)
    ctx.globalAlpha=1-f
    ctx.drawImage(photo,rect.left,rect.top,rect.width,rect.height)
    ctx.globalAlpha=clamp((1.18-elapsed)/.43,0,1)
    const project=(mark,point)=>{
      const p=new Vector3().copy(point).project(cam)
      return [lerp(rect.left+mark.x*rect.width,(1+p.x)*w/2,f),
        lerp(rect.top+mark.z*rect.height,(1-p.y)*h/2,f)]
    }
    const books=[0,1].sort((a,b)=>marks[a].x-marks[b].x)
    ctx.lineWidth=3;ctx.lineJoin='round'
    books.forEach((id,i)=>{
      const b=i?m.R:m.L,mark=marks[id]
      ctx.strokeStyle=id?'#ecd0ff':'#91ffeb'
      ctx.beginPath()
      for(const [x,z] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
        const pt={x:mark.x+.128*x,z:mark.z+.169*z}
        ctx.lineTo(...project(pt,local(b,2.5*x,2*z)))
      }
      ctx.closePath();ctx.stroke()
    })
    const [l,r]=marks.slice(2).sort((a,b)=>a.x-b.x)
    ctx.strokeStyle='#ffdb61';ctx.lineWidth=5;ctx.lineCap='round'
    ctx.beginPath();ctx.moveTo(...project(l,land.pl));ctx.lineTo(...project(r,land.pr));ctx.stroke()
    ctx.globalAlpha=1
  }
}
