import test from 'node:test'
import assert from 'node:assert/strict'
import {workshopVoice} from '../src/workshop/voice.js'

test('voice submits final results once, ignores cancelled sessions and respects mute',t=>{
  let rec
  const spoken=[],sent=[]
  const button=()=>({setAttribute(){}})
  const mic=button(),speaker=button(),input={value:'',maxLength:360}
  const result=(transcript,isFinal=true)=>({results:[Object.assign([{transcript}],{isFinal})]})
  const globals={
    window:{addEventListener(){},SpeechRecognition:class{
      start(){rec=this}
      abort(){this.onend()}
    },speechSynthesis:{cancel(){},speak(u){spoken.push(u.text)}},SpeechSynthesisUtterance:class{
      constructor(text){this.text=text}
    }},
    document:{addEventListener(){}},confirm:()=>true
  }
  globals.SpeechSynthesisUtterance=globals.window.SpeechSynthesisUtterance
  Object.assign(globalThis,globals)
  t.after(()=>{for(const key in globals)delete globalThis[key]})
  const voice=workshopVoice({mic,speaker,input,toast(){},icon(){},submit:()=>sent.push(input.value)})
  mic.onclick()
  rec.onresult(result('下',false))
  const old=rec
  mic.onclick()
  assert.equal(input.value,'')
  mic.onclick()
  old.onresult(result('取消'))
  rec.onresult(result('下雨。'))
  rec.onresult(result('下雨。'))
  assert.deepEqual(sent,['下雨'])
  voice.reply('下雨了')
  speaker.onclick()
  voice.reply('静音')
  assert.deepEqual(spoken,['下雨了'])
  input.value=''
  mic.onclick()
  rec.onerror({error:'not-allowed'})
  assert.equal(input.readOnly,false)
  assert.equal(sent.length,1)
})

test('sketch dictation previews a description and restores the previous draft on cancel',t=>{
  let active
  const input=new EventTarget()
  Object.assign(input,{value:'帆船',maxLength:96})
  const changes=[]
  input.addEventListener('input',()=>changes.push(input.value))
  globalThis.window={addEventListener(){},SpeechRecognition:class{
    start(){active=this}
    abort(){}
  }}
  globalThis.document={addEventListener(){}}
  globalThis.confirm=()=>true
  t.after(()=>{
    delete globalThis.window
    delete globalThis.document
    delete globalThis.confirm
  })
  const mic={setAttribute(){}}
  const voice=workshopVoice({mic,input,dictation:true,toast(){},icon(){}})
  mic.onclick()
  active.onresult({results:[Object.assign([{transcript:'蓝色'}],{isFinal:false})]})
  voice.cancel()
  assert.equal(input.value,'帆船')
  mic.onclick()
  active.onresult({results:[Object.assign([{transcript:'蓝色快艇。'}],{isFinal:true})]})
  assert.equal(input.readOnly,false)
  assert.deepEqual(changes,['蓝色快艇'])
})
