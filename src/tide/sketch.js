import {clamp,defaultIsland} from './map.js'
import {workshopVoice} from '../workshop/voice.js'

const palette = [
  [/红|red/i,'#f25641'], [/黄|金|yellow|gold/i,'#ffbd36'], [/绿|green/i,'#36c89b'],
  [/紫|purple/i,'#aa85ff'], [/粉|pink/i,'#ff83b7'], [/蓝|blue/i,'#4187ee'],
  [/橙|orange/i,'#ff9237'], [/白|white/i,'#fff9db'], [/黑|black/i,'#304758']
]

// A sketch is inert unless its description names a supported use.
export function interpret(description) {
  const text = description.trim()
  if (!text) return {key:'island',color:'#f8d599',summary:'默认生成小岛，填写用途可以改变它的能力'}
  const color = palette.find(([pattern])=>pattern.test(text))?.[1] ?? '#ed603b'
  const decorative = /仅供观赏|只是装饰|不能|不可|不许|禁止|不让|无法|不能载|不要坐|不能坐|decorative|cannot|can't/i.test(text)
  if (!decorative && /船|艇|竹筏|木筏|渡轮|载人|摆渡|水上载具|坐.*过河|渡河|划水|boat|ferry|raft|canoe/i.test(text)) {
    const speed = /慢|缓|龟速|slow/i.test(text) ? .24 : /快|高速|fast|speed/i.test(text) ? 2.6 : 1.35
    const pace = speed<1 ? '慢船' : speed>2 ? '快船' : '渡船'
    return {key:'boat',color,speed,summary:pace+' · 自动靠岸，机器人会比较过河时间'}
  }
  if (!decorative && /岛|平台|石头|垫脚|落脚|踏板|踩|站上|跳板|跳到|荷叶|island|platform/i.test(text))
    return {key:'island',color,summary:'落脚点 · 机器人可以跳上去，再跳向对岸'}
  return {key:'sculpture',color,summary:'水上雕塑 · 保留草图外形，写上「可载人」或「能踩」可赋予用途'}
}

export function creation(map, pos, strokes, description) {
  const {key, color, speed} = interpret(description)
  const value = {strokes,description:description.trim()||'小岛',color}
  if (key==='boat') {
    value.bank = pos.bank==='R'||(pos.bank!=='L' && pos.x>(map.L.x+map.R.x)/2) ? 'R' : 'L'
    value.speed = speed
  } else if (key==='island') Object.assign(value, defaultIsland(map))
  return {key,value}
}

export function sketchPanel(open, commit) {
  const el = id=>document.getElementById(id)
  const canvas=el('sketch'), ctx=canvas.getContext('2d'), input=el('description')
  const strokes=[]
  let pointer=null
  const voice=workshopVoice({
    mic:el('describeMic'),input,dictation:true,
    icon(button,kind){
      button.querySelector('use').setAttribute('href',kind==='cancelMic'?'#i-pause':'#i-voice')
    },
    toast(message){
      paint()
      if(message)el('ability').textContent=message
    }
  })
  el('modal').addEventListener('close',voice.cancel)
  function paint() {
    ctx.clearRect(0,0,canvas.width,canvas.height)
    const spec=interpret(input.value)
    ctx.lineJoin=ctx.lineCap='round'
    ctx.strokeStyle='#163e51'
    ctx.fillStyle=spec.color+'cc'
    for (const stroke of strokes) {
      ctx.beginPath()
      for (const [x,y] of stroke) ctx.lineTo(x,y)
      ctx.fill()
      ctx.strokeStyle='#fff9d7'
      ctx.lineWidth=6
      ctx.stroke()
      ctx.strokeStyle='#163e51'
      ctx.lineWidth=3
      ctx.stroke()
    }
    el('eraseStroke').disabled=!strokes.length||pointer!==null
    el('makeObject').disabled=input.readOnly||pointer!==null||!strokes.length
    el('ability').textContent=strokes.length||input.value.trim()?spec.summary:'在水面画出轮廓，再描述用途。留空生成小岛。'
  }
  function resize() {
    const rect=canvas.getBoundingClientRect()
    if(!rect.width||!rect.height)return
    const width=Math.round(rect.width),height=Math.round(rect.height)
    const scale=Math.min(width/canvas.width,height/canvas.height)
    for(const line of strokes)for(const point of line){
      point[0]=(point[0]-canvas.width/2)*scale+width/2
      point[1]=(point[1]-canvas.height/2)*scale+height/2
    }
    canvas.width=width
    canvas.height=height
    paint()
  }
  window.addEventListener('resize',resize)
  function record(event) {
    const rect=canvas.getBoundingClientRect()
    const x=clamp((event.clientX-rect.left)*canvas.width/rect.width,0,canvas.width)
    const y=clamp((event.clientY-rect.top)*canvas.height/rect.height,0,canvas.height)
    const line=strokes.at(-1), prev=line.at(-1)
    if (prev && Math.hypot(prev[0]-x,prev[1]-y)<4) return
    if (line.length<360) line.push([x,y])
    paint()
  }
  canvas.onpointerdown=e=>{
    if (pointer!==null||e.button!==0||strokes.length>=32) return
    pointer=e.pointerId
    canvas.setPointerCapture(pointer)
    strokes.push([])
    record(e)
  }
  canvas.onpointermove=e=>{if (pointer===e.pointerId) record(e)}
  canvas.onpointerup=e=>{
    if (pointer!==e.pointerId) return
    record(e)
    pointer=null
    if (strokes.at(-1).length===1) {
      const [x,y]=strokes.pop()[0]
      const radius=Math.min(canvas.width,canvas.height)*.04
      strokes.push(Array.from({length:33},(_,i)=>[
        x+radius*Math.cos(i*Math.PI/16),y+radius*Math.sin(i*Math.PI/16)
      ]))
    }
    paint()
  }
  canvas.onlostpointercapture=e=>{
    if (pointer===e.pointerId) {pointer=null;strokes.pop();paint()}
  }
  input.oninput=paint
  el('eraseStroke').onclick=()=>{if (pointer===null) {strokes.pop();paint()}}
  el('sketchSample').onclick=()=>{
    if (pointer!==null) return
    const sample=[[[153,149],[464,149],[406,217],[215,217],[153,149]],
      [[289,149],[289,34],[402,134],[289,134]],[[272,64],[212,134],[272,134],[272,64]]]
    const scale=Math.min(canvas.width/720,canvas.height/550,1)
    strokes.length=0
    for(const line of sample)strokes.push(line.map(([x,y])=>[
      (x-310)*scale+canvas.width/2,(y-126)*scale+canvas.height/2
    ]))
    input.value='红色帆船，小人可以坐船过河'
    paint()
  }
  el('makeObject').onclick=()=>{
    if (el('makeObject').disabled) return
    commit(structuredClone(strokes),input.value)
  }
  input.onkeydown=e=>{
    if(e.key==='Enter'&&!e.isComposing)el('makeObject').click()
  }
  el('cancelSketch').onclick=()=>el('close').click()
  el('create').onclick=()=>{
    pointer=null
    strokes.length=0
    input.value=''
    open()
    resize()
  }
}
