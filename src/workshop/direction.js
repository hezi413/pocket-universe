// Instructions take precedence over the design pass. Keep the observed columns
// immutable; only the chosen role, art direction and playable settings may change.
import {color,list,pick,playerScale} from './values.js'
import {forms,nouns} from './projection.js'

export const themeNames={forest:'晴林',night:'星夜',snow:'极光雪原',desert:'落日沙海',sakura:'樱花',ash:'末日废土',neon:'霓虹都市',abyss:'深海',custom:'自定色调'}
export const themes=Object.keys(themeNames)
const looks=[
  ['ash',/末日|末世|废土|废墟|核冬天|灾后|后启示录|世界毁灭|apocalyp|wasteland|dystopi/i],
  ['neon',/赛博|霓虹|未来都市|cyberpunk|neon/i],
  ['abyss',/海底|深海|水下世界|亚特兰蒂斯|underwater|deep sea|abyss/i],
  ['snow',/雪景|下雪|雪地|雪国|雪原|冰封|寒冬|冰雪|snow|winter/i],
  ['sakura',/樱花|樱岛|樱桃花|sakura|cherry blossom/i],
  ['desert',/沙漠|大漠|沙海|荒漠|desert/i],
  ['night',/夜晚|黑夜|夜空|星夜|深夜|夜景|夜幕|night/i],
  ['forest',/白天|森林世界|晴朗|晴天|春日|forest/i]
]
const negated=/(?:不要|不想|不喜欢|不是|不需要|没有|别|拒绝|取消|去掉|避免|禁止|without|no |not )[^，,。；;]{0,10}$/i
export const clauses=q=>q.replace(/(时|时候|之后|以后|后|就)[，,]\s*/g,'$1').split(/[，,。；;！!\n]|但是|而是|换成了/).map(v=>v.trim()).filter(Boolean)
function sign(q,re){
  const match=re.exec(q)
  return !match?0:negated.test(q.slice(0,match.index))?-1:1
}
export function themeFrom(q){
  const no=new Set(),yes=[]
  for(const part of clauses(q)){
    for(const [theme,re] of looks){
      const requested=sign(part,re)
      if(requested<0)no.add(theme)
      if(requested>0){no.delete(theme);yes.push(theme);break}
    }
  }
  const chosen=yes.filter(v=>!no.has(v))
  // "末日世界，时间是夜晚" still needs ruins and embers.
  const mood=chosen.filter(v=>!['night','forest'].includes(v)).at(-1)
  return {theme:mood||chosen.at(-1),no}
}
export const palettes={
  // zenith, horizon, ground, water, accent
  ash:['#150f1c','#ff6737','#524049','#291e32','#ffc452'],
  neon:['#090821','#963db1','#323562','#191b4e','#39fff4'],
  abyss:['#041530','#058da3','#246975','#033d6d','#86ffe1']
}
export function artDirection(program){
  const theme=pick(program.theme,themes)
  const base=palettes[theme]
  // Presets have a recognizable identity even when a model ignores the
  // palette or copies the example. An original palette is explicitly opt-in.
  const custom=theme==='custom'&&list(program.palette)
  let palette=base||(custom&&custom.length===5&&custom.every(c=>color(c))?custom.slice():null)
  if(validTints(program.tints)){
    const standard={
      forest:['#121b42','#887dd1','#669768','#086eae','#74fff2'],
      night:['#10132c','#573e92','#304469','#1d287b','#9aeeff'],
      desert:['#231639','#ffb74f','#cd8242','#08786c','#ffe486'],
      snow:['#091636','#b2f5f6','#aecad8','#428abf','#bafbf6'],
      sakura:['#211439','#ffaf9c','#cd89a2','#6e469d','#ffd6ce']
    }
    palette=(palette||standard[theme]||standard.forest).map((c,i)=>program.tints[i]||c)
  }
  return {theme:theme==='custom'&&!palette?'forest':theme,palette}
}
export const tintTargets=['天顶','天空','地面','海水','辉光']
export function validTints(tints){
  return tints&&typeof tints==='object'&&!Array.isArray(tints)&&Object.keys(tints).length>0&&
    Object.entries(tints).every(([k,v])=>/^[0-4]$/.test(k)&&color(v))
}
export const shades={玫红:'#ff3688',橙红:'#ff593b',深蓝:'#293ca3',天蓝:'#5adfff',浅蓝:'#88dbff',蓝紫:'#7963ff',金黄:'#ffcf33',粉红:'#ff76a7',粉紫:'#cd92ff',翠绿:'#2ac780',浅绿:'#a9f687',红:'#fa383c',蓝:'#2187ff',黄:'#ffd334',绿:'#43c977',紫:'#b059ff',橙:'#ff8b26',白:'#fff9eb',黑:'#262439',金:'#ffc531',粉:'#ff92ca',青:'#2bf4ee',灰:'#8993ae',银:'#c1dbf4',棕:'#9c5033'}
Object.assign(shades,{暗红:'#82242e',深棕:'#553227',血红:'#b40b29',猩红:'#d82633',铁灰:'#636b72',深灰:'#4e5165',
  浅灰:'#b2b7c4',暗紫:'#492957',深紫:'#4f2f7c',墨绿:'#15463e',湖蓝:'#1689ad',漆黑:'#100e1b',橘黄:'#ff9b39'})
const hue='(#[a-f0-9]{6}|'+Object.keys(shades).sort((a,b)=>b.length-a.length).join('|')+')'
export function adjectiveColor(description){
  const name=Object.keys(shades).filter(v=>description.includes(v+'色')).sort((a,b)=>b.length-a.length)[0]
  return shades[name]
}
const surfaces=['天顶','天空|天边|天际|天幕|地平线','大地|地面|土地|地表|陆地','海水|海面|海洋|水面|大海','光晕|辉光|发光点']
export function tintsFrom(q){
  const tints={}
  for(const clause of clauses(q)){
    if(/不|别|勿|禁止|时候|下雨时|靠近/.test(clause))continue
    for(const [i,area] of surfaces.entries()){
      const target='(?:'+area+')'
      const right=new RegExp(target+'(?:的颜色|颜色|色调|调|变|改|涂|刷|换|染|为|是|成|要|用|呈|偏|一下|一点|\\s){0,6}'+hue,'i')
      const match=right.exec(clause)||new RegExp(hue+'色?的?'+target,'i').exec(clause)
      if(match)tints[i]=color(match[1])||shades[match[1]]
    }
  }
  return validTints(tints)?tints:null
}
export const appearance=[
  ['volcano',/火山|熔岩山|volcano/i],['garden',/花园|花海|花田|花圃|朵.{0,5}花|鲜花|花朵|向日葵|玫瑰|garden|flower/i],
  ['citadel',/城堡|城市|王城|堡垒|要塞|避难所|castle|city/i],['forge',/工坊|工厂|熔炉|锻造|发电站|forge/i],
  ['spire',/水塔|高塔|喷泉|瀑布|涌泉|spire/i],['mill',/风车|风力|磨坊|windmill/i],
  ['beacon',/灯塔|信标|beacon|lighthouse/i],['observatory',/星盘|观星台|天文台|天文仪|observatory/i],
  ['arch',/传送门|星门|传送阵|portal/i],['grove',/森林|树林|巨树|大树|grove/i],['crystal',/水晶|晶簇|crystal/i],
  ['shrine',/神庙|神殿|寺庙|宝塔|shrine/i],['guardian',/雕像|守卫|守护者|石像|guardian/i],
  ['bridge',/桥|bridge/i],['book',/悬崖|断崖|cliff/i],['ridge',/山脉|山岭|ridge/i],
  ['atoll',/环礁|珊瑚岛|atoll/i],['mesa',/高地|高台|plateau/i]
]
export const findForm=text=>appearance.find(([,re])=>sign(text,re)>0)?.[0]
const roleVerbs=/(?:变成|化作|做成|变为|变作|改为|改成|作为|打造成|长出|建成|改造为|改造成|映射成|变一|上[面方]?(?:要|有|种|长|放|建|开|加|是)|(?:要|就)?是(?:一个|一座|一朵)|\binto\b)/i
function matchSlot(rows,words){
  const names=rows.filter(row=>typeof row[1]==='string'&&words.includes(row[1]))
  if(names.length===1)return names[0]
  const kinds=rows.filter(row=>nouns[row[0]]&&words.includes(nouns[row[0]]))
  return kinds.length===1?kinds[0]:null
}
export function direct(program,request=''){
  const {theme,no}=themeFrom(request)
  if(theme)program.theme=theme
  else if(no.has(program.theme))program.theme=no.has('forest')?'night':'forest'
  const tints=tintsFrom(request)
  if(tints)program.tints=tints
  if(/(?:不要|不需要|别加|去掉|取消|没有)(?:任何|探索)?(?:任务|委托)/.test(request))program.missions=false
  if(/(?:机器人|伙伴|角色)(?:的尺寸|的大小|体型|要|变得|变|再|更|略){0,3}(?:小点|小一点|缩小|迷你)/.test(request))
    program.actorScale=playerScale(playerScale(undefined,program.objects)*.8,program.objects)
  let initialRain
  for(const q of clauses(request)){
    const conditional=/(?:点击|每隔|后下雨|时下雨|(?:靠近|接近|走近|点亮|激活|启动|下雨|雨天|降雨|涨水|涨潮).{0,28}(?:时候|时|后|就))/.test(q)
    const rain=sign(q,/下雨|雨天|暴雨|降雨|大雨|雨夜|\brain\b/i)
    if(!conditional){
      if(rain)initialRain=rain>0
      if(/无雨|停雨|雨停/.test(q))initialRain=false
    }else if(rain&&program.rain===true)initialRain??=false
    if(!Array.isArray(program.objects))continue
    if(sign(q,/一整块陆地|一块大陆|一个岛|连成一片|连通的山谷|不要分岛/)>0)program.geography='valley'
    if(sign(q,/浮空群岛|浮空岛|空中岛屿|天空群岛/)>0)program.geography='sky'
    const bloom=/花(?:朵|瓣|儿)?.{0,5}(?:更大|变大|放大|长大)|大花朵?/.test(q)
    const garden=/键盘(?:上面|上的|里|的|上|那朵|有|中)*(?:花园|花圃|花朵|花茎|花和|花与|花变|花会|鲜花)/.test(q)
    if(conditional&&!bloom&&!garden)continue
    if(!roleVerbs.test(q)&&!bloom&&!garden)continue
    const [subject,description='']=q.split(roleVerbs)
    if(negated.test(subject)||/不(?:要|需要|想)|禁止|别/.test(q))continue
    const row=matchSlot(program.objects,subject)
    const form=bloom||garden?'garden':findForm(description)
    if(!form||!row||form==='bridge'&&row[0]!=='pen')continue
    // A color adjective after the transformation describes the new model.
    // A color before it (e.g. 白色键盘) only identifies a source.
    if(!conditional&&!['bridge','book','ridge','mesa','atoll'].includes(form)){
      const scale=bloom||/巨大|超大|巨型|庞大/.test(description)?1.52:/微小|迷你|小型/.test(description)?.69:undefined
      const name=row[1],part=form==='garden'?'flower':form==='mill'?'rotor':'core'
      const paint=adjectiveColor(description)
      if((scale||paint)&&!list(program.edits).some(e=>e?.name===name&&e.part===part))
        program.edits=[...list(program.edits),{name,part,scale,color:paint}]
    }
    if(row[9]===form)continue
    const old=row[10]
    row.splice(9,row.length,form,row[1].slice(0,8)+'·'+forms[form])
    for(const field of ['when','missions','reactions'])for(const rule of list(program[field])){
      if(!Array.isArray(rule)||!old)continue
      const indexes=field==='when'?[0]:field==='missions'?[0,1]:[1,2]
      for(const k of indexes)if(rule[k]===old)rule[k]=row[10]
    }
  }
  if(initialRain!==undefined)program.rain=initialRain
  return program
}
