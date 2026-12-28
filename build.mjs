import { build } from 'esbuild'
import fs from 'node:fs'
import { createServer } from 'node:http'
import { vision } from './server/vision.mjs'

const read = name => fs.readFileSync(name,'utf8')
async function bundle() {
  const base=process.argv.includes('--bridge')?'src':'src/tide'
  const built = await build({entryPoints:[base+'/main.js'],write:false,bundle:true,loader:{'.glb':'binary'},
    format:'iife',minify:true,target:'es2020',legalComments:'inline'})
  const html = read(base+'/index.html').replace('/*STYLES*/',()=>read(base+'/game.css'))
   .replace('/*GAME*/',()=>built.outputFiles[0].text.replaceAll('</script','<\\/script'))
   .replace('</body>',()=> '<!-- Three.js\n'+read('node_modules/three/LICENSE')+'-->\n</body>')
  fs.mkdirSync('dist',{recursive:true})
  fs.writeFileSync(base==='src'?'dist/bridge.html':'dist/pocket-universe.html',html)
  return html
}
await bundle()
if(process.argv.includes('--serve')){
  const port=Number(process.env.PORT||4183),host='127.0.0.1:'+port
  createServer(async (req,res)=>{
    if(req.url==='/vision')return vision(req,res,host)
    if(req.url!=='/'){res.writeHead(404);res.end();return}
    try{
      const html=await bundle()
      res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'})
      res.end(html)
    }catch(e){res.writeHead(500);res.end(String(e))}
  }).listen(port,'127.0.0.1',()=>console.log('http://'+host+'/'))
}
