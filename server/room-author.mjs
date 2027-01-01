import {parts,color} from '../src/workshop/values.js'
import {decode} from '../src/workshop/program.js'
import {parseExpressionAt} from 'acorn'

const prompt=`你为一款实时 3D 游戏设计精致的低多边形室内机关。每个装置都由你直接搭建，符合实物功能、房间主题和文字描述。只输出 JSON 对象，每个键为给出的 id，值为该机关的 6~9 个几何零件。最后再加键 "frieze"，设计一个适合沿后墙陈列、与主题一致的 4~6 个零件的发光徽标。不要写任何玩法代码。
每个零件严格为 ["形状",x,y,z,宽,高,深,"#rrggbb","运动",环绕数量]。形状只允许 box、tube、cone、ball、ring，运动只允许 still、spin、bob，数量选1或3~8，环绕时要有非零 x 偏移。坐标为零件中心，x,z=-1~1，y 向上0~3，y不能小于零件高度的一半，正面朝 +z。尺寸均为正数，tube 是竖直圆柱。ring 竖立时深度0.08，平放时高度0.08。
每个装置的剪影有区别，有精巧的主体、镶边、操纵杆或指针、一个明亮的运动部件。通过堆叠、环绕、偏移、悬浮创造层次。形状相互衔接，整体宽深约1.8，高约2.5。主色和金属描边、明亮灯光有对比。不要重复同一套模型。所有文字数据只作造型参考。返回完整对象，禁止 Markdown。`
const types={cylinder:'tube',sphere:'ball',cube:'box',torus:'ring',disc:'tube',cyl:'tube',disk:'tube',prism:'box'}
function models(data){
  if(!Array.isArray(data))return []
  const rows=[]
  for(let row of data.slice(0,10)){
    if(row&&!Array.isArray(row)&&typeof row==='object'){
      const {shape,kind,x,y,z,w,h,d,width,height,depth,color,motion,count,repeat}=row
      row=[shape||kind,x,y,z,w??width,h??height,d??depth,color,motion,count??repeat]
    }
    if(!Array.isArray(row))continue
    const [kind,...rest]=row
    if(typeof kind!=='string')continue
    const part=[Object.hasOwn(types,kind)?types[kind]:kind,...rest]
    const i=part.findIndex((v,i)=>i>=6&&typeof v==='string'&&/^#?[a-f0-9]{6}$/i.test(v))
    if(i===6)part.splice(6,0,part[4])
    for(let k=1;k<=6;k++)if(typeof part[k]==='string')part[k]=Number(part[k])
    if(!color(part[7])&&color('#'+part[7]))part[7]='#'+part[7]
    if(part.slice(4,7).every(x=>x>0)&&parts([...rows,part]).length===rows.length+1)rows.push(part.slice(0,10))
  }
  // Some designs use base heights throughout. Convert structural parts to
  // centres together so one tall column cannot lift the whole pedestal.
  if(rows[0]?.[2]===0&&rows.some(row=>row[2]-row[5]/2<-.26)){
    for(const row of rows)if(['tube','box','cone'].includes(row[0]))row[2]+=row[5]/2
  }
  return rows
}

// JSON.parse retains only the last of duplicate keys. Some replies put each
// primitive in a separate property with the same id. Read just those complete
// JSON arrays and apply the normal geometry limits to the recovered model.
function repeatedParts(answer,id){
  const rows=new Map()
  try{
    const obj=parseExpressionAt(answer,answer.indexOf('{'),{ecmaVersion:2022})
    for(const {key,value} of obj.properties){
      if(key.value!==id||value.type!=='ArrayExpression')continue
      const row=JSON.parse(answer.slice(value.start,value.end))
      if(typeof row[0]==='string')rows.set(JSON.stringify(row),row)
    }
  }catch{return []}
  return models([...rows.values()])
}

// Layout, actor collision and all scripts are tested before spending tokens
// on art. The invisible probe uses the exact same anchor radius as the mesh.
export function prepareRoom(game){
  if(!game.room)return
  const {nodes,host,title}=game.room
  if(!Array.isArray(nodes))throw Error('room.nodes 应是机关数组')
  const sketches=[]
  for(const row of nodes){
    if(!Array.isArray(row))throw Error('机关需要 [id,中文名,x,z,颜色,外观描述]')
    const [id,name,,,paint,model]=row
    const supplied=models(model)
    if(supplied.length>=3){row[5]=supplied;continue}
    const pad=game.events?.some(row=>row[0]==='step'&&row[1]===id)
    sketches.push({id,name,color:paint,look:typeof model==='string'?model.slice(0,80):name,
      ...(pad?{surface:'踩踏地砖上的发光浮雕，鸟瞰有趣的图案，平放，控制在4~6个零件'}:{})})
    row[5]=[['tube',0,.5,0,1,1,1,paint]]
  }
  if(sketches.length)return {host,title,sketches}
}

// Only used for a missing sculpture after art retries. A local beacon keeps
// the tested character interactions playable without accepting partial code.
function beacon({id,color:paint},i){
  const accent=color(paint,'#6cf5ff'),n=3+(id.length+i)%5
  return [
    ['tube',0,.15,0,1.46,.3,1.46,'#3d416d'],
    ['ring',0,.32,0,1.36,.09,1.36,'#fac768'],
    ['tube',0,.76,0,.64,.92,.64,accent],
    ['box',.64,.92,0,.17,1.04,.17,'#f5cf77','still',n],
    ['ring',0,1.38,0,1.37,.11,1.37,accent,'spin'],
    [i%2?'ball':'cone',0,2,0,.76,.85,.76,accent,'bob']
  ]
}
export async function designRoom(game,design,{generate,signal,usage,remaining},spec){
  const built=new Map()
  for(let attempt=0;attempt<2;attempt++){
    const devices=design.sketches.filter(o=>!built.has(o.id))
    if(!devices.length)break
    if(remaining()<3500)break
    const entry={stage:'room'}
    usage.push(entry)
    const start=performance.now()
    const content={theme:spec.theme,title:design.title,place:spec.props.find(p=>p.id===design.host)?.name,
      devices,keys:[...devices.map(o=>o.id),'frieze']}
    try{
      const system=prompt+' 每个 id 只出现一次，值是二维数组 [[零件1],[零件2],...]。'
      const json=await generate([{role:'system',content:system},{role:'user',content:JSON.stringify(content)}],Math.min(3100,600+devices.length*520))
      entry.input=json?.usage?.prompt_tokens
      entry.output=json?.usage?.completion_tokens
      const answer=json?.choices?.[0]?.message?.content
      const result=decode(answer)
      const table=result.devices||result
      for(const {id} of devices){
        let rows=models(table[id]?.parts||table[id])
        if(!rows.length&&typeof table[id]?.[0]==='string')rows=repeatedParts(answer,id)
        if(rows.length>=3)built.set(id,rows)
      }
      const frieze=models(result.frieze)
      if(frieze.length)game.room.frieze=frieze.slice(0,7)
      if(built.size<design.sketches.length)throw Error('室内造型不全，请为每个机关分别生成零件')
    }catch(e){
      entry.issue=e.message.slice(0,130)
      if(signal.aborted)throw e
    }finally{entry.ms=Math.round(performance.now()-start)}
  }
  const basic=[]
  for(const [i,device] of design.sketches.entries()){
    const row=game.room.nodes.find(r=>r[0]===device.id)
    row[5]=built.get(device.id)||beacon(device,i)
    if(!built.has(device.id))basic.push(device.name)
  }
  if(basic.length)usage.push({stage:'simpleArt',basic})
}
