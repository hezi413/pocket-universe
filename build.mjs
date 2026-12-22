import { build } from 'esbuild'
import fs from 'node:fs'
import { createServer } from 'node:http'

const read = name => fs.readFileSync(name,'utf8')
async function bundle() {
  const built = await build({entryPoints:['src/main.js'],write:false,bundle:true,
    format:'iife',minify:true,target:'es2020',legalComments:'inline'})
  const html = read('src/index.html').replace('/*STYLES*/',()=>read('src/game.css'))
   .replace('/*GAME*/',()=>built.outputFiles[0].text.replaceAll('</script','<\\/script'))
   .replace('</body>',()=> '<!-- Three.js\n'+read('node_modules/three/LICENSE')+'-->\n</body>')
  fs.mkdirSync('dist',{recursive:true})
  fs.writeFileSync('dist/pocket-universe.html',html)
  return html
}
await bundle()
if(process.argv.includes('--serve')){
  createServer(async (req,res)=>{
    if(req.url!=='/'){res.writeHead(404);res.end();return}
    try{
      const html=await bundle()
      res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'})
      res.end(html)
    }catch(e){res.writeHead(500);res.end(String(e))}
  }).listen(4173,'127.0.0.1',()=>console.log('http://127.0.0.1:4173/'))
}
