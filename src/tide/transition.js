import {Vector3} from 'three'
import {clamp,lerp,local} from './map.js'

function smooth(t,a,b){
  const u=clamp((t-a)/(b-a),0,1)
  return u*u*(3-2*u)
}

// One clock for the photo, meshes and coastline. Infinity is normal play,
// including a skipped intro or a water edit halfway through the handoff.
export function birthFrame(t){
  const rise=(start,duration)=>1-(1-clamp((t-start)/duration,0,1))**3
  return {
    tilt:lerp(1.14,.59,smooth(t,.25,1.53)),
    books:[0,.075].map(delay=>({
      lift:-2.72*(1-rise(.31+delay,.52)),
      move:smooth(t,.08+delay,.60+delay),
      cover:1-smooth(t,.54+delay,.82+delay),
      outline:1-smooth(t,.73+delay,.99+delay)
    })),
    photo:1-smooth(t,.07,.37),
    binding:smooth(t,.055,.235),
    penMove:smooth(t,.18,.71),
    penHeight:.72*(1-smooth(t,.67,.96)),
    penWidth:rise(.68,.25),
    ink:1-smooth(t,.69,.91),
    bridge:rise(.77,.55),
    station:rise(.97,.42),
    robot:rise(1.17,.51)
  }
}
export const settled=birthFrame(Infinity)

// Replace the crop before it travels far. A real pencil laid across a book
// would otherwise split into three pieces as the covers separate.
function binding(ctx,id){
  ctx.fillStyle=id?'#604984':'#136b70'
  ctx.fillRect(0,0,1,1)
  ctx.fillStyle='#10284255'
  ctx.fillRect(0,0,.085,1)
  ctx.strokeStyle='#ffe4a6'
  ctx.lineWidth=.009
  ctx.lineCap='round'
  ctx.strokeRect(.13,.063,.81,.874)
  ctx.beginPath()
  ctx.moveTo(.065,0);ctx.lineTo(.065,1)
  ctx.moveTo(.445,.44)
  ctx.arc(.535,.44,.09,Math.PI,2*Math.PI)
  ctx.stroke()
  for(const y of [.49,.55,.61]){
    ctx.beginPath()
    ctx.moveTo(.355,y)
    for(let i=0;i<3;i++){
      const x=.355+i*.12
      ctx.bezierCurveTo(x+.045,y-.06,x+.075,y+.06,x+.12,y)
    }
    ctx.stroke()
  }
}

// The orthographic view maps the rectangular selection to a parallelogram.
// Use its actual three projected corners, even for a tilted, off-centre book.
export function bookFace(mark,rect,book,state,project){
  const corner=(x,z)=>{
    const point=local(book,2.5*x,2*z)
    point.y+=state.lift
    const [u,v]=project(point)
    return [lerp(rect.left+(mark.x+.128*x)*rect.width,u,state.move),
      lerp(rect.top+(mark.z+.169*z)*rect.height,v,state.move)]
  }
  const [x,y]=corner(-1,-1),[r,s]=corner(1,-1),[p,q]=corner(-1,1)
  return [r-x,s-y,p-x,q-y,x,y]
}

// Reuse the background canvas above WebGL only during the photo handoff.
// Photo pixels never enter the map, history, GLB files or saved game.
export function transition(canvas){
  const ctx=canvas.getContext('2d')
  canvas.style.pointerEvents='none'
  canvas.hidden=true
  return (src,stage,m,land,cam)=>{
    if(!src||!stage.books[1].outline){
      if(!canvas.hidden){canvas.hidden=true;canvas.width=1;canvas.height=1}
      return
    }
    canvas.hidden=false
    canvas.style.zIndex=1
    const w=innerWidth,h=innerHeight
    if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
    ctx.clearRect(0,0,w,h)
    const {photo,rect,marks}=src
    ctx.globalAlpha=stage.photo
    if(stage.photo)ctx.drawImage(photo,rect.left,rect.top,rect.width,rect.height)
    const project=point=>{
      const p=new Vector3().copy(point).project(cam)
      return [(1+p.x)*w/2,(1-p.y)*h/2]
    }
    const books=[0,1].sort((a,b)=>marks[a].x-marks[b].x)
    ctx.lineWidth=3;ctx.lineJoin='round'
    books.forEach((id,i)=>{
      const b=i?m.R:m.L,mark=marks[id],state=stage.books[i]
      ctx.save()
      ctx.transform(...bookFace(mark,rect,b,state,project))
      ctx.globalAlpha=1
      if(stage.binding<1)ctx.drawImage(photo,(mark.x-.128)*photo.width,(mark.z-.169)*photo.height,
        .256*photo.width,.338*photo.height,0,0,1,1)
      ctx.globalAlpha=state.cover*stage.binding
      if(ctx.globalAlpha)binding(ctx,id)
      ctx.beginPath()
      ctx.rect(0,0,1,1)
      ctx.restore()
      ctx.globalAlpha=state.outline
      ctx.strokeStyle=id?'#c3a1ff':'#5dffe2'
      ctx.stroke()
    })
    const [l,r]=marks.slice(2).sort((a,b)=>a.x-b.x)
    const end=(mark,p)=>{
      const [x,y]=project({...p,y:p.y+stage.penHeight+.015})
      return [lerp(rect.left+mark.x*rect.width,x,stage.penMove),
        lerp(rect.top+mark.z*rect.height,y,stage.penMove)]
    }
    const a=end(l,land.pl),b=end(r,land.pr)
    ctx.globalAlpha=stage.ink
    ctx.strokeStyle='#ffdb61';ctx.lineWidth=5;ctx.lineCap='round'
    ctx.beginPath();ctx.moveTo(...a);ctx.lineTo(...b);ctx.stroke()
    ctx.fillStyle='#fff6c2'
    for(const p of [a,b]){
      ctx.beginPath();ctx.arc(...p,5,0,2*Math.PI);ctx.fill();ctx.stroke()
    }
    ctx.globalAlpha=1
  }
}
