import {clamp,photoLayout} from './map.js'
import {command} from './sim.js'
const $=id=>document.getElementById(id)
export function inputs({enter,changeWater,dismiss,fromWorkshop}){
  const canvas=$('editor'),ctx=canvas.getContext('2d'),video=$('video')
  const photo=document.createElement('canvas'),pc=photo.getContext('2d')
  let marks=[],drag=null,stream=null,request=null,id=0,rec=null,origin=''
  const guide=s=>$('guide').textContent=s
  function stop(){
    ++id;request?.abort();request=null
    stream?.getTracks().forEach(t=>t.stop());stream=null;video.srcObject=null
    rec?.abort();rec=null;drag=null
    $('camera').textContent='打开相机';$('detect').disabled=false;$('listen').disabled=false
    for(const k of ['editor','video','generate','detect'])$(k).hidden=true
    guide('');$('heard').textContent=''
  }
  function paint(){
    ctx.drawImage(photo,0,0)
    const w=canvas.width,h=canvas.height
    ctx.lineWidth=4;ctx.font='bold 22px sans-serif'
    marks.forEach(({x,z},i)=>{
      const cx=x*w,y=z*h,c=['#5dffe2','#c3a1ff','#ffda66','#ffda66'][i]
      if(i===3){
        ctx.beginPath();ctx.moveTo(marks[2].x*w,marks[2].z*h);ctx.lineTo(cx,y);ctx.strokeStyle=c;ctx.stroke()
      }
      ctx.fillStyle='#0b1c39cd';ctx.strokeStyle=c
      if(i<2){ctx.strokeRect(cx-w*.128,y-h*.169,w*.256,h*.338)}
      ctx.beginPath();ctx.arc(cx,y,14,0,Math.PI*2);ctx.fill();ctx.stroke()
      const tx=clamp(cx-34,0,w-68),ty=y>65?y-56:y+20
      ctx.fillRect(tx,ty,69,32);ctx.fillStyle=c;ctx.fillText(['书 A','书 B','笔端','笔端'][i],tx+10,ty+24)
    })
  }
  function show(src,w,h,source){
    stop();origin=source
    const scale=940/Math.max(w,h)
    canvas.width=photo.width=Math.round(w*scale)
    canvas.height=photo.height=Math.round(h*scale)
    pc.drawImage(src,0,0,canvas.width,canvas.height)
    marks=[[.235,.5],[.765,.5],[.34,.55],[.66,.55]].map(([x,z])=>({x,z}))
    $('editor').hidden=$('generate').hidden=false
    guide('拖动圆点对齐两本书和笔的两端。')
    const token=id
    if(location.protocol!=='file:'){
      fetch('/api/models').then(res=>res.json()).then(data=>{
        if(token===id&&data.api?.configured)$('detect').hidden=false
      }).catch(()=>{})
    }
    paint()
  }
  if(fromWorkshop){
    history.replaceState(null,'',location.pathname)
    const task=id
    const image=new Image()
    image.onload=()=>{
      if(task===id)show(image,image.naturalWidth,image.naturalHeight,'工坊照片')
    }
    const unavailable=()=>{if(task===id)guide('无法读取工坊照片，请重新导入。')}
    image.onerror=unavailable
    try{
      const jpeg=sessionStorage.getItem('pocket.tidePhoto')
      sessionStorage.removeItem('pocket.tidePhoto')
      if(jpeg?.startsWith('/9j/'))image.src='data:image/jpeg;base64,'+jpeg
      else unavailable()
    }catch{unavailable()}
  }
  $('import').onclick=()=>$('file').click()
  $('file').onchange=async e=>{
    const file=e.target.files[0];e.target.value='';if(!file)return
    const task=++id
    try{
      const src=await createImageBitmap(file)
      if(task===id)show(src,src.width,src.height,'照片')
      src.close()
    }catch{guide('照片无法读取，请换用 JPG 或 PNG。')}
  }
  $('camera').onclick=async()=>{
    if(stream){
      if(video.videoWidth)show(video,video.videoWidth,video.videoHeight,'相机')
      return
    }
    stop();const task=id
    try{
      const v=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}},audio:false})
      if(task!==id){v.getTracks().forEach(t=>t.stop());return}
      stream=v;video.srcObject=v;video.hidden=false;await video.play()
      if(task===id)$('camera').textContent='拍下桌面'
    }catch{if(task===id){stop();guide('无法使用相机，可以导入照片或试用示意图。')}}
  }
  $('demo').onclick=()=>{
    const c=document.createElement('canvas')
    c.width=640;c.height=400
    const d=c.getContext('2d')
    d.fillStyle='#d9bd9a';d.fillRect(0,0,640,400)
    for(const [x,col] of [[57,'#177478'],[402,'#664898']]){
      d.fillStyle='#f3ecd6';d.fillRect(x+4,80,176,253)
      d.fillStyle=col;d.fillRect(x,69,180,251)
      d.fillStyle='#efe8d9';d.fillRect(x+7,69,3,251)
      d.font='14px serif';d.fillText('THE FOREST',x+41,127)
    }
    d.strokeStyle='#ffc41d';d.lineWidth=15;d.beginPath();d.moveTo(165,213);d.lineTo(455,193);d.stroke()
    d.fillStyle='#eb5466';d.fillRect(454,185,12,15)
    show(c,640,400,'示意图')
  }
  $('detect').onclick=async()=>{
    if(!confirm('通过 Next Router 将这张照片发送给 gpt-6.1-terra 定位书和笔？将消耗额度。'))return
    request=new AbortController();const token=++id
    $('detect').disabled=true;guide('云端模型正在定位书和笔，可随时拖动标记改为手动。')
    const input=document.createElement('canvas')
    input.width=input.height=980
    const q=input.getContext('2d'),r=980/Math.max(photo.width,photo.height)
    const dx=(980-photo.width*r)/2,dy=(980-photo.height*r)/2
    q.fillStyle='#dad1bd';q.fillRect(0,0,980,980);q.drawImage(photo,dx,dy,980-dx*2,980-dy*2)
    try{
      const res=await fetch('/vision',{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({cloud:true,jpeg:input.toDataURL('image/jpeg',.88).split(',')[1]}),signal:request.signal})
      if(!res.ok)throw Error()
      const {boxes}=await res.json()
      if(token!==id)return
      const pt=(x,z)=>({x:clamp((x*980-dx)/(980-dx*2),.015,.985),z:clamp((z*980-dy)/(980-dy*2),.015,.985)})
      for(const [i,v] of boxes.entries()){
        if(!v)continue
        const [x,z,x2,z2]=v
        if(i<2)marks[i]=pt((x+x2)/2,(z+z2)/2)
        else{
          marks[2]=pt(x,(z+z2)/2);marks[3]=pt(x2,(z+z2)/2)
        }
      }
      guide('已定位 '+boxes.filter(Boolean).length+'/3 个物品。请校正书心、笔端和斜度，缺失项保留初始标记。')
      paint()
    }catch{if(token===id)guide('云端识别不可用，请直接拖动标记校正。')}
    finally{if(token===id)$('detect').disabled=false}
  }
  function point(e){
    const b=canvas.getBoundingClientRect()
    return {x:clamp((e.clientX-b.x)/b.width,0,1),z:clamp((e.clientY-b.y)/b.height,0,1)}
  }
  canvas.onpointerdown=e=>{
    const p=point(e)
    drag=marks.map((m,i)=>[Math.hypot(m.x-p.x,(m.z-p.z)*canvas.height/canvas.width),i]).sort((a,b)=>a[0]-b[0])[0][1]
    request?.abort();id++;$('detect').disabled=false;guide('校正后点「生成我的世界」。笔端应落在两本书的内侧。')
    canvas.setPointerCapture(e.pointerId)
    marks[drag]=p;paint()
  }
  canvas.onpointermove=e=>{if(drag!==null){marks[drag]=point(e);paint()}}
  canvas.onpointercancel=canvas.onpointerup=()=>{drag=null}
  $('generate').onclick=()=>{
    const [a,b,l,r]=marks.map(p=>({...p,z:p.z*canvas.height/canvas.width}))
    const len=Math.hypot(r.x-l.x,r.z-l.z)
    if(len<.08){guide('两个笔端太近，请重新标记');return}
    try{
      const m=photoLayout([a,b,{x:(l.x+r.x)/2,z:(l.z+r.z)/2,len,a:Math.atan2(Math.sign(r.x-l.x||1)*(r.z-l.z),Math.abs(r.x-l.x))}])
      const transition={photo,marks,rect:canvas.getBoundingClientRect()}
      dismiss();enter(m,origin+'生成',false,transition)
    }catch(e){guide(e.message)}
  }
  $('listen').onclick=()=>{
    const Engine=window.SpeechRecognition||window.webkitSpeechRecognition
    const say=t=>$('heard').textContent=t
    if(!Engine){say('浏览器不支持语音，请使用按钮。');return}
    try{
      const r=rec=new Engine();r.lang='zh-CN'
      r.onresult=e=>{
        if(rec!==r)return
        const text=e.results[0][0].transcript,rate=command(text)
        if(!rate)say('听到「'+text+'」，没有修改世界。')
        else{dismiss();changeWater(rate,text)}
      }
      r.onerror=()=>{if(rec===r)say('未获取语音，请重试或使用按钮。')}
      r.onend=()=>{$('listen').disabled=false}
      r.start();say('正在听…');$('listen').disabled=true
    }catch{say('无法启动语音，请用涨水、退水按钮。')}
  }
  return stop
}
