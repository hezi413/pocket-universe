import {objectTypes} from './desk.js'
import {retargetSource} from './edits.js'
import {forms,nouns as names} from './projection.js'

const $=id=>document.getElementById(id)
const percent=n=>n*100+'%'
const frame=$('sourceFrame'),plan=$('plan'),popup=$('mapping'),form=$('correction')
function outline([l,t,r,b]){
  Object.assign($('bounds').style,{left:percent(l/1000),top:percent(t/1000),width:percent((r-l)/1000),height:percent((b-t)/1000)})
}
function coords(e){
  const rect=frame.getBoundingClientRect()
  const unit=f=>Math.min(1000,Math.max(0,Math.round(f*1000)))
  return [unit((e.clientX-rect.left)/rect.width),unit((e.clientY-rect.top)/rect.height)]
}
function move([l,t,r,b],x,y){
  const w=r-l,h=b-t
  const left=Math.max(0,Math.min(1000-w,Math.round(x-w/2)))
  const top=Math.max(0,Math.min(1000-h,Math.round(y-h/2)))
  return [left,top,left+w,top+h]
}
function drawMap(spec,current){
  const {sources,frame:{x,z,w,d}}=spec.projection
  const left=x-w/2,top=z-d/2
  // The map and the photo share a crop, even when a shoreline extends
  // past the picture. Use the measured contact point for upright objects.
  const pairs=sources.map(o=>({u:o.u/1000,v:o.v/1000,X:(o.x-left)/w,Y:(o.z-top)/d}))
  const padX=Math.max(0,...pairs.flatMap(p=>[p.u,p.X].map(n=>Math.abs(n-.5)-.45)))
  const padY=Math.max(0,...pairs.flatMap(p=>[p.v,p.Y].map(n=>Math.abs(n-.5)-.45)))
  const width=1+2*padX,height=1+2*padY
  for(const pane of [frame,plan])Object.assign(pane.style,{
    left:percent(padX/width),width:percent(1/width),top:percent(padY/height),height:percent(1/height)
  })
  const aspect=k=>popup.style.setProperty('--map-aspect',k*width/height)
  const ratio=current.program.photoAspect
  aspect(Number.isFinite(ratio)&&ratio>0?ratio:4/3)
  popup.classList.toggle('crowded',sources.length>=8)
  const img=$('original'),shapes=$('sourceShapes'),marks=$('sourceMarks')
  img.hidden=!current.jpeg
  shapes.replaceChildren()
  marks.replaceChildren()
  plan.replaceChildren()
  if(current.jpeg){
    img.onload=()=>aspect(img.naturalWidth/img.naturalHeight)
    img.src='data:image/jpeg;base64,'+current.jpeg
  }else{
    img.onload=null
    img.removeAttribute('src')
  }
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
  svg.setAttribute('viewBox',[left,top,w,d].join(' '))
  svg.setAttribute('preserveAspectRatio','none')
  svg.setAttribute('aria-hidden','true')
  plan.append(svg)
  function shape(type,attrs){
    const el=document.createElementNS(svg.namespaceURI,type)
    for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v)
    svg.append(el)
    return el
  }
  for(const land of spec.lands)shape('polygon',{points:land.outline.join(' '),class:'island'})
  for(const l of spec.links)shape('line',{x1:l.a.x,y1:l.a.z,x2:l.b.x,y2:l.b.z,class:'path'})
  const footprints=[]
  for(const o of sources){
    if(!current.jpeg){
      const [l,t,r,b]=o.bbox,box=document.createElement('div')
      Object.assign(box.style,{left:percent(l/1000),top:percent(t/1000),width:percent((r-l)/1000),
        height:percent((b-t)/1000),borderColor:o.color,background:o.color+'35'})
      shapes.append(box)
    }
    const paint={fill:o.color,transform:'translate('+o.x+' '+o.z+') rotate('+(-o.yaw*180/Math.PI)+')'}
    footprints.push(o.round?shape('ellipse',{...paint,rx:o.w/2,ry:o.d/2}):
      shape('rect',{...paint,x:-o.w/2,y:-o.d/2,width:o.w,height:o.d,rx:.14}))
  }
  const line=shape('line',{class:'displacement'})
  const mark=shape('circle',{class:'origin',r:.24})
  function difference(n,negative,positive,unit){
    if(Math.abs(n)<.0005)return ''
    return (n<0?negative:positive)+(Math.abs(n)*100).toFixed(1)+'% '+unit
  }
  return {pairs,select(i){
    const p=pairs[i],o=sources[i]
    if(!p)return
    const dx=p.X-p.u,dy=p.Y-p.v
    const offsets=[difference(dx,'左移','右移','图宽'),difference(dy,'上移','下移','图高')].filter(Boolean)
    $('mapPair').textContent=(i+1)+' · '+o.sourceName+' → '+o.name
    if(!offsets.length)offsets.push('落点与标注位置重合')
    footprints.forEach((el,k)=>el.classList.toggle('selected',k===i))
    if(o.round&&o.h)offsets.push('高宽比 '+(o.h/o.w).toFixed(1)+'∶1')
    if(o.box)offsets.push('占地长宽比 '+(Math.max(o.w,o.d)/Math.min(o.w,o.d)).toFixed(1)+'∶1')
    if(o.scale<.995)offsets.push('为通行缩至 '+Math.round(o.scale*100)+'%')
    $('mapOffset').textContent=offsets.join(' · ')
    const x0=left+w*p.u,z0=top+d*p.v
    line.setAttribute('x1',x0);line.setAttribute('y1',z0)
    line.setAttribute('x2',o.x);line.setAttribute('y2',o.z)
    mark.setAttribute('cx',x0);mark.setAttribute('cy',z0)
  }}
}
export function showMap({spec,sim},current,dispatch,apply,onSelect){
  const {sources:props,portals}=spec.projection
  const hasSource=!!current.jpeg
  $('mapTitle').textContent=hasSource?'原图对照':'物件映射'
  $('mapOrigin').textContent=hasSource?'桌面原图':'实物位置示意'
  const help='点两图中的编号对照位置。高瓶等立物按靠近底部的位置投射，偏移量按图宽和图高计算。'
  const list=$('objectList'),marks=$('sourceMarks')
  list.replaceChildren()
  const map=drawMap(spec,current)
  let index,bbox,drag,generatedName,applying=false
  function edit(visible){
    const adding=index===props.length
    form.hidden=!visible
    frame.classList.toggle('editing',visible)
    $('revise').textContent=visible?'取消编辑':'校正实物'
    $('mapReadout').hidden=visible
    $('mapHelp').textContent=visible?'在实物图上拖动框选物件，轻点可移动选框。填好下方信息后应用。':help
    const o=props[index]
    $('pointMic').hidden=visible||o?.type!=='prop'
    $('visit').hidden=adding||o.type==='link'
    $('spark').hidden=adding||o.type==='land'||!interact(o)
    $('addObject').hidden=!hasSource||props.length>=16||adding
    $('removeObject').hidden=adding||props.length<=1
    $('mapNote').textContent='在本机重排，无需调用模型。应用后将重新开始本局。'
  }
  function interact(o){
    if(!o)return
    if(o.type==='link')return 'bridge'
    if(o.kind==='landmark')return 'activate'
    return spec.when[o.id]||(o.kind==='volcano'?'erupt':undefined)
  }
  function choose(i,select=true){
    if(applying)return
    const o=props[i]??{bbox:[420,420,580,580],name:'',yaw:0,color:'#ffcc55',object:'mug',form:'spire',parts:[]}
    index=i;bbox=[...o.bbox];drag=null;generatedName=''
    outline(bbox)
    map.select(i)
    if(select&&o.type==='prop')onSelect?.(o.id)
    for(const parent of [list,plan,marks]){
      Array.from(parent.querySelectorAll('button')).forEach((b,j)=>b.setAttribute('aria-pressed',j===i))
    }
    $('objectName').value=o.sourceName||''
    $('objectAngle').value=Math.round(-(o.sourceYaw||0)*180/Math.PI)
    $('objectColor').value=o.color
    $('objectType').replaceChildren(...objectTypes.map(k=>new Option(names[k]||k,k)))
    $('objectType').value=o.object
    $('objectSpell').replaceChildren(...Object.entries(forms).filter(([k])=>k!=='sculpt'||o.parts.length).map(([k,v])=>new Option(v,k)))
    $('objectSpell').value=o.form
    const action=spec.when[o.id]||interact(o)
    $('spark').lastChild.textContent=portals.includes(o.id)?'穿过星门':
      ({bridge:sim.removed.size?'搭桥':'撤桥',erupt:'火山喷发',rain:'切换降雨',flood:'改变潮汐',ride:'乘车'})[action]||
      (sim.active.has(o.id)?'休眠':'唤醒')+(forms[o.form]||'机关')
    edit(!props[i])
    if(!props[i])assignName()
  }
  function assignName(){
    if(props[index]||$('objectName').value!==generatedName)return
    const noun=names[$('objectType').value]||'物件'
    generatedName=noun
    for(let n=2;props.some(o=>o.sourceName===generatedName);n++)generatedName=noun+n
    $('objectName').value=generatedName
  }
  $('objectType').onchange=assignName
  props.forEach((o,i)=>{
    const {u,v,X,Y}=map.pairs[i]
    const title=o.sourceName+' → '+o.name
    for(const [pane,x,y] of [[marks,u,v],[plan,X,Y]]){
      const tag=document.createElement('button')
      tag.textContent=i+1
      tag.title=title
      tag.setAttribute('aria-label',(i+1)+' · '+title)
      Object.assign(tag.style,{left:percent(x),top:percent(y)})
      tag.onclick=e=>{e.stopPropagation();choose(i)}
      pane.append(tag)
    }
    const b=document.createElement('button')
    const type=names[o.object]
    b.textContent=(i+1)+' · '+(o.sourceName.includes(type)||o.object==='custom'?'':type+' / ')+title
    b.onclick=()=>choose(i)
    list.append(b)
  })
  $('pointMic').onclick=()=>{
    onSelect(props[index].id,'core')
    popup.close()
    $('mic').click()
  }
  $('original').draggable=false
  frame.onclick=e=>{
    if(!form.hidden)return
    const [x,y]=coords(e)
    const nearest=props.map(({bbox:[l,t,r,b]},i)=>{
      const inside=x>=l&&x<=r&&y>=t&&y<=b
      const {u,v}=map.pairs[i]
      return {i,d:Math.hypot(x/1000-u,y/1000-v)+(inside?0:2)}
    }).sort((a,b)=>a.d-b.d)[0]
    choose(nearest.i)
  }
  frame.onpointerdown=e=>{
    if(form.hidden||!e.isPrimary||e.button!==0)return
    frame.setPointerCapture(e.pointerId)
    drag={id:e.pointerId,start:coords(e),old:bbox}
  }
  frame.onpointermove=frame.onpointerup=e=>{
    if(!drag||e.pointerId!==drag.id)return
    const [u,v]=drag.start,[x,y]=coords(e)
    bbox=Math.abs(u-x)>=10&&Math.abs(v-y)>=10?
      [Math.min(u,x),Math.min(v,y),Math.max(u,x),Math.max(v,y)]:move(drag.old,x,y)
    outline(bbox)
    if(e.type==='pointerup')drag=null
  }
  frame.onpointercancel=()=>{if(drag){bbox=drag.old;outline(bbox);drag=null}}
  $('revise').onclick=()=>{
    if(form.hidden){edit(true);$('correct').scrollIntoView({block:'nearest'})}
    else choose(props[index]?index:0)
  }
  $('addObject').onclick=()=>{
    choose(props.length)
    frame.scrollIntoView({block:'nearest'})
  }
  for(const [id,op] of [['visit','go'],['spark','activate']]){
    $(id).onclick=()=>{popup.close();dispatch({op:id==='spark'?interact(props[index]):op,target:props[index].id})}
  }
  async function save(remove){
    if(applying)return
    const program=structuredClone(current.program),previous=props[index]
    const img=$('original')
    if(hasSource&&img.naturalHeight&&!program.photoAspect)program.photoAspect=img.naturalWidth/img.naturalHeight
    const name=$('objectName').value.trim()
    if(!remove&&(!name||props.some(o=>o.id!==previous?.id&&o.sourceName===name))){
      $('mapNote').textContent='请填写不重复的实物名';return
    }
    const form=$('objectSpell').value,changed=previous?.form!==form
    retargetSource(program,previous,remove||changed?null:name)
    if(remove){
      if(!previous||props.length===1)return
      program.objects.splice(index,1)
    }else{
      const worldName=changed?forms[form]:previous.name
      program.objects[index]=[$('objectType').value,name,...bbox,Number($('objectAngle').value),
        $('objectColor').value,previous?.accent||'#fff4ce',form,worldName]
      if(form==='sculpt')program.objects[index].push(current.program.objects[index][11])
    }
    if(remove||changed)delete program.story
    if(remove||!previous)delete program.regions
    applying=$('correct').disabled=$('removeObject').disabled=true
    try{await apply(program);popup.close()}
    catch(error){$('mapNote').textContent=error.message}
    finally{applying=$('correct').disabled=$('removeObject').disabled=false}
  }
  form.onsubmit=e=>{e.preventDefault();save(false)}
  $('removeObject').onclick=()=>save(true)
  choose(Math.max(0,props.findIndex(o=>o.id===sim.selected)),false);popup.showModal()
}
