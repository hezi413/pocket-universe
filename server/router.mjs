import {readFileSync} from 'node:fs'
import {parseEnv} from 'node:util'
import {EnvHttpProxyAgent,fetch} from 'undici'

let env={}
if(process.env.OPENAI_API_KEY===undefined)try{env=parseEnv(readFileSync(new URL('../.env',import.meta.url),'utf8'))}catch(e){if(e.code!=='ENOENT')throw e}
const key=(process.env.OPENAI_API_KEY??env.OPENAI_API_KEY??'').trim()
const dispatcher=new EnvHttpProxyAgent()
export const model='gpt-6.1-terra'
export const configured=!!key
export const missingKey='服务端未配置 OPENAI_API_KEY，请配置后重启服务'

export async function chat({messages,max_tokens},signal){
  if(!configured)throw Error(missingKey)
  let res
  try{
    res=await fetch('https://api.openai-next.com/v1/chat/completions',{
      method:'POST',redirect:'error',signal,dispatcher,
      headers:{'content-type':'application/json',authorization:'Bearer '+key},
      body:JSON.stringify({model,messages,stream:false,reasoning_effort:'low',max_completion_tokens:max_tokens})
    })
  }catch{
    throw Error(signal?.aborted?'模型请求已取消或超时':'云端模型连接失败')
  }
  if(!res.ok){
    await res.body?.cancel()
    throw Error('模型服务返回 HTTP '+res.status)
  }
  return res
}
