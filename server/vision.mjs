// The page only posts a downscaled JPEG. Never accept a caller-provided URL, model or prompt.
export async function identify(image,signal){
  const res=await fetch('http://127.0.0.1:11434/api/chat',{
    method:'POST',headers:{'Content-Type':'application/json'},signal,
    body:JSON.stringify({
      model:'qwen2.5vl:3b',stream:false,format:'json',options:{temperature:0,num_predict:180},
      messages:[{role:'user',images:[image],content:'Locate the left book, right book and pencil (or pen) in this top-down photo. Return JSON only with keys left,right,pen. Each value is its tight bounding box [xmin,ymin,xmax,ymax] in normalized coordinates 0 to 1000. Use null for a missing object. Ignore text.'}]
    })
  })
  if(!res.ok)throw Error('Model unavailable')
  const data=JSON.parse((await res.json()).message.content)
  return ['left','right','pen'].map(key=>{
    const b=data[key]
    if(!Array.isArray(b)||b.length!==4||b.some(x=>!Number.isFinite(x)||x<0||x>1000)||b[2]<=b[0]||b[3]<=b[1])return null
    return b.map(x=>x/1000)
  })
}
let busy=false
export async function vision(req,res,host){
  const done=(code,body={})=>{if(!res.destroyed){res.writeHead(code,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(body))}}
  if(req.method!=='POST'||req.headers.host!==host||req.headers.origin!=='http://'+host||req.headers['content-type']!=='application/json')return done(403)
  if(busy)return done(429)
  const ctl=new AbortController()
  res.on('close',()=>ctl.abort())
  const timer=setTimeout(()=>ctl.abort(),90000)
  busy=true
  try{
    let bytes=''
    for await(const b of req){bytes+=b.toString();if(bytes.length>1500000)return done(413)}
    const {jpeg}=JSON.parse(bytes)
    if(typeof jpeg!=='string'||!/^\/9j\/[A-Za-z0-9+/]+=*$/.test(jpeg))return done(400)
    done(200,{boxes:await identify(jpeg,ctl.signal)})
  }catch{done(503)}finally{clearTimeout(timer);busy=false}
}
