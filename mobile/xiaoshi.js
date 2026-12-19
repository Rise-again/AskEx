'use strict';

const xsStorageKey='wenqianren.xiaoshi.v1'
const xsLocalAvatar={tone:2,trait:'本地模拟'}
const xsOpenings=['哟，今天怎么想起找我了','嗯，在呢。你说','好久不见呀，最近还好吗']
const xsHistory=[{text:'想从哪件事说起都可以。我可以帮你把这些回忆慢慢理清楚。'}]
const xsDraft={nick:'',target:'',look:0,memories:[],speechNote:''}
let xsText='', xsAskName=false, xsSaved={}, xsEdit=null
let xsAvatarRequested=false, xsAvatarCard=0
let xsModels=[], xsModel='', xsOnlineStart=0, xsOnlineBusy=false
let xsWalletConnected=false, xsWalletWaiting=false, xsWalletRetries=0
const xsWalletRetryActions=new Map()
const xsWalletTopUps=new Map()
let xsOpenTopUp=''
const xsWalletOrigin=location.protocol==='https:'||(location.protocol==='http:'&&location.hostname==='127.0.0.1')
const xsWalletChannel=xsWalletOrigin?new BroadcastChannel('askex-tokenpay'):null
const acheRole='小宇的前任 · AI 分身'
const acheOpening='我是阿澈的 AI 分身。你可以告诉我你和小宇最近遇到了什么，我陪你从另一个角度看看。'
const acheQuestions=['他很久没回消息，我该怎么开口？','我们一聊到这个话题就吵架，能换个说法吗？']

function acheReadChat(view){
 try{
  const saved=JSON.parse(localStorage.getItem('wenqianren.ache.'+view)||'[]')
  if(Array.isArray(saved))return saved.filter(message=>['me','che'].includes(message?.by)&&typeof message.text==='string')
 }catch{}
 return []
}
function acheSaveChat(view,messages){
 try{
  const saved=messages.filter(message=>!message.offline).map(({by,text,t,divide})=>({by,text,t,divide}))
  localStorage.setItem('wenqianren.ache.'+view,JSON.stringify(saved))
 }catch{}
}
function acheTopicChoices(topic){
 return '<p class="memory-manage-note">要把这段话带到阿澈的输入框吗？你可以修改后再发送。</p>'+
  '<p class="memory-manage-note">'+esc(topic)+'</p>'+
  '<div class="row">'+B('ache-open','直接单聊','直接单聊','cover-action')+
  B('ache-open','把话题放进草稿','把话题放进草稿','cover-action',topic)+'</div>'
}
function acheLocalReply(text){
 const first='小宇当时怎么想，我不知道。你可以先说自己的感受，再问问他。'
 if(/消息|回复|回我/.test(text))return first+'比如：「你很久没回的时候，我有些不安。我们能不能聊聊忙的时候怎么互相打个招呼？」'
 if(/吵|开口|说法/.test(text))return first+'可以从一句具体的话开始：「刚才那个话题我很在意，我们等都平静一些，再各说说自己在意什么，好吗？」'
 return first+'你最想让他听懂的，是哪一件具体的事？'
}

const xsModelLabel=()=>xsModels.find(model=>model.id===xsModel)?.label||'本地演示'
const xsWalletLabel=()=>xsWalletConnected?'TokenPay 钱包':'连接 TokenPay 钱包'
function xsWalletButton(){
 return B(xsWalletConnected?'xs-wallet':'xs-wallet-connect',xsWalletLabel(),esc(xsWalletLabel()),'cover-action')
}
function xsModelButton(){
 const entryMode=xsWalletOrigin&&!xsWalletConnected?'connect':xsModelLabel()
 return '<span id="xs-wallet-entry" data-mode="'+esc(entryMode)+'">'+(entryMode==='connect'?xsWalletButton():
  B('xs-models','选择回复模型',esc(xsModelLabel())+I('ChevronDown',14),'xs-model cover-action'))+'</span>'
}
const xsChatModelLabel=()=>!xsWalletConnected?'模型':xsModel?xsModelLabel().split(' ')[0]:'本地'
function xsChatModelButton(){
 return B('xs-models','选择回复模型','<span class="chat-model-label">'+esc(xsChatModelLabel())+'</span>'+I('ChevronDown',13),'chat-model-control')
}
function xsRequireWallet(hintId,field,value=field.value){
 if(xsWalletConnected)return true
 const hint=document.getElementById(hintId)
 if(!hint)return false
 if(!hint.firstElementChild){
  hint.innerHTML='<span role="status">连接 TokenPay 钱包后，就能发送这条消息。</span>'+
   B('xs-wallet-connect','连接钱包','连接钱包','cover-action')
 }
 hint.hidden=false
 if(!field.value&&value){
  field.value=value
  field.dispatchEvent(new Event('input',{bubbles:true}))
 }
 return false
}
function xsPaintOnline(){
 const entry=$('#xs-wallet-entry'), status=$('#xs-online-status'), send=$('#xs-form .go')
 const chatModel=$('.chat-model-label')
 if(entry&&entry.dataset.mode!==(xsWalletOrigin&&!xsWalletConnected?'connect':xsModelLabel()))entry.outerHTML=xsModelButton()
 if(chatModel)chatModel.textContent=xsChatModelLabel()
 if(status){
  status.hidden=!xsOnlineBusy
  status.textContent=xsOnlineBusy?'小拾正在回复…':''
 }
 if(send)send.disabled=xsOnlineBusy
 if(xsWalletConnected)document.querySelectorAll('.wallet-send-hint').forEach(hint=>{hint.hidden=true})
}
async function xsWalletStatus(){
 if(!xsWalletOrigin)return
 try{
  const response=await fetch('/api/tokenpay/status')
  if(!response.ok)return
  const result=await response.json(), wasConnected=xsWalletConnected
  xsWalletConnected=result.connected===true
  xsModels=xsWalletConnected&&Array.isArray(result.models)?result.models:[]
  if(xsWalletConnected&&!wasConnected){
   xsModel=xsModels[0]?.id||''
   xsOnlineStart=xsHistory.length
  }
  if(!xsWalletConnected)xsModel=''
  xsPaintOnline()
 }catch{}
}
function xsWalletPost(path){
 return fetch('/api/tokenpay/'+path,{method:'POST',headers:{'Content-Type':'application/json'}})
}
async function xsConnectWallet(){
 if(!xsWalletOrigin)return xsWalletPanel()
 if(xsWalletWaiting)return toast('请在 TokenDance 标签页完成授权，或关闭它后重试。')
 const tab=window.open('about:blank','_blank')
 if(!tab)return toast('请允许打开新标签页，再连接钱包。')
 tab.opener=null
 xsWalletWaiting=true
 const watch=setInterval(()=>{
  if(!tab.closed)return
  clearInterval(watch)
  xsWalletWaiting=false
  xsWalletStatus()
 },750)
 try{
  const response=await xsWalletPost('start')
  if(!response.ok)throw new Error()
  tab.location.replace((await response.json()).authorize)
 }catch{
  clearInterval(watch)
  xsWalletWaiting=false
  tab.close()
  toast('无法打开 TokenDance 授权，请稍后重试。')
 }
}
function xsWalletPanel(){
 const note=!xsWalletOrigin?'请先运行本地启动脚本，再用本机地址打开页面。':
  xsWalletConnected?'已连接。在线回复从授权钱包余额扣费。断开后，本机将停止使用这次授权。':
  '在 TokenDance 登录并确认授权后，即可用自己的钱包余额聊天。'
 const controls=xsWalletOrigin?(xsWalletConnected?
  B('xs-wallet-disconnect','断开钱包','断开钱包','cover-action')+
  '<a class="cover-action" href="https://tokendance.space/keys" target="_blank" rel="noopener noreferrer">管理授权</a>':
  xsWalletButton()):'<a class="cover-action" href="http://127.0.0.1:8787/'+
   ($('#device')?'mobile':'desktop')+'" target="_blank" rel="noopener noreferrer">打开本地钱包版</a>'
 showSheet('xs-wallet','TokenPay 钱包','<p class="memory-manage-note">'+note+'</p>'+controls)
}
async function xsWalletDisconnect(){
 try{
  const response=await xsWalletPost('disconnect')
  if(!response.ok)throw new Error()
  await xsWalletStatus()
  xsWalletChannel?.postMessage('?result=disconnected')
  xsWalletPanel()
 }catch{toast('暂时无法断开钱包，请稍后重试。')}
}
if(xsWalletChannel){
 xsWalletChannel.onmessage=async event=>{
  const result=new URLSearchParams(String(event.data)).get('result')
  xsWalletWaiting=false
  await xsWalletStatus()
  if(result==='connected'&&xsWalletConnected)toast('TokenPay 钱包已连接，可以聊天了。')
  else if(result==='cancelled')toast('已取消钱包授权。')
  else if(['failed','expired','invalid_code','exchange_unavailable'].includes(result))toast('钱包授权未完成，请重新连接。')
  if(sheetType==='xs-wallet')xsWalletPanel()
  if(sheetType==='xs-models')xsChooseModel()
 }
 window.addEventListener('focus',xsWalletStatus)
 document.addEventListener('DOMContentLoaded',xsWalletStatus,{once:true})
}
async function xsChooseModel(){
 if(xsOnlineBusy)return
 const source=document.activeElement
 await xsWalletStatus()
 if(source?.dataset.act==='xs-models'&&!source.isConnected)return
 if(!xsWalletConnected)return xsWalletPanel()
 const choices=[{id:'',label:'本地演示'},...xsModels]
 const note='在线聊天从你的钱包余额扣费。聊天文字和正在回复的分身资料会发送给 TokenDance。'
 showSheet('xs-models','选择回复模型','<p class="memory-manage-note">'+note+'</p>'+
  choices.map(model=>B('xs-set-model',model.label,esc(model.label)+(model.id===xsModel?' · 当前使用':''),'cover-action',model.id)).join(' ')+
  ' '+xsWalletButton())
}
function xsSetModel(id){
 if(id&&!xsModels.some(model=>model.id===id))return
 if(xsModel!==id)xsOnlineStart=xsHistory.length
 xsModel=id
 if(typeof closeSheet==='function')closeSheet()
 else closeModal()
 xsPaintOnline()
}
async function xsTokenPayReply(model,messages,fallback,persona){
 try{
  const response=await fetch('/api/tokenpay/chat',{
   method:'POST',headers:{'Content-Type':'application/json'},
   body:JSON.stringify({model,messages,persona})
  })
  const result=await response.json()
  return await xsWalletReplyResult(result,fallback,()=>xsTokenPayReply(model,messages,fallback,persona))
 }catch{
  return {text:'【本地模拟】'+fallback,error:'找不到本机模型服务，请重新启动后再试。'}
 }
}
async function xsWalletReplyResult(result,fallback,retry){
 if(typeof result.reply==='string')return {text:result.reply}
 const error=result.error||'在线模型暂时无法回复。'
 if(result.action==='reauthorize_api_key')await xsWalletStatus()
 if(result.action==='top_up_balance'&&result.recoveryId){
  return {text:error,error,action:result.action,recoveryId:result.recoveryId,fallback,retry}
 }
 if(['reauthorize_api_key','api_key_quota'].includes(result.action))return {text:error,error,action:result.action,retry}
 return {text:'【本地模拟】'+fallback,error}
}
function xsWalletApplyReply(message,result,redraw){
 if(message.walletRetry){
  xsWalletRetryActions.delete(message.walletRetry)
  clearTimeout(xsWalletTopUps.get(message.walletRetry)?.timer)
  xsWalletTopUps.delete(message.walletRetry)
 }
 message.text=result.text
 message.offline=!!result.error
 message.walletAction=result.action
 message.walletRetry=result.retry?String(++xsWalletRetries):''
 if(result.recoveryId){
  const id=message.walletRetry
  xsWalletTopUps.set(id,{
   id,recoveryId:result.recoveryId,
   finish:async data=>{
    const updated=await xsWalletReplyResult(data,result.fallback,result.retry)
    xsWalletApplyReply(message,updated,redraw)
    redraw()
    if(sheetType==='xs-top-up'&&xsOpenTopUp===id){
     showSheet('xs-top-up','充值已到账','<p class="memory-manage-note">'+
      (updated.error?esc(updated.error):'原来的回复已重新发送并显示在对话里。')+'</p>')
    }else toast(updated.error||'充值已到账，原来的回复已重试。')
   }
  })
 }else if(result.retry){
  const id=message.walletRetry
  let busy=false
  xsWalletRetryActions.set(id,async()=>{
   if(busy)return
   busy=true
   try{
    const updated=await result.retry()
    xsWalletApplyReply(message,updated,redraw)
    redraw()
    if(updated.error)toast(updated.error)
   }finally{busy=false}
  })
 }
}
function xsWalletRetryControls(message){
 if(!message.walletRetry)return ''
 const action=message.walletAction
 if(action==='top_up_balance')return B('xs-top-up','去充值','去充值','cover-action',message.walletRetry)
 const recovery=B('xs-wallet-connect','重新连接钱包','重新连接钱包','cover-action')
 return '<div class="row">'+recovery+B('xs-wallet-retry','重试这条回复','重试','cover-action',message.walletRetry)+'</div>'
}
function xsShowTopUp(entry){
 const order=entry.order
 const pending=order?.status==='pending'
 const note=pending?'订单金额 ¥'+order.amount+'。确认到账后会自动重试原请求。':
  order?'上一笔订单未完成。可以重新确认金额并发起充值。':'输入充值金额并确认，到账后会自动重试原请求。'
 let controls
 if(pending){
  const mobile=!!$('#device')
  const payment=mobile?
   (order.alipay?'<a class="primary" href="'+esc(order.alipay)+'">打开支付宝支付</a>':'<p class="memory-manage-note">这笔订单暂无支付宝链接，可在电脑版发起扫码充值。</p>'):
   (order.qr?'<img class="wallet-payment-qr" src="'+esc(order.qr)+'" width="216" height="216" alt="TokenPay 充值二维码"><p class="memory-manage-note">用微信或支付宝扫码支付。</p>':'<p class="memory-manage-note">这笔订单暂未返回支付二维码。</p>')
  controls=payment+B('xs-top-up-check','检查到账','检查到账','cover-action',entry.id)
 }else{
  controls='<label class="field">充值金额（元）<input id="xs-top-up-amount" class="entry" type="number" min="1" max="100000" step="1" inputmode="numeric" placeholder="输入整数金额"></label>'+
   B('xs-top-up-start','确认并发起充值','确认并发起充值','primary',entry.id)
 }
 showSheet('xs-top-up','TokenPay 充值','<p class="memory-manage-note">'+note+'</p><div class="wallet-payment">'+controls+'</div><p id="xs-top-up-note" class="memory-manage-note" role="status"></p>')
 if(entry.amount&&!pending)$('#xs-top-up-amount').value=entry.amount
}
async function xsTopUpRequest(step,entry,amount){
 const response=await fetch('/api/tokenpay/payment/'+step,{
  method:'POST',headers:{'Content-Type':'application/json'},
  body:JSON.stringify({recoveryId:entry.recoveryId,amount})
 })
 const order=await response.json()
 if(!response.ok)throw new Error(order.error||'暂时无法连接 TokenPay。')
 return order
}
function xsTopUpIsOpen(entry){
 return sheetType==='xs-top-up'&&xsOpenTopUp===entry.id
}
function xsTopUpNote(entry,text){
 if(xsTopUpIsOpen(entry))$('#xs-top-up-note').textContent=text
}
function xsTopUpPoll(entry){
 clearTimeout(entry.timer)
 if(entry.order?.status==='pending'&&xsWalletTopUps.has(entry.id)){
  entry.timer=setTimeout(()=>xsCheckTopUp(entry),3000)
 }
}
async function xsAcceptTopUpOrder(entry,order){
 const changed=entry.order?.status!==order.status
 entry.order=order
 if(order.status==='paid'){
  await entry.finish(order.result.body)
 }else if(changed&&xsTopUpIsOpen(entry))xsShowTopUp(entry)
}
async function xsStartTopUp(entry){
 if(!entry||entry.busy||!xsTopUpIsOpen(entry))return
 const field=$('#xs-top-up-amount'), amount=field.valueAsNumber
 if(!Number.isInteger(amount)||amount<1||amount>100000){
  xsTopUpNote(entry,'请输入 1 到 100000 之间的整数金额。')
  return field.focus()
 }
 entry.amount=amount
 entry.busy=true
 const button=$('[data-act=xs-top-up-start]')
 button.disabled=true
 try{
  await xsAcceptTopUpOrder(entry,await xsTopUpRequest('start',entry,amount))
  xsTopUpPoll(entry)
 }catch(error){xsTopUpNote(entry,error.message)}
 finally{entry.busy=false;button.disabled=false}
}
async function xsCheckTopUp(entry){
 if(!entry||entry.busy||entry.order?.status!=='pending')return
 clearTimeout(entry.timer)
 entry.busy=true
 xsTopUpNote(entry,'正在查询到账状态…')
 try{
  await xsAcceptTopUpOrder(entry,await xsTopUpRequest('status',entry))
  if(entry.order.status==='pending')xsTopUpNote(entry,'等待付款到账。')
  xsTopUpPoll(entry)
 }catch(error){
  xsTopUpNote(entry,error.message)
  if(Date.now()<entry.order.expiresAt)xsTopUpPoll(entry)
 }finally{entry.busy=false}
}
function xsPersonaReply(model,profile,room,messages,by,nameOf,fallback){
 const persona=[
  '称呼：'+profile.name,
  by==='che'&&room==='solo'?'资料范围：虚构的 AI 分身。没有阿澈和小宇的真实往事资料，也没有小宇对这些事情的本人说法。':'',
  profile.rel?'关系背景：'+profile.rel:'',
  profile.speechNote?'说话参考：'+profile.speechNote.slice(0,320):'',
  '场景：'+({solo:'单独聊聊',group:'前任团聊',duo:'情侣调解室'})[room],
  ...((profile.memories||[]).slice(-4).map(m=>[m.date,m.title,m.text].filter(Boolean).join(' ').slice(0,360)))
 ].filter(Boolean).join('\n').slice(0,3000)
 const history=messages.filter(m=>m.by&&m.text&&!m.offline).slice(-12).map(m=>{
  const role=m.by===by?'assistant':'user'
  const text=m.by==='me'||m.by===by?m.text:nameOf(m.by)+'：'+m.text
  return {role,content:text.slice(0,900)}
 })
 return xsTokenPayReply(model,history,fallback,persona)
}
async function xsOnlineReply(fallback){
 xsOnlineBusy=true
 xsRefresh()
 const messages=xsHistory.slice(xsOnlineStart).filter(m=>!m.offline).slice(-12)
  .map(m=>({role:m.own?'user':'assistant',content:m.text.slice(0,900)}))
 try{
  const result=await xsTokenPayReply(xsModel,messages,fallback)
  if(result.error)toast(result.error)
  const message={}
  xsWalletApplyReply(message,result,xsRefresh)
  xsHistory.push(message)
  xsRefresh()
 }finally{
  xsOnlineBusy=false
  xsPaintOnline()
 }
}
function xsConversationReply(text){
 if(xsModel)return xsOnlineReply(text)
 xsRespond(text)
}

function xsLoad(){
 try{xsSaved=JSON.parse(localStorage.getItem(xsStorageKey)||'{}')||{}}
 catch{xsSaved={}}
 for(const [id,data] of Object.entries(xsSaved)){
  if(data.deleted){
   const index=exes.indexOf(id)
   if(index>=0)exes.splice(index,1)
   if(P[id])P[id].memories=[]
  }else if(data.person){
   P[id]=data.person
   if(!data.person.memoryOnly&&!exes.includes(id))exes.unshift(id)
  }else if(P[id]){
   if(data.managed){
    const original=P[id].memories
    P[id].memories=data.memories.map(m=>m.xiaoshi?m:{...m,photo:m.photo??original[m.coverId]?.photo})
   }
   else P[id].memories.push(...data.memories)
  }
 }
}
const xsDeleted=id=>!!xsSaved[id]?.deleted
function xsConfirmDeletePerson(id){
 if(!exes.includes(id))return
 showSheet('xs-delete-person','删除分身「'+P[id].name+'」？',`
 <p class="intro note">这会删除该分身、它的回忆和本页单聊。已有的群聊发言会保留。删除后无法撤销。</p>
 ${B('xs-delete-person-confirm','确认删除分身','确认删除分身','primary cover-primary',id)}
 ${B('close','取消删除分身','取消','cover-action')}`)
}
function xsDeletePerson(id){
 const index=exes.indexOf(id)
 if(index<0)return
 const next={...xsSaved,[id]:{deleted:true}}
 try{localStorage.setItem(xsStorageKey,JSON.stringify(next))}
 catch{return toast('删除未保存，请检查浏览器存储后重试')}
 xsSaved=next
 const profile=P[id]
 const keys=profile.memories.map(m=>coverKey(id,m))
 exes.splice(index,1)
 profile.memories=[];profile.avatarPhoto=''
 delete profile.speechNote
 if(xsDraft.target===id){
  Object.assign(xsDraft,{nick:'',target:'',memories:[],speechNote:'',avatarPicked:false,avatarPhoto:'',look:0})
  xsAvatarRequested=false;xsAvatarCard=0;xsAskName=false
 }
 for(const key of keys)coverDiscard(key)
 xsAfterPersonDeletion(id)
 toast('分身已删除')
}
function xsMemoryPeople(){
 return [...new Set([...Object.keys(xsSaved).filter(id=>P[id]?.memoryOnly),...exes])]
}
function xsWrite(id,managed=!!xsSaved[id]?.managed,timeline=P[id].memories,keepAll=!!xsSaved[id]?.keepAll){
 const {memories,...profile}=P[id]
 const confirmed=managed||keepAll?timeline:timeline.filter(m=>m.xiaoshi)
 const record=profile.custom?{person:{...profile,memories:confirmed},managed,keepAll}:{memories:confirmed,managed}
 const next={...xsSaved,[id]:record}
 try{localStorage.setItem(xsStorageKey,JSON.stringify(next))}
 catch{if(!managed)xsSaved=next;return false}
 xsSaved=next
 return true
}
function xsCopy(text){
 const date=text.match(/(?:\d{4}[年./-]\d{1,2}(?:[月./-]\d{1,2}日?|月)?|\d{4}年(?:初|底|[春夏秋冬]天?)?|\d{1,2}月(?:\d{1,2}日)?|(?:前年|去年|今年|那年)(?:[春夏秋冬]天?)?(?:\d{1,2}月)?|(?:刚认识|刚在一起|分开前|分手前|分开后|分手后)(?:那[天阵]|不久)?)/)?.[0]||''
 const types=[[/认识|相识|第一次见面|初遇/,'相识'],[/海边|旅行|旅游/,'一起出门'],[/吵架|争执|冷战/,'一次争执'],[/生日|纪念日/,'特别的日子'],[/来看我|来找我|来.{1,8}找我|见面/,'一次见面'],[/分手(?![前后])|分开(?![前后])|告别/,'分别']]
 const label=types.find(([pattern])=>pattern.test(text))?.[1]
 const title=label||text.replace(/^(?:后来|然后|之后|再后来)[，,]?/,'').split(/[，,：:]/)[0].slice(0,16)||'一段回忆'
 return {text,title,date,photo:7,question:'你还记得「'+title+'」吗？',xiaoshi:true}
}
function xsSorted(items){
 const key=date=>{
  const parts=date.match(/^(\d{4})(?:[年./-](\d{1,2})(?:[月./-](\d{1,2}))?)?/)
  return parts?+parts[1]*10000+Number(parts[2]||0)*100+Number(parts[3]||0):null
 }
 const dated=items.filter(m=>key(m.date)!==null).sort((a,b)=>key(a.date)-key(b.date))
 return items.map(m=>key(m.date)===null?m:dated.shift())
}
function xsHome(){
 return `<section class="xs-card" aria-label="和小拾聊聊">
 <header class="chat-head xs-chat-head">${B('xs-home','返回小拾首页',I('ArrowLeft',24),'round')}<div><h2>小拾</h2><small>回忆助手</small></div></header>
 <div class="xs-head"><span class="xs-face">${I('Sparkles',23)}</span><h1>和小拾聊聊</h1><p>从一件小事说起，我帮你整理成回忆线。</p></div>
 <div id="xs-log" data-layout="mobile" role="log" aria-label="与小拾的对话" aria-live="polite">${xsMobileBubbles()}</div>
 <div class="xs-entry">
 <div class="xs-options"><div id="xs-actions" class="xs-actions">${xsActions()}</div></div>
 <p id="xs-online-status" class="fine" role="status"${xsOnlineBusy?'':' hidden'}>${xsOnlineBusy?'小拾正在回复…':''}</p>
 <div id="xs-wallet-hint" class="wallet-send-hint" hidden></div>
 <form class="compose xs-compose" id="xs-form">
 <textarea id="xs-input" rows="1" maxlength="800" enterkeyhint="send" placeholder="说说你想起的那件事…" aria-label="给小拾发消息" autocomplete="off">${esc(xsText)}</textarea>
 <div class="xs-compose-tools">${xsModelButton()}${B('xs-voice','语音输入',xsVoiceIcon('mic',21),'utility xs-mic')}<button class="go" aria-label="发送给小拾">${I('ArrowUp',22)}</button></div>
 </form>
 ${xsVoiceBar()}
 ${xsHistory.length>1?B('xs-resume','继续上次聊天','继续上次聊天','link xs-resume'):''}
 </div>
 </section>`
}
function xsBubbles(){
 return xsHistory.map(m=>`<p class="xs-bubble${m.own?' xs-own':''}">${esc(m.text)}</p>${xsWalletRetryControls(m)}`).join('')
}
function xsActions(){
 if(xsDraft.memories.length)return B('xs-draft','查看回忆草稿',I('BookHeart',16)+`回忆草稿 · ${xsDraft.memories.length} 段`,'xs-prompt xs-review')
 return B('xs-help','整理一段回忆','整理一段回忆','xs-prompt','memory')+B('xs-help','聊聊还没添加的人','聊聊还没添加的人','xs-prompt','person')
}
function xsRefresh(){
 const log=$('#xs-log')
 if(!log)return
 log.innerHTML=log.dataset.layout==='mobile'?xsMobileBubbles():xsBubbles()
 log.scrollTop=log.scrollHeight
 $('#xs-actions').innerHTML=xsActions()
 $('#xs-input').value=xsText
 xsPaintOnline()
}
function xsRespond(text,offline=false){
 xsHistory.push({text,offline});xsRefresh()
}
function xsHelp(kind){
 xsAskName=kind==='person'
 xsRespond(xsAskName?'你想怎么称呼对方？给个昵称就好，也可以直接说一件你们之间的事。':'可以一次说几件事，顺序随意。像「刚认识的时候……」「后来有一次……」，都可以直接发给我。')
 $('#xs-input').focus()
}
function xsCreationIntent(text){
 const command=text.replace(/[。！？!?]+$/,'').trim()
  .replace(/^(?:请|麻烦)?\s*(?:帮我|我想要|我想|我要|我说要)?\s*/,'')
 const after=command.match(/^(?:创建|生成|建立|建|做)(?:一个|个)?\s*(?:前任)?分身(?:\s*[、，,：:]?\s*(?:昵称叫|叫|给)?\s*[「“『"]?([\p{L}\p{N}·]{1,12})[」”』"]?)?$/u)
 if(after)return after[1]||''
 const before=command.match(/^(?:创建|生成|建立|建|做)(?:一个|个)?\s*(?:叫|名叫)?\s*[「“『"]?([\p{L}\p{N}·]{1,12}?)[」”』"]?\s*的\s*(?:前任)?分身$/u)
 const target=command.match(/^给\s*[「“『"]?([\p{L}\p{N}·]{1,12}?)[」”』"]?\s*(?:创建|生成|建立|建|做)(?:一个|个)?\s*(?:前任)?分身$/u)
 return before?.[1]||target?.[1]||null
}
function xsRequestAvatar(nick){
 xsDraft.memories=xsDraft.memories.filter(m=>xsCreationIntent(m.text)===null)
 if(nick){
  if(xsDraft.memories.length&&xsDraft.nick&&xsDraft.nick!==nick){
   return xsRespond('草稿里还有关于'+xsDraft.nick+'的回忆。先确认那份草稿，再开始创建'+nick+'的分身。')
  }
  if(xsDraft.nick&&xsDraft.nick!==nick)Object.assign(xsDraft,{speechNote:'',avatarPicked:false,avatarPhoto:'',look:0})
  xsDraft.nick=nick
  xsDraft.target=xsMemoryPeople().find(id=>P[id].name===nick)||''
 }
 xsAvatarRequested=!!$('#xs-log[data-layout="mobile"]')
 if(xsAvatarRequested){
  xsAvatarCard=0
  return xsCollectAvatarDetails()
 }
 if(xsDraft.memories.length){
  xsAskName=false
  xsRespond('先核对这几段回忆，接着就可以预览分身。')
  return xsDraftSheet()
 }
 xsAskName=!nick
 return xsRespond(nick?'好，先把分身昵称记成「'+nick+'」。说一件你们之间的事，我再帮你预览分身。':'你想把分身叫做什么？发一个昵称就好。')
}
function xsCollectAvatarDetails(){
 const nick=xsDraft.nick.trim()
 xsAskName=!nick
 if(!nick)return xsRespond('你想把分身叫做什么？发一个昵称就好。')
 const next=xsDraft.memories.length?'你可以接着讲。':'先说一件你们之间的事。'
 return xsRespond('好，先把分身昵称记成「'+nick+'」。'+next+'说「讲完了」或「就这些」时，我会发预览。')
}
function xsFinishAvatar(){
 if(!xsDraft.nick.trim()||!xsDraft.memories.length)return xsCollectAvatarDetails()
 xsAskName=false
 xsAvatarCard=xsHistory.length
 xsRespond('好，看看下面的分身预览。')
}
function xsSend(value){
 if(xsOnlineBusy)return
 let text=value.trim()
 if(!text)return $('#xs-input').focus()
 xsText=''
 xsHistory.push({text,own:true})
 if(/^(?:我想|帮我)?(?:整理|看看?|查看)?(?:回忆线|回忆时间线|回忆草稿)[。！!？?]?$/.test(text)){
  if(!xsDraft.memories.length)return xsRespond('先讲一件你记得的事吧，时间想不起来也可以。')
  xsRespond('我把这次聊到的片段放进草稿了，你可以先核对一下。')
  return xsDraftSheet()
 }
 const creation=xsCreationIntent(text)
 if(creation!==null)return xsRequestAvatar(creation)
 const ending=xsAvatarRequested&&text.match(/(?:^|[。！？!?；;\n])\s*(?:讲完了|就这些)[。！？!?.]*$/u)
 if(ending){
  text=text.slice(0,ending.index).trim()
  if(!text)return xsFinishAvatar()
 }
 const named=text.match(/(?:对方叫|(?:他|她)(?:的昵称)?叫|昵称[叫是：:]|叫(?:他|她))\s*[「“『]?([\p{L}\p{N}·]{1,12}?)(?=[」”』，,。！!；;\s]|$)/u)
  ||text.match(/^我(?:和|跟)([\p{L}\p{N}·]{1,8}?)(?:是|在|于|第一次|分手|认识)/u)
 const shortName=xsAskName&&/^[\p{L}\p{N}·]{1,6}$/u.test(text)&&!/[我你他她们是过了]/.test(text)
 if(named||shortName){
  const nick=named?.[1]||text
  const target=xsMemoryPeople().find(id=>P[id].name===nick)||''
  if(xsDraft.memories.length&&xsDraft.nick&&xsDraft.nick!==nick){
   xsAskName=false
   xsRespond('草稿里还有关于'+xsDraft.nick+'的回忆。你可以先处理这份草稿，再讲另一位。')
   return
  }
  if(xsDraft.nick&&xsDraft.nick!==nick)Object.assign(xsDraft,{speechNote:'',avatarPicked:false,avatarPhoto:'',look:0})
  xsDraft.nick=nick;xsDraft.target=target
 }
 xsAskName=false
 const pieces=text.split(/[。！？!?；;\n]+|[，,](?=\s*(?:后来|再后来|然后|之后|分[手开][前后]|(?:\d{4}|去年|前年|今年|那年)|我(?:们)?(?:是|在)))/).map(s=>s.trim()).filter(Boolean)
 let count=0, style=false
 for(const piece of pieces){
  if(/^(?:对方叫|(?:他|她)(?:的昵称)?叫|昵称[叫是：:]|叫(?:他|她))[\p{L}\p{N}·「“『」”』\s]+$/u.test(piece)||shortName)continue
  if(/(?:说话|讲话|回消息|聊天|语气)(?:很|比较|挺|总是|也|有点|方式)?/.test(piece)&&!/(?:有一次|那[天晚年]|当时|记得)/.test(piece)){
   if(/直接|直球|很短|话少|简短|冷淡|理性|讲道理|冷静|认真|温柔|耐心|柔和|体贴/.test(piece)){
    xsDraft.speechNote=piece;style=true;continue
   }
  }
  if(/^(?:嗯|哦|好的?|继续|可以|谢谢|不知道|记不清了|忘了|不记得了|那是同一次|日期忘了)[啊呀吧]*$/.test(piece))continue
  const memory=xsCopy(piece)
  if(xsDraft.memories.some(m=>m.text===memory.text))continue
  xsDraft.memories.push(memory);count++
 }
 if(count)xsDraft.memories=xsSorted(xsDraft.memories)
 if(ending)return xsFinishAvatar()
 if(xsAvatarRequested&&(count||named||shortName||style))xsAvatarCard=0
 if(count){
  const saved='先记下了 '+count+' 段。'+(xsDraft.memories.some(m=>!m.date)?'没说清的时间先空着。':'')
  if(xsAvatarRequested){
   xsAskName=!xsDraft.nick.trim()
   return xsRespond(saved+(xsAskName?'你可以继续讲，也可以先告诉我对方的昵称。':'你可以接着讲，讲完再告诉我。'))
  }
  return xsConversationReply(saved+'你可以继续说，也可以打开回忆草稿核对。')
 }
 if(style)return xsRespond('我把这个说话特点记进分身资料了。使用在线模型时，分身会参考它回复。')
 if(xsAvatarRequested&&(named||shortName))return xsCollectAvatarDetails()
 if(named||shortName)return xsRespond('好，就叫'+xsDraft.nick+'。你最先想起你们之间的哪件事？')
 return xsConversationReply('你可以再说具体一点，比如当时在哪里，或者发生了什么。')
}

function xsMemoryFields(m,i){
 return `<label class="field">时间<input class="entry" data-xs-index="${i}" data-xs-field="date" aria-label="第 ${i+1} 段时间" maxlength="30" value="${esc(m.date)}" placeholder="时间待补"></label>
 <label class="field">标题<input class="entry" data-xs-index="${i}" data-xs-field="title" aria-label="第 ${i+1} 段标题" maxlength="40" value="${esc(m.title)}"></label>
 <label class="field">回忆<textarea class="entry" data-xs-index="${i}" data-xs-field="text" aria-label="第 ${i+1} 段回忆" rows="2" maxlength="800">${esc(m.text)}</textarea></label>`
}
function xsDraftSheet(scroll=0){
 const d=xsDraft
 showSheet('xs-draft','回忆草稿',`<label class="field">这是谁的回忆？<select class="entry xs-select" id="xs-target">
 <option value="">新人物</option>${xsMemoryPeople().map(id=>`<option value="${esc(id)}"${id===d.target?' selected':''}>${esc(P[id].name)}</option>`).join('')}</select></label>
 ${d.target?'':`<label class="field">对方的昵称<input class="entry" id="xs-nick" maxlength="12" placeholder="怎么称呼对方？" value="${esc(d.nick)}"></label>`}
 ${d.memories.map((m,i)=>`<article class="xs-piece"><div class="between"><b>第 ${i+1} 段</b>${B('xs-remove','移除第 '+(i+1)+' 段','移除','link pink',i)}</div>${xsMemoryFields(m,i)}</article>`).join('')||'<p class="intro">草稿里还没有回忆，继续聊几句就好。</p>'}
 ${d.memories.length?`<div class="xs-sheet-actions">${B('xs-save','只存回忆','只存回忆','soft')}${B('xs-preview','预览分身','预览分身'+I('ChevronRight',16),'primary')}</div>`:''}
 ${B('close','继续和小拾聊','继续和小拾聊','link xs-continue')}`)
 sheet.scrollTop=scroll
}
function xsValidate(){
 const d=xsDraft
 const nick=d.nick.trim()
 if(!d.target&&!nick){toast('填一下对方的昵称吧');$('#xs-nick')?.focus();return false}
 if(!d.memories.length||d.memories.some(m=>!m.text.trim())){toast('写一点回忆内容，或移除空白的那段');return false}
 if(!d.target){
  d.target=xsMemoryPeople().find(id=>P[id].name===nick)||''
  d.nick=nick
 }
 return true
}
function xsAvatarOptions(id,fromDraft=true){
 const person=P[id]
 return {id,fromDraft,look:xsDraft.avatarPicked?xsDraft.look:person?.custom?Number(person.art)-3:xsDraft.look,avatarPhoto:xsDraft.avatarPicked?xsDraft.avatarPhoto:person?.avatarPhoto||''}
}
function xsLearningStatus(){return '<p class="fine minor">使用在线模型时，分身会参考资料和说话特点回复。</p>'}
function xsLearningInfo(id){
 const person=P[id]
 showSheet('xs-learning','资料学习',`<p class="note intro">使用在线模型时，分身会参考这位前任的回忆和说话特点回复。</p>
 <p class="note intro">资料来源：${esc(person.rel)} · ${person.memories.length} 段回忆</p>
 ${person.speechNote?`<p class="note intro">已记录的说话特点：${esc(person.speechNote)}</p>`:''}`)
}
function xsPreview(id='',fromDraft=true){
 xsEdit=xsAvatarOptions(id,fromDraft)
 xsPreviewSheet()
}
function xsPreviewSheet(){
 const f=xsEdit, person=P[f.id]
 const nick=person?.name||xsDraft.nick
 const updating=person&&!person.memoryOnly
 const example=(f.fromDraft?xsDraft.memories:person.memories)[0]
 const art=updating?person.art:3+f.look
 showSheet('xs-preview',updating?'分身资料':'确认创建分身',`<div class="row">${avatarFace('a'+art,f.avatarPhoto)}<div><h3>${esc(nick)}</h3><small>本地模拟对话</small></div></div>
 ${updating?'':avatarChoices(f.look,f.avatarPhoto,'xs-look','xs-avatar-upload')}
 <div class="xs-piece"><b>会带入的回忆</b><p class="xs-trial">${esc(example.text)}</p></div>
 ${xsLearningStatus()}
 ${B('xs-finish',updating?'保存并去单聊':'生成分身',updating?'保存并去单聊':'生成分身','primary')}
 ${B(f.fromDraft?'xs-draft':'close',f.fromDraft?'返回回忆草稿':'返回',f.fromDraft?'返回回忆草稿':'返回','link xs-continue')}`)
}
function xsClean(m){
 const title=m.title.trim()||xsCopy(m.text.trim()).title
 const coverId=m.coverId??(globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+'-'+Math.random().toString(36).slice(2))
 return {...m,coverId,title,date:m.date.trim(),text:m.text.trim(),question:'你还记得「'+title+'」吗？'}
}
function xsSave(makeAvatar,f=makeAvatar?xsEdit:null){
 const fromDraft=f?.fromDraft??true
 if(fromDraft&&!xsValidate())return
 let id=f?.id||xsDraft.target
 if(!id){
  id='xs-'+Date.now().toString(36)
  while(P[id])id+='x'
  P[id]={...xsLocalAvatar,name:xsDraft.nick,art:String(3+(f?.look??xsDraft.look)),rel:'小拾整理',custom:true,memoryOnly:true,memories:[]}
 }
 const person=P[id]
 if(fromDraft){
  if(xsDraft.speechNote&&person.custom)person.speechNote=xsDraft.speechNote
  const combined=person.memories.slice()
  for(const memory of xsDraft.memories.map(xsClean)){
   if(!combined.some(m=>m.text===memory.text&&m.date===memory.date))combined.push(memory)
  }
  person.memories=xsSaved[id]?.managed?xsOrderTimeline(combined):[...combined.filter(m=>!m.xiaoshi),...xsSorted(combined.filter(m=>m.xiaoshi))]
 }
 if(makeAvatar&&person.memoryOnly){
  Object.assign(person,xsLocalAvatar,{memoryOnly:false,art:String(3+f.look),avatarPhoto:f.avatarPhoto||''})
  exes.unshift(id)
 }
 const saved=xsWrite(id)
 if(fromDraft){
  xsAvatarRequested=false;xsAvatarCard=0
  Object.assign(xsDraft,{nick:person.name,target:id,memories:[],speechNote:'',avatarPicked:false,avatarPhoto:'',look:0})
  xsRespond('关于'+person.name+'的回忆整理好了。你还可以继续聊。')
 }
 memoryId=id
 if(makeAvatar)xsStartSolo(id)
 else xsRefreshMemory()
 toast(saved?(makeAvatar?'已准备好单聊':'回忆已保存'):'这个浏览器无法在刷新后保留资料，本次仍可查看')
}
function xsTimelineDate(date){
 const text=date.trim().replace(/^(?:大概|大约|约莫|约)\s*/,'')
 const parts=text.match(/^(\d{4})(?:[年./-]\s*(\d{1,2})(?:[月./-]\s*(\d{1,2}))?)?/)
 if(!parts)return null
 const season={春:3,夏:6,秋:9,冬:12}[text.match(/^\d{4}年\s*([春夏秋冬])/)?.[1]]
 return +parts[1]*10000+Number(parts[2]||season||0)*100+Number(parts[3]||0)
}
function xsOrderTimeline(items){
 const dated=items.filter(m=>xsTimelineDate(m.date)!==null)
 dated.sort((a,b)=>xsTimelineDate(a.date)-xsTimelineDate(b.date))
 return dated.concat(items.filter(m=>xsTimelineDate(m.date)===null))
}
function xsManageMemories(){
 const id=memoryId, memories=P[id].memories
 const ordered=xsOrderTimeline(memories)
 const unknown=memories.filter(m=>xsTimelineDate(m.date)===null)
 const rows=ordered.map(m=>{
  const i=memories.indexOf(m), place=unknown.indexOf(m)
  const controls=(place>0?B('xs-move-up','上移'+m.title,I('ArrowUp',16),'memory-move',i):'')
   +(place>=0&&place<unknown.length-1?B('xs-move-down','下移'+m.title,I('ArrowDown',16),'memory-move',i):'')
  return `${place===0?'<h3 class="memory-manage-sub">时间待补</h3>':''}
  <div class="memory-manage-row">${B('xs-edit','编辑'+m.title,`<b>${esc(m.title)}</b><small>${esc(m.date||'时间待补')}</small>`,'memory-manage-item',i)}
  <div class="memory-manage-actions">${controls}</div></div>`
 }).join('')
 showSheet('xs-manage','管理回忆',`<p class="memory-manage-note">和 ${esc(P[id].name)} 的回忆 · ${memories.length} 段</p>
 ${rows||'<p class="memory-manage-note">还没有回忆，可以先添加一段。</p>'}
 ${B('xs-add-memory','新增回忆',I('Plus',18)+'新增回忆','primary cover-primary')}
 ${B('xs-return-timeline','返回回忆时间线','返回回忆时间线','cover-action')}`)
}
function xsEditMemory(i,fromManage=sheetType==='xs-manage'){
 const original=P[memoryId].memories[i]
 if(original)coverKey(memoryId,original)
 xsEdit={id:memoryId,i,fromManage,memory:original?{...original}:{date:'',title:'',text:'',xiaoshi:true,photo:7}}
 const mode=original?'编辑回忆':'新增回忆'
 showSheet('xs-edit',mode,`${xsMemoryFields(xsEdit.memory,0)}
 <p class="memory-manage-note">保存后，这些回忆会留在当前浏览器。</p>
 ${B('xs-update','保存修改','保存修改','primary cover-primary')}
 ${original?B('xs-delete','删除这段回忆','删除这段回忆','cover-action cover-danger'):''}
 ${fromManage?B('xs-manage','返回管理回忆','返回','cover-action'):''}`)
}
function xsCommitTimeline(id,items,fromManage,success,removedCover){
 const timeline=xsOrderTimeline(items)
 if(!xsWrite(id,true,timeline))return toast('保存失败，浏览器里的原有回忆仍然保留')
 P[id].memories=timeline
 if(removedCover)coverDiscard(removedCover)
 xsRefreshMemory(fromManage)
 toast(success)
}
function xsUpdateMemory(remove=false){
 const {id,i,memory,fromManage}=xsEdit
 if(!remove&&!memory.text.trim()){toast('写一点回忆内容再保存');return}
 const items=P[id].memories.slice(), original=items[i]
 items.forEach(m=>coverKey(id,m))
 let removedCover
 if(remove){
  if(!original)return
  removedCover=coverKey(id,original)
  items.splice(i,1)
 }else{
  const edited=xsClean(memory)
  if(original){
   if(edited.title===original.title&&edited.text===original.text)edited.question=original.question
   else{delete edited.reply;edited.edited=true}
   items[i]=edited
  }else items.push(edited)
 }
 xsCommitTimeline(id,items,fromManage,remove?'回忆已删除':original?'修改已保存':'回忆已添加',removedCover)
}
function xsMoveMemory(i,step){
 const items=P[memoryId].memories.slice()
 items.forEach(m=>coverKey(memoryId,m))
 const unknown=items.map((m,index)=>xsTimelineDate(m.date)===null?index:-1).filter(index=>index>=0)
 const current=unknown.indexOf(i),next=unknown[current+step]
 if(current<0||next===undefined)return
 const entry=items[i]
 items[i]=items[next];items[next]=entry
 xsCommitTimeline(memoryId,items,true,'顺序已保存')
}

function xsHandle(action,value){
 if(xsOnlineBusy&&action==='xs-help')return
 switch(action){
 case 'xs-wallet':xsWalletPanel();break
 case 'xs-wallet-connect':xsConnectWallet();break
 case 'xs-wallet-disconnect':xsWalletDisconnect();break
 case 'xs-wallet-retry':xsWalletRetryActions.get(value)?.();break
 case 'xs-top-up':{
  const entry=xsWalletTopUps.get(value)
  if(entry){xsOpenTopUp=value;xsShowTopUp(entry);xsTopUpPoll(entry)}
  break
 }
 case 'xs-top-up-start':xsStartTopUp(xsWalletTopUps.get(value));break
 case 'xs-top-up-check':xsCheckTopUp(xsWalletTopUps.get(value));break
 case 'xs-models':xsChooseModel();break
 case 'xs-set-model':xsSetModel(value);break
 case 'xs-help':xsHelp(value);break
 case 'xs-draft':xsDraftSheet();break
 case 'xs-remove':xsDraft.memories.splice(+value,1);xsRefresh();xsDraftSheet(sheet.scrollTop);break
 case 'xs-save':xsSave(false);break
 case 'xs-preview':if(xsValidate())xsPreview(xsDraft.target);break
 case 'xs-upgrade':xsPreview(value,false);break
 case 'xs-look':xsEdit.look=+value;xsEdit.avatarPhoto='';xsPreviewSheet();break
 case 'xs-avatar-upload':
  avatarStart(xsEdit.look,xsEdit.avatarPhoto,(look,photo)=>Object.assign(xsEdit,{look,avatarPhoto:photo}),xsPreviewSheet);break
 case 'xs-learning':xsLearningInfo(value);break
 case 'xs-delete-person':xsConfirmDeletePerson(value);break
 case 'xs-delete-person-confirm':xsDeletePerson(value);break
 case 'xs-finish':xsSave(true);break
 case 'xs-card-confirm':
  if(+value===xsAvatarCard&&xsValidate())xsSave(true,xsAvatarOptions(xsDraft.target))
  break
 case 'xs-edit':xsEditMemory(+value);break
 case 'xs-manage':xsManageMemories();break
 case 'xs-add-memory':xsEditMemory(-1,true);break
 case 'xs-return-timeline':xsReturnTimeline();break
 case 'xs-move-up':xsMoveMemory(+value,-1);break
 case 'xs-move-down':xsMoveMemory(+value,1);break
 case 'xs-update':xsUpdateMemory();break
 case 'xs-delete':showSheet('xs-delete','删除这段回忆？',`<p class="memory-manage-note">${esc(xsEdit.memory.title)}</p>${B('xs-delete-confirm','确认删除','确认删除','primary cover-primary')}${B('xs-cancel-delete','返回编辑','返回编辑','cover-action')}`);break
 case 'xs-cancel-delete':xsEditMemory(xsEdit.i,xsEdit.fromManage);break
 case 'xs-delete-confirm':xsUpdateMemory(true);break
 }
}

document.addEventListener('input',e=>{
 const {id,value,dataset}=e.target
 if(id==='xs-input')xsText=value
 if(id==='xs-nick')xsDraft.nick=value
 if(dataset.xsField){
  const item=sheetType==='xs-edit'?xsEdit.memory:xsDraft.memories[+dataset.xsIndex]
  item[dataset.xsField]=value
 }
})
document.addEventListener('change',e=>{
 if(e.target.id!=='xs-target')return
 xsDraft.target=e.target.value
 const nick=P[xsDraft.target]?.name||''
 if(xsDraft.nick!==nick)Object.assign(xsDraft,{avatarPicked:false,avatarPhoto:'',look:0})
 xsDraft.nick=nick
 xsDraftSheet(sheet.scrollTop)
})
