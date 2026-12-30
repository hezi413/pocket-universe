// Static panoramas are painted only on resize or when switching worlds.
// Keep the top 15% dark for the scene title, including at phone widths.
import {random,tau} from './art-forms.js'

const vistas={
  sakura:['#211439','#4f305b','#b75788','#ffaf9c','#d786b8','#382650'],
  desert:['#231639','#512739','#a04039','#ffb74f','#cc5747','#3e2444'],
  snow:['#091636','#163962','#305f90','#b2f5f6','#499abf','#142a56']
}

export function paintVariant(canvas,w,h,theme,seed) {
  const palette=vistas[theme]
  if(!palette)return false
  canvas.width=w;canvas.height=h
  const c=canvas.getContext('2d'),rand=random(seed),unit=Math.min(w,h)
  const winter=theme==='snow',spring=theme==='sakura'
  const sky=c.createLinearGradient(0,0,0,h)
  ;[0,.14,.3,.54,.73,1].forEach((t,i)=>sky.addColorStop(t,palette[i]))
  c.fillStyle=sky;c.fillRect(0,0,w,h)

  if(winter){
    // Aurora ribbons, drawn as a continuous field rather than particle streaks.
    for(let x=0;x<w;x+=2){
      const u=x/w,low=h*(.244+.066*Math.cos(u*8)+.024*Math.sin(u*13))
      const g=c.createLinearGradient(x,low-h*.18,x,low+h*.03)
      g.addColorStop(0,'#66f8ee00');g.addColorStop(.88,'#54ffce95');g.addColorStop(1,'#58f5f500')
      c.fillStyle=g;c.globalAlpha=(.69+.25*rand())*Math.min(1,u*2)
      c.fillRect(x,low-h*.18,2,h*.21)
    }
    c.globalAlpha=1
  }else{
    const x=w*.662,y=h*.232,r=unit*(spring?.053:.073)
    const glow=c.createRadialGradient(x,y,r,x,y,4*r)
    glow.addColorStop(0,spring?'#ffeab098':'#ffc258aa');glow.addColorStop(1,'#ffa57200')
    c.fillStyle=glow;c.fillRect(0,0,w,h)
    c.fillStyle=spring?'#fff5ce':'#ffe68d'
    c.beginPath();c.arc(x,y,r,0,tau);c.fill()
    for(let j=0;j<19;j++){
      c.fillStyle=spring?'#ffccce50':'#ffbb6e38'
      c.beginPath();c.ellipse(w*rand(),h*(.18+.25*rand()),w*(.055+.077*rand()),unit*(.001+.003*rand()),0,0,tau);c.fill()
    }
  }
  // Distant mountain ridges, or rolling amber dunes.
  for(let layer=0;layer<4;layer++){
    c.fillStyle=palette[3-layer]
    c.globalAlpha=.34+layer*.135
    c.beginPath();c.moveTo(0,h)
    const n=winter?51:105
    for(let i=0;i<=n;i++){
      const u=i/n
      const y=.38+layer*.138+.069*Math.sin(11*u-layer*2.3)+.024*Math.cos(u*29+layer)
      c.lineTo(w*u,h*(y+(winter?(rand()-.5)*.094:0)))
    }
    c.lineTo(w,h);c.closePath();c.fill()
  }
  for(let i=0;i<(winter?235:70);i++){
    const u=rand(),v=.1+rand()*.71,r=.95+rand()**3*unit*.004
    c.fillStyle=winter?'#effaff':spring?'#ffd2df':'#fff0a2'
    c.globalAlpha=.3+.56*rand()
    c.beginPath();c.ellipse(u*w,v*h,spring?r*1.75:r,spring?r*.72:r,rand()*tau,0,tau);c.fill()
  }
  c.globalAlpha=1
  const veil=c.createLinearGradient(0,0,0,Math.min(h*.34,168))
  veil.addColorStop(0,palette[0]+'8c');veil.addColorStop(.58,palette[0]+'59');veil.addColorStop(1,palette[0]+'00')
  c.fillStyle=veil;c.fillRect(0,0,w,h)
  return true
}

// The panorama follows the generated palette as well as the physical scene.
// Keep the main silhouette to the sides of the miniature, including on mobile.
export function paintHorizon(canvas,w,h,{theme,palette,seed}){
  if(!palette)return false
  canvas.width=w;canvas.height=h
  const c=canvas.getContext('2d'),rand=random(seed^71847)
  const [night,sky,ground,water,glow]=palette
  const ash=theme==='ash',neon=theme==='neon',deep=theme==='abyss'
  const unit=Math.min(w,h),cx=w*(w<h?.77:.832),cy=h*(w<h?.227:.268),r=unit*.068
  const skyFill=c.createLinearGradient(0,0,0,h)
  for(const [v,col] of [[0,night],[.11,night],[.435,sky],[.68,ground],[1,water]])skyFill.addColorStop(v,col)
  c.fillStyle=skyFill
  c.fillRect(0,0,w,h)
  function disk(x,y,size,color){
    c.fillStyle=color;c.beginPath();c.arc(x,y,size,0,tau);c.fill()
  }
  const light=c.createRadialGradient(cx,cy,0,cx,cy,r*4)
  light.addColorStop(0,'#fffbe1')
  light.addColorStop(.25,glow+'e6')
  light.addColorStop(.33,sky+'ad')
  light.addColorStop(1,sky+'00')
  c.fillStyle=light;c.fillRect(0,0,w,h)
  if(!deep){
    disk(cx,cy,r*1.025,glow)
    if(ash){
      disk(cx-r*.04,cy-r*.052,r*.943,night)
      for(let i=0;i<118;i++){
        const a=rand()*tau,u=r*(1+rand()*.117)
        disk(cx+u*Math.cos(a),cy+u*Math.sin(a),rand()*1.7,'#fff2b486')
      }
    }else if(neon){
      c.fillStyle=night;for(let i=0;i<7;i++)c.fillRect(cx-r,cy+i*r*.15,2*r,1+i*.56)
    }
  }
  for(let i=0;i<180;i++){
    const x=w*rand(),y=h*(.092+rand()*.51)
    if(deep){
      c.beginPath();c.arc(x,y,.4+rand()**4*7,0,tau);c.strokeStyle=glow+'42';c.stroke()
    }else if(ash||neon){
      c.beginPath();c.ellipse(x,y,w*(.017+.062*rand()),.45+unit*.006*rand(),-.025,0,tau)
      c.fillStyle=rand()>.46?night+'23':sky+'38';c.fill()
    }else disk(x,y,1.4*rand(),glow+'99')
  }
  if(deep){
    for(let i=0;i<24;i++){
      const x=w*rand()
      c.beginPath();c.moveTo(x,0);c.lineTo(x+rand()*w*.085,0)
      c.lineTo(x-w*.29,h*.85);c.lineTo(x-w*.33,h*.85);c.fillStyle=glow+'09';c.fill()
    }
  }
  for(let j=0;j<4;j++){
    const horizon=h*(.474+j*.105)
    c.save();c.globalAlpha=.33+j*.15
    c.fillStyle=j===0?water:night
    c.beginPath();c.moveTo(0,h)
    for(let i=0;i<=90;i++){
      const x=i/90
      c.lineTo(w*x,horizon-h*(.063*Math.cos(x*12+j*7)+.042*rand()))
    }
    c.lineTo(w,h);c.closePath();c.fill()
    if(ash||neon){
      for(let x=-5;x<w;){
        const width=unit*(.014+rand()*.047),height=unit*(.012+rand()**2*.195)
        const y=horizon+unit*.1-height,dx=rand()*width
        c.save();c.translate(x,y+height)
        if(ash)c.rotate((rand()-.5)*.29)
        c.fillStyle=night
        c.fillRect(0,-height,width,height+unit*.09)
        c.fillRect(dx*.6,-height-unit*.02,width*.4,unit*.03)
        if(rand()>.5){
          c.fillRect(width*.42,-height-unit*.062,1.9,unit*.07)
          disk(width*.42,-height-unit*.062,1.2,glow)
        }
        if(ash){
          c.fillStyle=night
          for(let i=0;i<7;i++)c.fillRect(i*width/7,-height-rand()*15,width/7+1,17)
        }
        for(let t=0;t<height;t+=7)if(rand()>(ash?.89:.48)){
          c.fillStyle=glow;c.fillRect(width*.19,-height+t,width*(rand()*.5+.03),1.42)
        }
        if(neon&&rand()>.55){c.fillStyle=glow;c.fillRect(width*.12,-height,2,height*.84)}
        c.restore()
        x+=width*(.89+.44*rand())
      }
    }
    c.restore()
  }
  if(ash){
    for(let i=0;i<245;i++){
      const x=rand()*w,y=h*(.131+.869*rand())
      c.fillStyle=i%4?glow+'b0':night+'a8'
      c.save();c.translate(x,y);c.rotate(-.82)
      c.fillRect(0,0,rand()**4*6+1,rand()*1.5+.4)
      c.restore()
    }
  }
  const fog=c.createLinearGradient(0,0,0,h)
  fog.addColorStop(0,'#060711c4');fog.addColorStop(.215,'#03051500');fog.addColorStop(.56,'#06081803');fog.addColorStop(1,'#03030bb0')
  c.fillStyle=fog;c.fillRect(0,0,w,h)
  return true
}
