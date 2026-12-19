'use strict';

let xsMic=null, xsAcceptedVoice=false, xsVoiceDraft=false, xsAutoRead=false, xsReading=null
const xsRecognition=window.SpeechRecognition||window.webkitSpeechRecognition
const xsCanRead=!!(window.speechSynthesis&&window.SpeechSynthesisUtterance)
const xsVoiceErrors={
 'not-allowed':'麦克风权限未开启，可以允许后重试，或继续打字。',
 'service-not-allowed':'浏览器的听写服务不可用，可以用键盘上的听写。',
 'audio-capture':'没有找到可用的麦克风。',
 'no-speech':'没听清这一段，再说一次吧。',
 network:'浏览器的听写服务连接失败，可以重试或继续打字。'
}
function xsVoiceIcon(kind,size){
 const shape={
  mic:'<rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3"/>',
  play:'<path d="M11 5 6 9H3v6h3l5 4zM15 9a4 4 0 0 1 0 6m3-9a8 8 0 0 1 0 12"/>',
  stop:'<rect x="6" y="6" width="12" height="12" rx="2"/>'
 }
 return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${shape[kind]}</svg>`
}
function xsVoiceBar(){
 return `<section id="xs-voice-bar" class="xs-voice-bar" aria-label="语音输入" hidden>
 <div class="between"><div class="row"><span class="xs-mic-dot" aria-hidden="true"></span><strong id="xs-voice-status" role="status"></strong></div><time id="xs-voice-clock" aria-hidden="true">0:00</time></div>
 <div class="between xs-voice-controls">
 ${xsCanRead?`<label class="xs-autoread"><input type="checkbox" id="xs-auto-read"${xsAutoRead?' checked':''}>自动朗读回复</label>`:''}
 <div class="row">${B('xs-voice-cancel','取消听写','取消','link')}${B('xs-voice-stop','完成听写','完成','xs-voice-done')}</div></div>
 </section>`
}
function xsRequestVoice(){
 if(!xsRecognition){
  toast('当前浏览器不支持网页听写，可以用键盘上的麦克风。')
  return
 }
 if(!xsAcceptedVoice){
  showSheet('xs-voice','使用麦克风听写',`<p class="intro">听写由设备或浏览器提供，浏览器可能联网处理你的录音。识别结果会放回输入框，由你确认后发送。</p>
  ${B('xs-voice-start','开始听写','开始听写','primary')}`)
  return
 }
 xsStartVoice()
}
function xsPaintVoice(){
 const bar=$('#xs-voice-bar')
 if(!bar)return
 $('#xs-form').hidden=!!xsMic
 bar.hidden=!xsMic
 if(!xsMic)return
 $('#xs-voice-status').textContent=xsMic.stopping?'正在转成文字…':xsMic.started?'正在听…':'正在打开麦克风…'
 $('[data-act=xs-voice-stop]').disabled=!xsMic.started||xsMic.stopping
 const seconds=xsMic.started?Math.floor((Date.now()-xsMic.started)/1000):0
 $('#xs-voice-clock').textContent=Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0')
}
function xsClearVoice(session){
 if(xsMic!==session)return false
 clearInterval(session.clock)
 clearTimeout(session.deadline)
 xsMic=null
 xsPaintVoice()
 return true
}
function xsCancelVoice(){
 const session=xsMic
 if(session&&xsClearVoice(session))session.recognizer.abort()
}
function xsStartVoice(){
 if(xsMic)return
 xsStopReading()
 const field=$('#xs-input')
 const recognizer=new xsRecognition()
 const session={recognizer,started:0,stopping:false,transcript:''}
 recognizer.lang='zh-CN'
 recognizer.continuous=true
 recognizer.interimResults=true
 recognizer.onstart=()=>{
  if(xsMic!==session)return
  session.started=Date.now()
  session.clock=setInterval(xsPaintVoice,1000)
  session.deadline=setTimeout(xsFinishVoice,90000)
  xsPaintVoice()
 }
 recognizer.onresult=e=>{
  if(xsMic!==session)return
  session.transcript=Array.from(e.results,result=>result[0].transcript.trim()).filter(Boolean).join(' ')
 }
 recognizer.onerror=e=>{
  if(xsClearVoice(session)&&e.error!=='aborted')toast(xsVoiceErrors[e.error]||'听写失败，可以重试或继续打字。')
 }
 recognizer.onend=()=>{
  if(!xsClearVoice(session))return
  if(!session.transcript){toast('没听清这一段，再说一次吧。');return}
  const draft=field.value
  const combined=draft.trim()?draft+'\n'+session.transcript:session.transcript
  field.value=xsText=combined.slice(0,field.maxLength)
  xsVoiceDraft=true
  resizeXsMobileInput()
  toast(combined.length>field.maxLength?'输入已满，可以先核对这段再继续。':'听写已填入，核对后发送。')
 }
 field.blur()
 xsMic=session
 xsPaintVoice()
 try{recognizer.start()}
 catch{xsClearVoice(session);toast('暂时无法启动听写，可以用键盘上的麦克风。')}
}
function xsFinishVoice(){
 const session=xsMic
 if(!session||session.stopping||!session.started)return
 session.stopping=true
 clearTimeout(session.deadline)
 xsPaintVoice()
 session.deadline=setTimeout(()=>{
  if(xsMic!==session)return
  xsCancelVoice()
  toast('听写等待超时，可以重试或继续打字。')
 },10000)
 try{session.recognizer.stop()}
 catch{xsCancelVoice();toast('听写提前结束，请重试。')}
}
function xsReadButton(index){
 if(!xsCanRead)return ''
 const stop=xsReading?.index===index
 return B('xs-read',stop?'停止朗读':'朗读小拾的回复',xsVoiceIcon(stop?'stop':'play',16)+(stop?'停止':'朗读'),'xs-read',index)
}
function xsPaintReadButtons(){
 document.querySelectorAll('[data-act="xs-read"]').forEach(button=>{
  const stop=xsReading?.index===+button.dataset.v
  const label=stop?'停止朗读':'朗读小拾的回复'
  button.setAttribute('aria-label',label)
  button.innerHTML=xsVoiceIcon(stop?'stop':'play',16)+(stop?'停止':'朗读')
 })
}
function xsStopReading(){
 if(!xsReading)return
 xsReading=null
 speechSynthesis.cancel()
 xsPaintReadButtons()
}
function xsRead(index){
 const message=xsHistory[index]
 if(!xsCanRead||!message||message.own||xsMic)return
 if(xsReading?.index===index){xsStopReading();return}
 xsStopReading()
 const utterance=new SpeechSynthesisUtterance(message.text)
 utterance.lang='zh-CN'
 const chinese=speechSynthesis.getVoices().filter(voice=>/^zh(?:-|_|$)/i.test(voice.lang))
 const voice=chinese.find(item=>item.localService&&/^zh[-_]CN$/i.test(item.lang))||chinese.find(item=>item.localService)||chinese[0]
 if(voice)utterance.voice=voice
 const reading={index,utterance}
 xsReading=reading
 const finish=()=>{
  if(xsReading!==reading)return false
  xsReading=null
  xsPaintReadButtons()
  return true
 }
 utterance.onend=finish
 utterance.onerror=()=>{if(finish())toast('暂时无法朗读，仍可查看文字回复。')}
 xsPaintReadButtons()
 speechSynthesis.speak(utterance)
}
function xsReadVoiceReply(){
 const shouldRead=xsVoiceDraft&&xsAutoRead
 xsVoiceDraft=false
 if(shouldRead)xsRead(xsHistory.length-1)
}
function xsVoiceLeave(){
 xsCancelVoice()
 xsStopReading()
}
function xsVoiceAction(action,value){
 switch(action){
 case 'xs-voice':xsRequestVoice();return true
 case 'xs-voice-start':xsAcceptedVoice=true;closeSheet();xsStartVoice();return true
 case 'xs-voice-cancel':xsCancelVoice();return true
 case 'xs-voice-stop':xsFinishVoice();return true
 case 'xs-read':xsRead(+value);return true
 default:return false
 }
}
document.addEventListener('change',e=>{
 if(e.target.id==='xs-auto-read')xsAutoRead=e.target.checked
})
window.addEventListener('pagehide',xsVoiceLeave)
document.addEventListener('visibilitychange',()=>{
 if(document.hidden)xsVoiceLeave()
})
