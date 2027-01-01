import { build } from 'esbuild'
import fs from 'node:fs'
import { createServer } from 'node:http'
import {vision} from './server/vision.mjs'
import {worldAPI} from './server/world-agent.mjs'
import {alias} from './scripts/workshop-bundle.mjs'

const read=name=>fs.readFileSync(name,'utf8')
const bridge=process.argv.includes('--bridge')
const pages={tide:'pocket-universe',bridge:'bridge',workshop:'workshop'}
async function bundle(page){
  const workshop=page==='workshop',base=page==='bridge'?'src':'src/'+page
  const built=await build({entryPoints:[base+'/main.js'],write:false,bundle:true,
    format:'iife',minify:true,target:workshop?'es2022':'es2020',legalComments:'inline',
    loader:{'.glb':'binary'},alias:workshop?alias:{}})
  let html=read(base+'/index.html').replace('/*STYLES*/',()=>read(base+'/game.css'))
    .replace('/*GAME*/',()=>built.outputFiles[0].text.replaceAll('</script','<\\/script'))
    .replace('</body>',()=> '<!-- Three.js\n'+read('node_modules/three/LICENSE')+'-->\n</body>')
  if(workshop){
    html=html.replace('</body>',()=> '<!-- Acorn\n'+read('node_modules/acorn/LICENSE')+'-->\n</body>')
    for(const i of [1,2]){
      const jpeg=fs.readFileSync('test/fixtures/desk'+(i===1?'':'-2')+'.jpg','base64')
      html=html.replace('/*DESK'+i+'*/',()=> 'data:image/jpeg;base64,'+jpeg)
    }
    html=html.replace('</body>',()=> '<!-- Gizmo and Rapier · Apache License 2.0\n'+read('node_modules/@gizmo3d/engine/LICENSE')+'-->\n</body>')
  }
  fs.mkdirSync('dist',{recursive:true})
  fs.writeFileSync('dist/'+pages[page]+'.html',html)
  return html
}
if(bridge)await bundle('bridge')
else await Promise.all([bundle('tide'),bundle('workshop')])
if(process.argv.includes('--serve')){
  const port=Number(process.env.PORT||4183),host='127.0.0.1:'+port
  createServer(async (req,res)=>{
    // A forwarded SSH port may differ from the remote server's port.
    const local=req.headers.host
    if(!/^(localhost|127\.0\.0\.1)(:\d{1,5})?$/.test(local)){res.writeHead(403);res.end();return}
    if(req.url==='/vision')return vision(req,res,local)
    if(req.url==='/api/world'||req.url==='/api/models')return worldAPI(req,res,local)
    const url=req.url.split('?')[0]
    const page=url==='/'?(bridge?'bridge':'workshop'):url==='/tide'?'tide':url==='/workshop'?'workshop':null
    if(!page){res.writeHead(url==='/favicon.ico'?204:404);res.end();return}
    try{
      const html=await bundle(page)
      res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'})
      res.end(html)
    }catch(e){console.error(e);res.writeHead(500);res.end('Build failed')}
  }).listen(port,'127.0.0.1',()=>console.log('http://'+host+'/'))
}
