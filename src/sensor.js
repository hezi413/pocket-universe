import {hue,detect} from './detector.js'
export function cameraControl(update){
  const $=id=>document.getElementById(id)
  const video=$('video'),canvas=$('feed'),ctx=canvas.getContext('2d',{willReadFrequently:true})
  const W=400,H=300
  let stream=null,open=false,run=0,boxes=[],pt=null,target=null,raw,stamp=-1,prev=null
  const guide=t=>{$('guide').textContent=t}
  const hint=()=>guide(boxes.length===2?'放好一支鲜艳的单色笔，点击画面中的笔杆取色。避开黑白色和与背景相近的颜色。':
    '点击'+(boxes.length?'右':'左')+'边书面区域的'+(pt?'右下角':'左上角')+'。请按左、右顺序标定两本书，书边与画面平行。')
  function clear(){
    boxes=[];target=pt=prev=null;raw=null;stamp=-1
    update(true,null);hint()
  }
  function draw(){
    if(!stream)return
    if(video.readyState>=2&&stamp!==video.currentTime){
      stamp=video.currentTime
      ctx.drawImage(video,0,0,W,H)
      raw=ctx.getImageData(0,0,W,H)
      ctx.lineWidth=2
      ctx.strokeStyle='#70fff0';ctx.fillStyle='#70fff02b'
      for(const b of boxes){ctx.strokeRect(b.x,b.y,b.w,b.h);ctx.fillRect(b.x,b.y,b.w,b.h)}
      if(pt){ctx.fillStyle='#ffea72';ctx.fillRect(pt.x-4,pt.y-4,8,8)}
      if(target!==null){
        const d=detect(raw.data,W,H,boxes,target)
        const shifted=d.seen&&prev?.seen&&(Math.abs(d.x0-prev.x0)+Math.abs(d.x1-prev.x1)+Math.abs(d.y0-prev.y0)+Math.abs(d.y1-prev.y1)>18)
        prev=d
        if(d.x0!=null){
          ctx.strokeStyle=d.seen&&!shifted?'#52ffc5':'#ffbb65';ctx.lineWidth=4
          ctx.beginPath();ctx.moveTo(d.x0,d.y0);ctx.lineTo(d.x1,d.y1);ctx.stroke()
          for(let k of [0,1]){ctx.beginPath();ctx.arc(d['x'+k],d['y'+k],7,0,7);ctx.stroke()}
        }
        guide(d.seen&&!shifted?'已连接两本书，请保持笔的位置。':'请让彩色笔杆连续可见，两端分别伸入两个框。可再次点选笔杆重新取色。')
        update(true,{seen:d.seen&&!shifted,angle:Math.atan2(d.y1-d.y0,d.x1-d.x0)*.7,at:performance.now()})
      }
    }
    run=requestAnimationFrame(draw)
  }
  canvas.onclick=e=>{
    if(!raw)return
    const b=canvas.getBoundingClientRect()
    const x=Math.floor(W*(e.clientX-b.left)/b.width),y=Math.floor(H*(e.clientY-b.top)/b.height)
    if(boxes.length===2){
      const i=(y*W+x)*4
      const h=hue(...raw.data.slice(i,i+3))
      if(h<0){guide('所选颜色不够鲜艳，请点击彩色笔杆的中间。');target=null;update(true,null);return}
      target=h;return
    }
    if(pt){
      const area={x:Math.min(x,pt.x),y:Math.min(y,pt.y),w:Math.abs(x-pt.x),h:Math.abs(y-pt.y)}
      pt=null
      if(area.w<20||area.h<18||boxes.length&&area.x<boxes[0].x+boxes[0].w+8){
        guide('书面区域太小或重叠。请重新点击这本书的两个对角。');return
      }
      boxes.push(area)
    }else pt={x,y}
    hint()
  }
  let generation=0
  function close(){
    ++generation
    cancelAnimationFrame(run);stream?.getTracks().forEach(t=>t.stop());stream=null
    video.srcObject=null;ctx.clearRect(0,0,W,H)
    open=false;$('sensor').hidden=true;$('calibrate').hidden=true;$('enable').hidden=false
    $('camera').setAttribute('aria-pressed','false')
    update(false,null)
  }
  function enter(){
    if(open)return
    open=true;$('sensor').hidden=false
    ctx.fillStyle='#111934';ctx.fillRect(0,0,W,H)
    for(const x of [24,250]){
      ctx.fillStyle=x===24?'#237f8e':'#76559e';ctx.fillRect(x,65,126,169)
      ctx.strokeStyle='#a4edea';ctx.lineWidth=2;ctx.strokeRect(x+8,74,110,152)
    }
    ctx.lineWidth=13;ctx.strokeStyle='#ffd059';ctx.lineCap='round'
    ctx.beginPath();ctx.moveTo(92,153);ctx.lineTo(310,153);ctx.stroke()
    ctx.fillStyle='#fff';ctx.textAlign='center';ctx.font='17px sans-serif'
    ctx.fillText('俯视摆放示意',200,271)
    $('camera').setAttribute('aria-pressed','true')
    guide('镜头固定俯拍，两本书左右摆放。准备一支与书和桌面反差明显的彩色笔。开启后按提示标定。')
    update(true,null)
  }
  $('camera').onclick=()=>open?close():enter()
  $('close').onclick=$('back').onclick=close
  $('calibrate').onclick=clear
  $('enable').onclick=async()=>{
    const id=++generation
    try{
      if(!navigator.mediaDevices?.getUserMedia)throw new Error()
      $('enable').disabled=true
      const input=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},aspectRatio:{ideal:4/3}},audio:false})
      if(generation!==id){input.getTracks().forEach(t=>t.stop());return}
      video.srcObject=stream=input
      await video.play()
      if(id!==generation)return
      input.getVideoTracks()[0].onended=()=>{if(id===generation)close()}
      $('calibrate').hidden=false;$('enable').hidden=true;clear();draw()
    }catch{
      if(id!==generation)return
      stream?.getTracks().forEach(t=>t.stop());stream=null
      guide('无法开启摄像头。请检查权限，或通过本机 localhost 打开。也可以返回拖拽模式。')
    }finally{$('enable').disabled=false}
  }
  addEventListener('pagehide',close)
  addEventListener('keydown',e=>{if(open&&e.key==='Escape')close()})
  return {enter,close}
}
