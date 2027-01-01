export function workshopVoice({mic,speaker,input,toast,submit,icon,dictation=false}){
  const Engine=window.SpeechRecognition||window.webkitSpeechRecognition
  const synth=window.speechSynthesis
  let active,consent=false,muted=false,timer
  function label(button,text){
    button.title=text
    button.setAttribute('aria-label',text)
  }
  function listening(on){
    mic.setAttribute('aria-pressed',String(on))
    label(mic,on?'取消听写':dictation?'说出造物用途':'说出指令，识别后自动发送')
    icon(mic,on?'cancelMic':'mic')
  }
  function sound(){
    label(speaker,muted?'开启语音回复':'关闭语音回复')
    icon(speaker,muted?'silent':'sound')
  }
  function hush(){synth?.cancel()}
  function reply(message){
    if(!message||active||muted||!speaker||speaker.hidden||document.hidden)return
    hush()
    const speech=new SpeechSynthesisUtterance(message)
    speech.lang='zh-CN'
    speech.onerror=e=>{
      if(!['interrupted','canceled'].includes(e.error))toast('无法播报，请查看文字反馈')
    }
    synth.speak(speech)
  }
  function cancel(){
    if(!active)return
    const rec=active
    active=null
    clearTimeout(timer)
    listening(false)
    input.value=rec.draft
    input.readOnly=false
    rec.abort()
    toast('')
  }
  listening(false)
  if(speaker){
    sound()
    speaker.hidden=!synth||!window.SpeechSynthesisUtterance
    speaker.onclick=()=>{
      muted=!muted
      sound()
      hush()
      toast(muted?'语音回复已关闭':'语音回复已开启')
    }
  }
  mic.onclick=()=>{
    if(active)return cancel()
    if(!Engine)return toast('浏览器不支持语音识别，请使用文字输入')
    if(!dictation&&input.value.trim())return toast('请先发送或清空已输入的文字')
    const action=dictation?'识别结果会替换描述，点击生成后生效。':'识别后自动发送指令。'
    if(!consent&&!confirm('每次点击麦克风听一句，'+action+'浏览器可能将音频发送到在线语音服务。再次点击或按 Esc 取消。继续吗？'))return
    consent=true
    hush()
    try{
      const rec=active=new Engine()
      rec.draft=input.value
      rec.lang='zh-CN'
      rec.continuous=false
      rec.interimResults=true
      input.readOnly=true
      listening(true)
      toast(dictation?'正在听，请描述你画的物体':'正在听，请说出指令 · 再点麦克风取消',15000)
      rec.onresult=e=>{
        if(active!==rec)return
        const result=e.results[0]
        input.value=result[0].transcript
        if(!result.isFinal)return
        const text=input.value.trim().replace(/[。！？!?，,、.]+$/u,'').trim()
        cancel()
        if(!text||text.length>input.maxLength)return toast('请再说一次简短的指令')
        input.value=text
        if(dictation)input.dispatchEvent(new Event('input'))
        else submit()
      }
      rec.onerror=e=>{
        if(active!==rec)return
        cancel()
        toast(({'not-allowed':'未获得麦克风权限','service-not-allowed':'语音服务不可用',
          'audio-capture':'麦克风不可用',network:'语音服务连接失败','no-speech':'没有听清'}[e.error]||'语音识别失败')+'，可改用文字输入')
      }
      rec.onend=()=>{
        if(active!==rec)return
        cancel()
        toast('没有听清，请再试一次')
      }
      timer=setTimeout(rec.onend,15000)
      rec.start()
    }catch{cancel();toast('无法启动语音识别，请使用文字输入')}
  }
  window.addEventListener('keydown',e=>{if(e.key==='Escape')cancel()})
  window.addEventListener('pagehide',()=>{cancel();hush()})
  document.addEventListener('visibilitychange',()=>{if(document.hidden){cancel();hush()}})
  document.addEventListener('click',e=>{if(active&&!mic.contains(e.target))cancel()},true)
  return {reply,cancel,hush}
}
