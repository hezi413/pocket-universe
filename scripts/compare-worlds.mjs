// Synthetic tasks only. Additional providers must be explicitly selected by CLI argument.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {infer,providers} from '../server/world-agent.mjs'
import {compile} from '../src/workshop/program.js'
const cases=[
  ['photo','','desk.jpg'],
  ['devices','','desk-2.jpg'],
  ['railway','蒸汽朋克云城，有跨越两地的蒸汽列车、可撤的独木桥、一座会喷发的火山、一座自己设计的齿轮钟楼。点击钟楼下雨。小狐狸坐车。'],
  ['desk','保留主要桌面物品的相对布局，并在地名中保留实物名。设计意想不到的原创玩法和可以乘坐的交通工具。','desk.jpg'],
  ['custom','桌面变成夜晚的海港，地名中保留主要物品名。自创一辆鲸鱼形轨道车，route 类型 custom，要给 body 写鲸鱼形零件，点击地标涨水。','desk-2.jpg']
]
const targets=process.argv.slice(2)
// Optional focused playtest. Keep the original five cases comparable.
if(process.env.TASK==='play')cases.push(['play','我想要一个末日的世界。白色键盘上有花朵，杯子化作净水塔。下雨时，键盘上的花变大。让机器人从杯子取水，去浇键盘上的花。','desk-2.jpg'])
const out=process.env.BENCH_DIR||'dist/world-bench'
mkdirSync(out,{recursive:true})
for(const provider of targets.length?targets:['local']){
  if(!Object.hasOwn(providers,provider))throw Error('unknown provider')
  for(const [task,prompt,file] of cases){
    if(process.env.TASK && process.env.TASK!==task)continue
    const jpeg=file?readFileSync(new URL('../test/fixtures/'+file,import.meta.url)).toString('base64'):null
    const started=Date.now()
    try{
      const r=await infer({prompt,provider,jpeg,avatar:'',seed:385,mode:'build'},{attempts:2})
      const spec=compile(r.program,385)
      const row={task,model:r.model,ms:r.ms,tokens:r.usage,title:spec.title,
        land:spec.lands.map(l=>l.name),ride:spec.rail?.kind,body:spec.rail?.body.length,
        sculpt:spec.props.find(p=>p.parts.length)?.parts.length,props:spec.props.length,rules:spec.when,warnings:spec.warnings}
      console.log(JSON.stringify(row))
      writeFileSync(out+'/'+provider+'-'+task+'.json',JSON.stringify({...r,seed:385,metrics:row},null,2))
    }catch(e){
      const failed={task,model:providers[provider].name,ms:Date.now()-started,error:e.message}
      writeFileSync(out+'/'+provider+'-'+task+'.json',JSON.stringify(failed,null,2))
      console.error(JSON.stringify(failed))
      process.exitCode=1
    }
  }
}
