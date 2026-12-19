'use strict'
const $ = s=>document.querySelector(s)
const esc = value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const icon = (name,size=20)=>`<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]}</svg>`
const btn=(action,title,content,cls='plain',arg='')=>`<button type="button" class="${cls}" data-act="${action}" data-id="${esc(arg)}" title="${esc(title)}" aria-label="${esc(title)}">${content}</button>`
const I=icon, B=btn
const chat=$('#messages'),stream=$('#stream'),input=$('#input'),dialog=$('#dialog'),picker=$('.picker')
const sheet=dialog, xsDesktop=$('#xs-desktop')
const acheDesktop=$('#ache-desktop')
const preset=[
 {name:'林夏',rel:'大学初恋',art:0,
 memories:[['2020.09','第一次见面','开学第一天，你把学生证落在食堂，我追了半个校园才还给你。','还记得我们第一次见面吗？'],['2021.06','图书馆的雨夜','你带了两把伞来接我，明明绕了半个学校，非说是顺路。','你还记得图书馆那场雨吗？'],['2023.06','毕业那天','我们都在等对方先说别走。车门关上之前，谁也没开口。','如果当时有人先开口呢？']]},
 {name:'阿哲',rel:'异地恋',art:1,
 memories:[['2023.10','第一张车票','第一次坐四个小时的车见你，见面却只来得及吃一碗面。','你还记得我们第一次见面吗？'],['2024.01','周五晚九点','你把手机靠在水杯上，我们就这么隔着屏幕看了一场雨。','想聊聊那段周五视频的日子。'],['2024.08','五分钟的电话','每天一小时的通话渐渐缩成五分钟。我们都说最近忙。','我们是怎么走散的？']]},
 {name:'小满',rel:'上一任',art:2,
 memories:[['2025.03','第一次心动','去公园野餐，你带了两只橘子，说那是口袋里的小太阳。','当时为什么喜欢我？'],['2025.09','海边的日落','错过了夕阳，你把一只橘子举到我眼前。海浪声里有我们的笑。','你记得海边的日落吗？'],['2026.04','最后一次散步','送你走到路口，红灯变了三次，我们终于说了再见。','我想好好告别。']]}
]
const people={me:{name:'小鱼',art:'me'},partner:{name:'小宇',trait:'我的现任',art:'partner'},che:{name:'阿澈',rel:'小宇的前任',art:3,memories:[],opening:acheOpening}}
const presetMembers=['0','1','2']
const exes=[...presetMembers]
let members=[...presetMembers]
const fromDesktopMemory=([date,title,text,question])=>({date,title,text,question})
const P=Object.fromEntries(preset.map((p,i)=>[String(i),{...p,memories:p.memories.map(fromDesktopMemory)}]))
const pair=['partner','0','che']
const rooms={group:'前任团聊',duo:'情侣调解室'}
const person=id=>people[id]||preset[Number(id)]
const avatar=(id,online=false)=>avatarFace(['me','partner'].includes(id)?id:'a'+person(id).art,person(id).avatarPhoto,online)
const paired=id=>id==='duo'
const isSolo=id=>!(id in rooms)
const title=id=>rooms[id]||person(id).name
const roster=id=>id==='group'?members:paired(id)?pair:[id]
const scripts={
 group:['我有那么难懂吗？','我适合什么样的人？','那我该怎么改？','我总说没事，你们真的信吗？','吵架后谁该先低头？','你们还记得我什么？','还想联系前任怎么办？','分手后还能做朋友吗？','我是不是太缺安全感了？'],
 duo:['我们能不能定个约定？','约会又迟到了','忘记了纪念日','消息总是隔很久才回','我还是有点委屈','好，就这么说定了'],
 solo:['你还记得我什么？','我们为什么会分开？','我想好好告别','当时为什么喜欢我？','那时我该怎么做？','你最近好吗？'],
 healing:['我还是很想你','还想联系前任怎么办？','我想好好告别','我想走出来','我能学到什么？','分手后还能做朋友吗？'],
 custom:['你还记得那天吗？','那时我该怎么做？','我想好好告别','你怎么理解那句话？','我依然很想你','我能学到什么？']
}
const question='你们说，跟我谈恋爱最累的地方是什么？'
const conflict='小宇，你每次隔好几个小时才回消息，我真的很难受。'
const starts=Scripted.starts
const isPresetGroup=cast=>cast.join(',')===presetMembers.join(',')
function groupReplies(cast,text,turn=0,prev='',seen=[],target=''){
 const scripted=Scripted.group(text,turn,prev,seen,!target&&isPresetGroup(cast))
 return cast.map(by=>{
  const p=person(by)
  return p.custom?customReply(p,text,turn,seen,prev):scripted[Number(by)]
 })
}
function seed(id){
 const q=id==='group'?question:conflict
 const t=new Date(Date.now()-4*60000).toTimeString().slice(0,5)
 if(isSolo(id))return [{by:id,text:starts[id]||person(id).opening,t}]
 const cast=roster(id)
 const replies=id==='group'?groupReplies(cast,q):Scripted.duo(q,0,'')
 return [{by:'me',text:q,t},...replies.map((text,i)=>({by:cast[i],text,t}))]
}
let active='xiaoshi', stage='单身中', guide=false, currentModal='', sheetType='', memoryId='0', toastTimer, groupCandidate='', acheFromDuo=false
const chats={}, drafts={}, pages={}, pending={}
const savedAcheChat=acheReadChat('desktop')
if(savedAcheChat.length)chats.che=savedAcheChat
const acheConsentKey='wenqianren.ache.desktop.consent'
let acheConsentInMemory='new', acheReturnRoom='duo', achePendingTopic=''
function messages(id=active){return chats[id]??=seed(id)}
function toast(s){
 const t=dialog.open?$('#d-note'):$('#toast')
 t.textContent=s;t.hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.hidden=true,2400)
}
const now=()=>new Date().toTimeString().slice(0,5)
function nav(){
 const pos=$('.nav-inner')?.scrollTop||0
 $('#nav').innerHTML=`<div class="brand"><img src="logo.svg" alt="">问前任${btn('hide-nav','收起菜单',icon('X'),'plain mobile')}</div>
 <div class="nav-inner"><h3 class="nav-label">聊天室</h3>
 ${btn('room','和小拾聊聊',icon('Sparkles',23)+'和小拾聊聊',`room ${active==='xiaoshi'?'active':''}`,'xiaoshi')}
 ${Object.entries(rooms).map(([id,name])=>btn('room',name,icon(id==='group'?'MessagesSquare':'HeartHandshake',23)+name,`room ${active===id?'active':''}`,id)).join('')}
 ${btn('ache-entry','现任的前任',icon('MessageCircleHeart',23)+'<span class="who"><b>现任的前任</b><small>阿澈 · 小宇的前任</small></span>',`room ${active==='che'||active==='ache'?'active':''}`)}
 <div class="rule"></div><h3 class="nav-label">我的前任 <span>${exes.length}</span></h3>
 ${exes.map(id=>btn('room','和'+P[id].name+'单聊',avatar(id,true)+`<span class="who"><b>${esc(P[id].name)}</b><small>${esc(P[id].rel)}</small></span>`,`person ${active===id?'active':''}`,id)).join('')}
 ${btn('create','创建前任分身',icon('Plus',18)+'创建前任分身','add')}</div>
 <div class="profile">${btn('stage','情感阶段',avatar('me')+`<span class="who"><b>小鱼</b><small>${stage} ${icon('ChevronDown',13)}</small></span>`,'')+btn('settings','设置',icon('Settings',21))}</div>`
 $('.nav-inner').scrollTop=pos
}
const doodles=`<svg class="doodles" viewBox="0 0 536 134" fill="none" aria-hidden="true">
<g stroke-linecap="round" stroke-linejoin="round">
 <path d="M61 54C52 44 32 42 34 30C35 23 44 23 51 31C52 21 63 18 66 27C69 35 63 44 61 54Z" stroke="#ff8493" stroke-width="3.8" transform="rotate(-9 45 30)"/>
 <path d="M124 8l-3 10m-11-11 3 10m-17-3 9 8" stroke="#fff" stroke-width="4"/>
 <path d="M448 17l2 11m13-13-5 12m18-3-10 8" stroke="#fd8e86" stroke-width="4.2"/>
 <path d="M9 93q18 0 18-18 0 18 18 18-18 0-18 18 0-18-18-18ZM481 61q20 0 20-19 0 19 20 19-20 0-20 20 0-20-20-20Z" fill="#fff" stroke="#fff" stroke-width="2.5"/>
 <path d="M484 100q11 0 11-12 0 12 11 12-11 0-11 11 0-11-11-11Z" fill="#ffad58" stroke="#ffad58" stroke-width="2"/>
</g></svg>`
function head(){
 const id=active,single=isSolo(id),group=id==='group',p=person(id)
 const modelSlot=$('#chat-model-slot')
 modelSlot.hidden=!single&&!group
 if(!modelSlot.hidden)modelSlot.innerHTML=xsChatModelButton()
 const sub=group?members.length+' 位 AI 前任在线':id==='che'?acheRole:single?'AI 分身':'4 人群聊 · 双方前任参与'
 const art=group&&isPresetGroup(members)?`<div class="art">${doodles}<div class="trio"></div></div>`:`<div class="cast ${single?'':'pairs'}">${(group?members:single?[id]:[pair[1],'me','partner','che']).map(x=>avatar(x)).join('')}</div>`
 const name=esc(title(id))
 document.title='问前任 · '+title(id)
 $('#head').className=group?'':single?'solo':'pair'
 $('#head').style.setProperty('--tone',['#ffdfdf','#ffeec4','#ede1ff'][p?.art%3]||'#fff1ee')
 $('#head').innerHTML=`<div class="head-inner">${btn('nav','打开菜单',icon('Menu',22),'mobile plain')}<div class="head-title"><h1>${name}${group?'<svg class="accents" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="4.5" stroke-linecap="round"><path d="M7 4l-1 9M21 7l-7 10M28 21l-9 2"/></svg>':''}</h1>
 ${btn('members','查看成员',`<span class="dot"></span>${sub}${icon('ChevronRight',14)}`,'sub')}</div>${art}
 <div class="header-actions">${id==='che'&&acheFromDuo?btn('room','返回调解室',icon('ArrowLeft',18)+'<span>返回调解室</span>','timeline-btn','duo'):
  single&&id!=='che'?btn('memory','回忆时间线',icon('BookHeart',19)+'<span>回忆时间线</span>','timeline-btn',id):''}
 ${btn('history','聊天记录',icon('History',21),'round')+btn('more','更多选项',icon('Ellipsis',22),'round')}</div></div>`
 input.placeholder=group?'有什么想问前任们的？':single?`和${p.name}说说心里话…`:'说说你们遇到的矛盾…'
 $('[data-act=mention]').hidden=single
}
function suggestions(){
 const id=active
 if(id==='xiaoshi')return
 if(id==='che'){
  $('#suggest').innerHTML=acheQuestions.map(q=>btn('ask',q,icon('MessageCircleHeart',17)+esc(q),'chip',q)).join('')
  return
 }
 const list=scripts[isSolo(id)?(person(id).custom?'custom':guide?'healing':'solo'):id]
 const offset=(pages[id]||0)*3%list.length
 $('#suggest').innerHTML=list.slice(offset,offset+3).map((q,i)=>btn('ask',q,icon(['MessageCircleHeart','Sparkles','Lightbulb'][i],17)+esc(q),'chip',q)).join('')+btn('shuffle','换一换',icon('RefreshCw',15)+'换一换','reload')
}
function renderMessage(message,i,animate=false){
 const {by,text,loading,notice}=message
 if(notice)return `<p class="group-notice" data-index="${i}">${esc(text)}</p>`
 const own=by==='me',p=person(by)
 const content=loading?'<span class="typing" aria-label="正在输入"><i></i><i></i><i></i></span>':esc(text)
 if(paired(active)&&by!=='me'&&by!=='partner'){
  const role=by==='che'?'对方的前任':'我的前任'
  return `<article class="duo-interjection" data-index="${i}"><div class="duo-speaker">${esc(p.name)} · ${role}</div><p>${content}</p>${xsWalletRetryControls(message)}</article>`
 }
 return `<article class="msg ${own?'mine':''} ${animate?'new':''}" data-index="${i}">${own?avatar(by):btn('person',p.name,avatar(by),'sender',by)}
 <div class="msg-info">${own?'':`<div class="meta"><b>${esc(p.name)}</b>${by==='partner'?'<span class="tag t4">我的现任</span>':''}</div>`}<div class="bubble">${content}</div>${xsWalletRetryControls(message)}</div></article>`
}
function draw(scroll=true,animate=false){
 const list=messages()
 const loading=pending[active]?.[0]
 const len=list.length
 chat.innerHTML=list.map((m,i)=>(!i||m.divide?`<time class="time">今天　${esc(m.t)}</time>`:'')+renderMessage(m,i,animate&&i===len-1)).join('')+(loading?renderMessage({by:loading.by,loading:true},len):'')
 if(isSolo(active)&&len===1&&person(active).memories.length){
   const p=person(active)
   const signs=[['Coffee','CloudRain','Heart'],['MapPin','Moon','Clock3'],['Flower2','Waves','Sun']][Number(active)]||['MessageCircleHeart','BookHeart','Heart']
   const cards=p.memories.map(([date,label,desc],i)=>btn('revisit','聊聊'+label,`<span>${icon(signs[i%signs.length],21)}${esc(date||'时间待补')}</span><b>${esc(label)}</b><small>${esc(desc)}</small><em>聊聊这一刻 ${icon('ArrowRight',14)}</em>`,'flash',active+'-'+i)).join('')
   chat.insertAdjacentHTML('beforeend',`<section class="recollections"><h3>${icon('History',17)}想回到哪个瞬间？</h3><div>${cards}</div></section>`)
 }
 const send=$('.send')
 send.disabled=!!loading
 send.innerHTML=loading?'回复中':icon('Send',18)+'发送'
 if(scroll)bottom()
 updateLatest()
}
function bottom(){stream.scrollTop=stream.scrollHeight}
function updateLatest(){$('.latest').hidden=stream.scrollHeight-stream.scrollTop-stream.clientHeight<72}
function resetInput(){
 input.style.height=''
 if(input.scrollHeight>input.clientHeight+1)input.style.height=input.scrollHeight+'px'
}
function drawXsDesktop(){
 xsDesktop.innerHTML=`<header class="xs-desktop-bar">
 ${btn('nav','打开菜单',icon('Menu',22),'mobile plain')}
 <span class="xs-desktop-label">小拾</span>
 ${btn('xs-memories','回忆时间线',icon('BookHeart',17)+'回忆时间线','xs-history')}</header>
 <div class="xs-workspace">
 <div class="xs-intro"><span class="xs-face">${icon('Sparkles',25)}</span><h1>和小拾聊聊</h1><p>从一件小事说起，我帮你把往事整理成回忆线。</p></div>
 <div id="xs-log" role="log" aria-label="与小拾的对话" aria-live="polite">${xsBubbles()}</div>
 <div class="xs-entry">
 <div class="xs-actions"><div id="xs-actions" class="xs-actions">${xsActions()}</div>${xsModelButton()}</div>
 <p id="xs-online-status" class="note" role="status" hidden></p>
 <div id="xs-wallet-hint" class="wallet-send-hint" hidden></div>
 <form class="xs-compose" id="xs-form">
 <textarea id="xs-input" rows="2" maxlength="800" enterkeyhint="send" placeholder="说说你想起的那件事…" aria-label="给小拾发消息">${esc(xsText)}</textarea>
 <button class="go" aria-label="发送给小拾">${icon('ArrowUp',20)}</button>
 </form></div></div>`
 resizeXsInput()
 xsPaintOnline()
 const log=$('#xs-log');log.scrollTop=log.scrollHeight
}
function resizeXsInput(){
 const field=$('#xs-input')
 field.style.height=''
 if(field.scrollHeight>field.clientHeight)field.style.height=field.scrollHeight+'px'
}
function openRoom(id){
 if(id==='che'&&acheConsent()!=='approved')return acheEntry()
 if(xsDeleted(id))return toast('这位分身已删除')
 if(id==='duo'&&!pair[1])return toast('先创建一位前任分身')
 if(active!=='ache'&&!xsDeleted(active))drafts[active]=input.value
 active=String(id)
 $('#chat-wallet-hint').hidden=true
 hideNav();closeModal();closePicker();nav()
 const isAssistant=active==='xiaoshi'
 const isConsent=active==='ache'
 xsDesktop.hidden=!isAssistant
 acheDesktop.hidden=!isConsent
 for(const panel of [$('#head'),stream,$('#bottom')])panel.hidden=isAssistant||isConsent
 if(isConsent){
  document.title='问前任 · 现任的前任'
  drawAchePage()
  return
 }
 if(isAssistant){
   document.title='问前任 · 和小拾聊聊'
   drawXsDesktop()
   return
 }
 head();suggestions()
 input.value=drafts[active]||'';resetInput()
 draw(false)
 stream.scrollTop=messages().length>seed(active).length?stream.scrollHeight:0
 updateLatest()
}
function acheConsent(){
 try{
  const stored=localStorage.getItem(acheConsentKey)
  if(['pending','approved','declined'].includes(stored))return stored
 }catch{}
 return acheConsentInMemory
}
function setAcheConsent(status){
 acheConsentInMemory=status
 try{localStorage.setItem(acheConsentKey,status)}catch{}
}
function drawAchePage(){
 const consent=acheConsent()
 const status={
  new:'和阿澈单聊前，需要先征得小宇同意。',
  pending:'等待小宇同意 · 模拟',
  approved:'小宇已同意 · 模拟',
  declined:'小宇暂时不同意 · 模拟'
 }[consent]
 const actions={
  new:btn('ache-request','发送模拟请求',icon('MessageCircleHeart',18)+'发送模拟请求','primary'),
  pending:btn('ache-approve','模拟小宇同意','模拟小宇同意','primary')+
   btn('ache-decline','模拟小宇暂不同意','模拟小宇暂不同意','cover-action'),
  approved:btn('ache-continue','和阿澈聊聊',icon('MessageCircleHeart',18)+'和阿澈聊聊','primary'),
  declined:btn('ache-request','重新发送模拟请求','重新发送模拟请求','cover-action')+
   btn('room','返回调解室','返回调解室','cover-action','duo')
 }[consent]
 acheDesktop.innerHTML=`<header class="ache-desktop-header">
 ${btn('nav','打开菜单',icon('Menu',22),'mobile plain')}
 ${btn('ache-back','返回',icon('ArrowLeft',20),'round')}
 <h1 id="ache-desktop-title">现任的前任</h1></header>
 <div class="ache-desktop-card"><div class="row">${avatar('che')}<div><h2>阿澈</h2><small>${acheRole}</small></div></div>
 <p class="ache-desktop-status" role="status">${status}</p>
 <p class="note">此流程为模拟，不会联系小宇。</p>
 <div class="ache-desktop-actions">${actions}
 ${chats.che?.some(message=>message.by==='me')?btn('ache-history','阿澈的聊天记录',icon('History',18)+'阿澈的聊天记录','cover-action'):''}</div></div>`
}
function acheEntry(){
 if(active==='ache')return
 acheReturnRoom=active==='che'&&acheConsent()!=='approved'?'duo':active
 const lastTurn=chats.duo?.slice(1).findLast(message=>message.by==='me')
 achePendingTopic=active==='duo'?(input.value.trim()||lastTurn?.text||''):''
 openRoom('ache')
}
function acheContinue(){
 if(acheConsent()!=='approved')return
 if(achePendingTopic)return modal('ache-topic','和阿澈单聊',acheTopicChoices(achePendingTopic))
 openAche()
}
function openAche(topic=''){
 if(acheConsent()!=='approved')return acheEntry()
 acheFromDuo=acheReturnRoom==='duo'
 achePendingTopic=''
 openRoom('che')
 if(topic){
  const draft=[input.value,topic].filter(Boolean).join('\n')
  if(draft.length>input.maxLength)return toast('阿澈的草稿空间不足，这次没有带入话题')
  input.value=draft
  resetInput()
 }
}
async function respond(id){
 const queue=pending[id]
 if(!queue?.length)return
 const m=queue[0]
 if(m.model){
  const result=await xsPersonaReply(m.model,P[m.by]||person(m.by),isSolo(id)?'solo':id,messages(id),m.by,by=>person(by)?.name||'参与者',m.text)
  if(pending[id]!==queue)return
  if(queue[0]!==m){
   if(queue.length)respond(id)
   return
  }
  xsWalletApplyReply(m,result,()=>{
   if(id==='che')acheSaveChat('desktop',messages(id))
   if(active===id)draw(false)
  })
  if(result.error&&active===id)toast(result.error)
 }
 const keep=stream.scrollHeight-stream.scrollTop-stream.clientHeight<92
 queue.shift()
 messages(id).push(m)
 if(id==='che')acheSaveChat('desktop',messages(id))
 if(active===id)draw(keep,true)
 if(queue.length)setTimeout(()=>{if(pending[id]===queue)respond(id)},980)
}
function ask(raw,typed=false,moment=null){
 const text=raw.trim(),id=active
 if(id==='che'&&acheConsent()!=='approved')return acheEntry()
 if(!xsRequireWallet('chat-wallet-hint',input,raw))return
 if(!text){input.focus();toast('先写下你想问的话吧');return}
 if(pending[id]?.length){toast('等大家说完再继续吧');return}
 if(id==='group'&&!members.length)return toast('请先添加一位分身')
 const list=messages(),past=list.filter(m=>m.by==='me'),n=past.length,prev=past.at(-1)?.text||''
 const t=now()
 const cast=roster(id)
 const mentioned=id==='group'?groupMention(text):''
 if(mentioned&&!cast.includes(mentioned)){toast('这位分身已不在群里，请重新指定');return}
 const target=id==='group'?mentioned:cast.find(x=>text.startsWith('@'+person(x).name))
 const prompt=target?text.slice(person(target).name.length+1).trim():text
 const seen=list.filter(m=>m.by&&m.by!=='me').map(m=>m.text)
 const replies=id==='che'?[acheLocalReply(text)]:isSolo(id)?[person(id).custom?customReply(person(id),text,n,seen,list.at(-1).text):Scripted.solo(Number(id),text,n,prev,seen)]
  :id==='duo'?Scripted.duo(prompt,n,prev,seen,past.slice().reverse().find(m=>/消息|迟到|纪念日|家务|游戏/.test(m.text))?.text)
  :groupReplies(cast,prompt,n,prev,seen,target)
 if(moment&&isSolo(id)){
   const p=person(id)
   if(p.custom||moment.xiaoshi||moment.edited)replies[0]=Scripted.custom(p.tone??Number(id),text,n,moment.text,seen)
   else replies[0]=memoryLines[id]?.[moment.coverId??P[id].memories.indexOf(moment)]||replies[0]
 }
 const queue=cast.map((by,i)=>({by,text:replies[i],t,model:by==='partner'?'':xsModel})).filter(m=>!target||m.by===target)
 list.push({by:'me',text,t,divide:list.at(-1)?.t!==t})
 if(id==='che')acheSaveChat('desktop',list)
 if(typed){input.value='';resetInput()}
 if(id==='duo'&&/消息|迟到|忘记/.test(text))pages[id]=0
 else pages[id]=(pages[id]||0)+1
 suggestions();closePicker()
 pending[id]=queue
 draw(true,true)
 setTimeout(()=>{if(pending[id]===queue)respond(id)},700)
}
function closePicker(){
 picker.hidden=true
 document.querySelectorAll('.tools .on').forEach(el=>el.classList.remove('on'))
}
function togglePicker(type){
 const was=picker.dataset.type===type&&!picker.hidden
 closePicker()
 if(was)return
 picker.hidden=false;picker.dataset.type=type
 $('[data-act='+type+']').classList.add('on')
 picker.innerHTML=type==='emoji'?'<div class="emoji-grid">'+[...'😂🥲😅🙃🥹😭😏🤔😤🤨😳😢😎🥺🫠😌🤗😍👍👏🫶💔💗🌻'].map(e=>btn('insert',e,e,'',e)).join('')+'</div>':roster(active).map(id=>btn('target','只问'+person(id).name,avatar(id)+esc(person(id).name),'menu-item',id)).join('')
}
function hideNav(){$('#app').classList.remove('expanded')}
function closeModal(){if(sheetType.startsWith('cover-'))coverReset();if(dialog.open)dialog.close();currentModal='';sheetType=''}
function modal(name,heading,body){
 closePicker();currentModal=name
 dialog.innerHTML=`<div class="modal-head"><h2 id="d-title">${esc(heading)}</h2>${btn('close','关闭',icon('X'))}</div><div class="modal-body">${body}<p id="d-note" role="status" hidden></p></div>`
 if(!dialog.open)dialog.showModal()
 dialog.scrollTop=0
}
function showSheet(name,heading,body){sheetType=name;modal(name,heading,body)}
function toggleSet(action,labels,selected){
 return `<div class="tabs">${labels.map((label,i)=>btn(action,label,esc(label),i===selected?'on':'',i)).join('')}</div>`
}
function syncXsPerson(id){
 const p=P[id]
 people[id]={...p,opening:xsOpenings[p.tone],memories:p.memories.map(m=>[m.date,m.title,m.text,m.question])}
}
function xsRefreshMemory(managing=false){
 syncXsPerson(memoryId)
 nav()
 if(managing)xsManageMemories()
 else showMemory(memoryId)
}
function xsReturnTimeline(){showMemory(memoryId)}
function xsStartSolo(id){
 syncXsPerson(id)
 openRoom(id)
}
function item(action,ic,label,caption='',value='',cls=''){
 return btn(action,label,icon(ic,21)+`<span>${esc(label)}${caption?'<small>'+esc(caption)+'</small>':''}</span>`+icon('ChevronRight',16),'menu-item '+cls,value)
}
function profileCard(id){
 if(xsDeleted(id))return toast('这位分身已删除')
 const p=person(id), built=presetMembers.includes(id)||p.custom
 modal('person',p.name,`<div class="card-top">${avatar(id)}<b>${id==='partner'?'我的现任 · 模拟成员':id==='che'?acheRole:esc(p.rel)+' · AI 分身'}</b><p>${esc(built?p.memories[1]?.[2]||p.memories[0]?.[2]:id==='che'?acheOpening:'你在调解室的模拟伴侣。')}</p></div>
 ${id==='che'&&active!=='che'?item('ache-entry','MessageCircleHeart','和阿澈单聊'):''}
 ${built?item('room','MessageCircleHeart','单独聊聊','',id)+item('memory','BookHeart','回忆时间线','',id):''}
 ${p.custom?item('xs-learning','Sparkles','资料学习','',id):''}
 ${!isSolo(active)&&roster(active).includes(id)?item('target','AtSign','只问'+p.name,'',id):''}
 ${exes.includes(id)?btn('xs-delete-person','删除分身','删除分身','cover-action cover-danger',id):''}`)
}
function xsAfterPersonDeletion(id){
 syncXsPerson(id)
 const removed=members.includes(id)
 members=members.filter(v=>v!==id)
 if(pair[1]===id)pair[1]=exes[0]||''
 delete chats[id];delete drafts[id];delete pending[id];delete pages[id]
 for(const queue of Object.values(pending)){
  for(let i=queue.length-1;i>=0;i--)if(queue[i].by===id)queue.splice(i,1)
 }
 if(removed&&chats.group)chats.group.push({notice:true,text:P[id].name+' 已移出群聊',t:now()})
 const mention='@'+P[id].name+' '
 if(active==='group'&&input.value.startsWith(mention)){
  input.value=input.value.slice(mention.length);resetInput()
 }
 openRoom(active===id||(active==='duo'&&!pair[1])?'xiaoshi':active)
}
function showMembers(){
 if(isSolo(active))return profileCard(active)
 if(active==='group')return groupDetails()
 const duo=paired(active)
 modal('members',duo?'四人调解室':'前任团成员',`<p class="note">${duo?'你和小宇各带一位前任分身，一起说说这次的矛盾。小宇由本地剧情模拟。':'三位 AI 分身会轮流回答。用 @ 指定其中一位，也可以点头像单独聊。'}</p>${[...(duo?['me']:[]),...roster(active)].map(id=>{
 const p=person(id)
 const label=id==='me'?'我':id==='partner'?'现任 · 模拟成员':duo?(id===pair[1]?'我的前任 · AI':'小宇的前任 · AI'):p.rel
 const content=avatar(id)+'<span>'+esc(p.name)+'<small>'+esc(label)+'</small></span>'
 return id==='me'?'<div class="menu-item">'+content+'</div>':btn('person',p.name,content+icon('ChevronRight',16),'menu-item',id)
 }).join('')}`)
}
function groupMention(text){
 if(!text.startsWith('@'))return ''
 return exes.slice().sort((a,b)=>person(b).name.length-person(a).name.length)
  .find(id=>text.startsWith('@'+person(id).name))||''
}
function groupDetails(){
 const cards=members.map(id=>btn('person',person(id).name,avatar(id)+`<b>${esc(person(id).name)}</b><small>${esc(person(id).rel)}</small>`,'group-member-face',id)).join('')
 modal('group-members','前任团成员',`<div class="group-members">${cards}<div class="group-member-face">${avatar('me')}<b>${esc(person('me').name)}</b><small>我</small></div>
 ${btn('group-add','添加分身',`<span class="group-add-face">${icon('Plus',23)}</span><small>添加</small>`,'group-member-face')}</div>
 ${item('group-manage','UsersRound','管理成员')}`)
}
function groupPersonRow(id){
 const p=person(id)
 return avatar(id)+`<span><b>${esc(p.name)}</b><small>${esc(p.rel)}</small></span>`
}
function groupManage(){
 modal('group-manage','管理成员',`<p class="note">群里可以有 1 到 3 位分身。</p>${members.map(id=>`<div class="menu-item group-manage-row">${groupPersonRow(id)}
 ${members.length>1?btn('group-remove','移出'+person(id).name,'移出','group-remove',id):'<small>最后一位</small>'}</div>`).join('')}
 ${item('group-add','Plus','添加分身')}`)
}
function groupAdd(){
 if(members.length===3)return toast('前任团已满，先移出一位分身吧')
 groupCandidate=''
 const available=exes.filter(id=>!members.includes(id))
 modal('group-add','添加分身',available.length?`${available.map(id=>btn('group-select',person(id).name,groupPersonRow(id)+icon('Check',16),'menu-item group-choice',id)).join('')}
 ${btn('group-join','加入','加入','primary wide')}`:'<p class="note">已有分身都在群里了。</p>')
 const join=$('[data-act=group-join]')
 if(join)join.disabled=true
}
function groupRemove(id){
 if(!members.includes(id))return
 if(members.length===1)return toast('至少保留一位分身')
 modal('group-remove','移出'+person(id).name+'？',`<p class="note">之前的聊天消息会保留在群里。</p>
 ${btn('group-remove-confirm','确认移出','确认移出','primary wide',id)}
 ${btn('group-manage','返回成员管理','返回成员管理','sample')}`)
}
function changeGroup(id,joining){
 if(pending.group?.length)return toast('等这一轮回复结束后再调整成员')
 if(joining){
  if(!exes.includes(id)||members.includes(id))return
  if(members.length===3)return toast('前任团已满，先移出一位分身吧')
 }else{
  if(!members.includes(id))return
  if(members.length===1)return toast('至少保留一位分身')
 }
 const list=messages('group')
 members=joining?[...members,id]:members.filter(by=>by!==id)
 if(!joining&&groupMention(input.value)===id){
  input.value=input.value.slice(person(id).name.length+1).trimStart()
  resetInput()
 }
 list.push({notice:true,text:person(id).name+(joining?' 加入了群聊':' 已移出群聊'),t:now()})
 closeModal();head();draw()
}
function showHistory(){
 if(active==='che'&&acheConsent()!=='approved')return acheEntry()
 modal('history','聊天记录',`<label class="search">${icon('Search',18)}<input id="search" placeholder="搜索当前聊天" autocomplete="off" maxlength="80"></label><div id="records"></div>`)
 const list=messages()
 function filter(){
 const q=$('#search').value.trim().toLowerCase()
 $('#records').innerHTML=list.map(({by,text,t,notice},i)=>{
  const label=notice?'成员变动':person(by).name
  if(![label,text].join(' ').toLowerCase().includes(q))return ''
  return btn('locate','前往消息',(notice?icon('UsersRound',20):avatar(by))+`<span>${esc(label)}<small>${esc(text)}</small></span><time>${esc(t)}</time>`,'menu-item record',i)
 }).reverse().join('')||'<p class="note">没有找到相关消息</p>'
 }
 filter();$('#search').addEventListener('input',filter)
}
function showMemory(id){
 memoryId=id
 const p=P[id]
 const cards=p.memories.map((m,i)=>`<article class="moment">${btn('cover-view','查看'+m.title,desktopCover(id,m),'desktop-cover-open',i)}<small>${esc(m.date||'时间待补')}</small><b>${esc(m.title)}</b><p>${esc(m.text)}</p>
 <div class="row">${p.memoryOnly?'':btn('revisit','聊聊'+m.title,'聊聊这一刻','link',id+'-'+i)}${btn('xs-edit','编辑'+m.title,'编辑','link',i)}</div></article>`).join('')
 modal('memory','和'+p.name+'的回忆',`<div class="xs-timeline-tools">${btn('xs-memories','全部回忆',icon('ArrowLeft',17)+'全部回忆','link')}
 ${btn('xs-manage','管理回忆','管理回忆','xs-prompt')}
 ${p.memoryOnly&&cards?btn('xs-upgrade','创建分身',icon('Sparkles',17)+'创建分身','xs-prompt',id):''}</div>
 ${cards?`<div class="moments">${cards}</div>`:'<p class="note">这里还没有回忆。可以回到首页和小拾聊聊。</p>'}`)
}
function desktopCover(id,m){return coverPicture(id,m,'desktop-cover',icon('BookHeart',25))}
function coverShowMemory(id,i){
 memoryId=id
 const p=P[id], m=p.memories[i]
 modal('cover-memory',m.title,`${desktopCover(id,m)}${coverControls(id,i)}
 <p class="note">${esc(m.date||'时间待补')} · 我和${esc(p.name)}</p>
 <p class="cover-memory-text">${esc(m.text)}</p>
 <div class="row">${p.memoryOnly?'':btn('revisit','聊聊这一刻','聊聊这一刻','cover-action',id+'-'+i)}
 ${btn('xs-edit','编辑回忆','编辑回忆','cover-action',i)}
 ${btn('memory','返回回忆时间线','返回回忆时间线','cover-action',id)}</div>`)
 sheetType=''
}
function xsMemoryIndex(){
 modal('xs-memories','回忆时间线',xsMemoryPeople().map(id=>item('memory','BookHeart',P[id].name,P[id].memories.length+' 段回忆',id)).join(''))
}
function showStage(){
 modal('stage','你现在处于哪个阶段？',`<p class="note">选一个适合此刻的聊天起点，之后可以随时换。</p>${[['刚分手','找一位分身，回到一段回忆','HeartCrack'],['单身中','问问前任团，梳理相处习惯','MessageCircleHeart'],['恋爱中','和伴侣一起进入四人调解室','HeartHandshake']].map(([label,desc,ic])=>item('select-stage',ic,label,desc,label,stage===label?'chosen':'')).join('')}<label class="switch">陪我慢慢走出来<input type="checkbox" id="guide" ${guide?'checked':''}></label><p class="minor">开启后，单聊会优先推荐放下与告别的话题。</p>`)
}
function more(){
 modal('more',title(active),item('members','UsersRound',isSolo(active)?'分身资料':'聊天成员')+
  (isSolo(active)&&active!=='che'?item('memory','BookHeart','回忆时间线','',active):'')+
  (xsWalletConnected?item('xs-models','Sparkles','选择回复模型',xsModelLabel()):item('xs-wallet-connect','Sparkles','连接 TokenPay 钱包'))+
  item('history','History','聊天记录')+item('restart','RotateCcw','重置这段对话'))
}
function settings(){
 modal('settings','设置',item('stage','Heart',stage,'更改情感阶段和引导偏好')+item('xs-wallet','Sparkles','TokenPay 钱包',xsWalletConnected?'已连接':'未连接')+item('create','UserRoundPlus','创建前任分身','从聊天记录或回忆开始')+item('restart','RotateCcw','重置当前对话','恢复开场消息')+'<p class="note inset">确认保存的回忆、分身和阿澈的单聊会留在此浏览器。其他聊天内容在刷新后清空。</p>')
}
function route(action,value,el){
 if(action==='close'&&sheetType.startsWith('avatar-'))return avatarExit()
 if(action==='avatar-manual')return avatarStart(creation.art-3,creation.avatarPhoto,(look,photo)=>Object.assign(creation,{art:look+3,avatarPhoto:photo}),creationPreview)
 if(action.startsWith('avatar-'))return avatarHandle(action,value)
 if(action==='cover-view')return coverShowMemory(memoryId,+value)
 if(action.startsWith('cover-'))return coverHandle(action,value)
 if(action==='xs-memories')return xsMemoryIndex()
 if(action.startsWith('xs-'))return xsHandle(action,value)
 const actions={
 'ache-entry':acheEntry,'ache-open':()=>openAche(value),
 'ache-back':()=>openRoom(acheReturnRoom),
 'ache-request':()=>{
  if(active!=='ache'||!['new','declined'].includes(acheConsent()))return
  setAcheConsent('pending');drawAchePage()
 },
 'ache-approve':()=>{
  if(active!=='ache'||acheConsent()!=='pending')return
  setAcheConsent('approved');drawAchePage()
 },
 'ache-decline':()=>{
  if(active!=='ache'||acheConsent()!=='pending')return
  setAcheConsent('declined');openRoom('duo');toast('模拟结果：小宇暂时不同意')
 },
 'ache-continue':acheContinue,
 'ache-history':()=>{
  if(acheConsent()!=='approved')return toast('先征得小宇同意后，再查看阿澈的聊天记录。')
  openAche();showHistory()
 },
 nav:()=>$('#app').classList.add('expanded'),'hide-nav':hideNav,room:()=>openRoom(value),close:closeModal,members:showMembers,person:()=>profileCard(value),settings,more,history:showHistory,memory:()=>showMemory(value),stage:showStage,
 latest:bottom,shuffle:()=>{pages[active]=(pages[active]||0)+1;suggestions();$('#suggest').scrollLeft=0},
 ask:()=>ask(value),send:()=>ask(input.value,true),emoji:()=>togglePicker('emoji'),mention:()=>togglePicker('mention'),
 insert:()=>{input.setRangeText(value,input.selectionStart,input.selectionEnd,'end');input.focus();resetInput()},
 target:()=>{closeModal();closePicker();input.value='@'+person(value).name+' '+input.value.replace(/^@\S+\s+/,'');input.focus();resetInput()},
 locate:()=>{if(active==='che'&&acheConsent()!=='approved')return acheEntry();closeModal();const msg=$('[data-index="'+value+'"]');msg.scrollIntoView({block:'center'});(msg.querySelector('.bubble')||msg).animate([{outline:'3px solid #ff9eb9'},{outline:'3px solid transparent'}],1300)},
 'group-manage':groupManage,'group-add':groupAdd,'group-remove':()=>groupRemove(value),
 'group-select':()=>{groupCandidate=value;dialog.querySelectorAll('.group-choice').forEach(b=>b.classList.toggle('chosen',b===el));$('[data-act=group-join]').disabled=false},
 'group-join':()=>changeGroup(groupCandidate,true),'group-remove-confirm':()=>changeGroup(value,false),
 revisit:()=>{
 const divider=value.lastIndexOf('-'),id=value.slice(0,divider),i=Number(value.slice(divider+1))
 if(pending[id]?.length)return toast('等这句话说完再回去吧')
 openRoom(id)
 const moment=P[id].memories[i]
 messages().push({by:id,text:(moment.date||'时间待补')+' · '+moment.title+'\n'+moment.text,t:now(),divide:true})
 ask(moment.question,false,moment)
 },
 'select-stage':()=>{
 stage=value;guide=$('#guide').checked;hideNav()
 if(stage==='刚分手'){
 nav();suggestions()
 modal('choose','想和谁聊一聊？',xsMemoryPeople().map(id=>item('memory','BookHeart',P[id].name,P[id].rel,id)).join('')+item('create','Plus','创建前任分身'))
 }else openRoom(stage==='恋爱中'?'duo':'group')
 },
 restart:()=>modal('reset','重置这段对话？','<p class="note">将清空本次新增的消息，恢复「'+esc(title(active))+'」的开场内容。其他聊天会保留。</p>'+btn('reset','确认重置','确认重置','primary wide')),
 reset:()=>{if(active==='che')acheSaveChat('desktop',[]);delete chats[active];delete pending[active];pages[active]=0;input.value='';openRoom(active);toast('已恢复开场对话')},
 create:()=>startCreation()
 }
 if(actions[action])actions[action]()
 else creationAction(action,value,el)
}
document.addEventListener('click',e=>{
 const button=e.target.closest('[data-act]')
 if(!e.target.closest('.picker,.tools'))closePicker()
 if(button)route(button.dataset.act,button.dataset.id,button)
})
xsDesktop.addEventListener('submit',e=>{
 if(e.target.id!=='xs-form')return
 e.preventDefault()
 const field=$('#xs-input')
 if(!xsRequireWallet('xs-wallet-hint',field))return
 xsSend(field.value)
 resizeXsInput()
})
xsDesktop.addEventListener('input',e=>{
 if(e.target.id==='xs-input')resizeXsInput()
})
xsDesktop.addEventListener('keydown',e=>{
 if(e.target.id==='xs-input'&&e.key==='Enter'&&!e.shiftKey&&!e.isComposing&&e.keyCode!==229){
  e.preventDefault()
  e.target.form.requestSubmit()
 }
})
dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom){if(sheetType.startsWith('avatar-'))avatarExit();else closeModal()}}})
dialog.addEventListener('cancel',e=>{if(sheetType.startsWith('avatar-')){e.preventDefault();avatarExit()}})
dialog.addEventListener('close',()=>{if(!dialog.open&&sheetType.startsWith('cover-')){coverReset();sheetType=''}})
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!dialog.open){hideNav();closePicker()}})
input.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing&&e.keyCode!==229){e.preventDefault();ask(input.value,true)}})
input.addEventListener('input',()=>{resetInput();if(input.value==='@'&&!isSolo(active)&&picker.hidden)togglePicker('mention');if(!input.value)closePicker()})
document.addEventListener('change',e=>{if(e.target.id==='guide'){guide=e.target.checked;suggestions()}})
stream.addEventListener('scroll',updateLatest)
window.addEventListener('resize',updateLatest)
$('.latest').innerHTML=icon('ArrowDown',18)
$('[data-act=emoji]').innerHTML=icon('Smile',23)
$('[data-act=mention]').innerHTML=icon('AtSign',22)
xsLoad()
members=members.filter(id=>!xsDeleted(id))
if(xsDeleted(pair[1]))pair[1]=exes[0]||''
coverLoad()
for(const id of xsMemoryPeople())syncXsPerson(id)
openRoom('xiaoshi')
// Local, in-memory character setup. Only a few short excerpts are retained.
const sample=`2024-05-11 19:20 我：楼下的唱片店还开着吗？
2024-05-11 19:21 南风：开着。我买了你说的那张蓝色封面的唱片。
2024-08-28 22:16 我：你今天怎么这么晚才到家？
2024-08-28 22:19 南风：末班车上睡过站了。醒来第一件事就是想给你打电话。
2025-02-02 17:41 我：搬家翻到了那张唱片。
2025-02-02 17:48 南风：留着吧。那段日子很开心，真的。`
let creation
function startCreation(){
 creation={kind:'file',name:'',art:3,story:'',source:'',lines:[],platform:'微信'}
 creationForm()
}
function parseLog(raw){
 const rows=raw.split(/\r?\n/).map(x=>x.trim()).filter(Boolean)
 const records=[]
 let date='',speaker=''
 for(const row of rows){
 const prefix=row.match(/^\[?(\d{4}[-/.]\d{1,2}[-/.]\d{1,2})?\s*(?:\d{1,2}:\d{2}(?::\d{2})?)?\]?\s*/)
 let line=row.slice(prefix[0].length)
 if(prefix[1])date=prefix[1]
 const split=line.match(/^([^:：]{1,18})[:：]\s*(.+)$/)
 if(split) {speaker=split[1].trim();line=split[2]}
 else if(prefix[0]&&line&&line.length<=12){speaker=line;continue}
 if(!line||/^(我|小鱼|本人|me|自己)$/i.test(speaker))continue
 records.push({date,speaker,text:line.slice(0,124)})
 }
 return records
}
function loadRecords(raw,file){
 const f=creation, all=parseLog(raw)
 if(!all.length||raw.includes('\0')||raw.includes('�')){toast('请使用 UTF-8 文本，至少包含一条对方发来的消息');return}
 f.source=file;f.lines=all
 const speaker=all.find(v=>v.speaker)?.speaker||''
 if(!f.name||f.auto===f.name){f.name=speaker.slice(0,8);f.auto=f.name}
 creationForm()
}
function creationForm(){
 const f=creation,using=f.kind==='file'
 const upload=`<label class="field">聊天来源<select id="source">${['微信','QQ','短信'].map(v=>`<option ${v===f.platform?'selected':''}>${v}</option>`).join('')}</select></label>
 <input hidden type="file" id="upload" accept=".txt,text/plain">
 ${btn('pick','选择聊天记录文件',icon(f.source?'FileText':'Upload',26)+`<b>${esc(f.source)||'点击选择或拖入聊天记录'}</b><small>${f.source?'已读到 '+f.lines.length+' 条对方消息 · 点击更换':'UTF-8 编码的 TXT 文本，最大 5 MB'}</small>`,'drop')}
 ${btn('sample','用示例聊天记录体验',icon('Sparkles',15)+'用示例聊天记录体验','sample')}`
 const manual=`<label class="field">你们是怎么认识的？<input id="meet" value="${esc(f.meet)}" maxlength="48" placeholder="比如，在唱片店挑中了同一张专辑"></label>
 <label class="field">哪件事让你一直记得？<textarea id="story" maxlength="240" placeholder="写下那个场景，或对方说过的一句话…">${esc(f.story)}</textarea></label>`
 modal('creation','创建前任分身',`<p class="note">原文件只在本页读取。创建分身时，选取的回忆片段会留在当前浏览器。</p>
 <div class="tabs">${btn('method','导入聊天记录','导入聊天记录',using?'on':'','file')+btn('method','手动填写','手动填写',using?'':'on','manual')}</div>
 ${using?upload:manual}
 <label class="field">怎么称呼对方？<input id="nick" placeholder="昵称，最多 8 个字" value="${esc(f.name)}" maxlength="8"></label>
 ${using?'<p class="minor">每行一条，如「南风：到家跟我说一声」。仅支持已导出的文字，不会连接社交账号。</p>':''}
 ${btn('next','下一步','下一步'+icon('ArrowRight',18),'primary wide')}`)
 for(const [id,key] of [['nick','name'],['story','story'],['meet','meet'],['source','platform']]){
 const field=$('#'+id);if(field)field.oninput=()=>f[key]=field.value
 }
 if(!using)return
 async function readFile(file){
 if(!file)return
 if(file.size>5*1024*1024||!file.name.toLowerCase().endsWith('.txt'))return toast('请选择 5 MB 以内的 TXT 文件')
 try{
 const raw=await file.text()
 if(creation===f&&currentModal==='creation'&&dialog.open&&f.kind==='file')loadRecords(raw,file.name)
 }catch{toast('没有读到文件，可以换一个文本或用示例体验')}
 }
 $('#upload').onchange=e=>readFile(e.target.files[0])
 const drop=$('.drop')
 drop.ondragover=e=>{e.preventDefault();drop.classList.add('drag')}
 drop.ondragleave=()=>drop.classList.remove('drag')
 drop.ondrop=e=>{e.preventDefault();drop.classList.remove('drag');readFile(e.dataTransfer.files[0])}
}
function creationPreview(){
 const f=creation, n=f.lines.length
 f.name=f.name.trim()
 if(f.kind==='file'&&!n)return toast('先选择文本文件，或用示例聊天记录体验')
 if(f.kind==='manual'&&!f.story.trim())return toast('写下一件你们之间的事吧')
 if(!f.name)return toast('填一个昵称吧')
 if(Object.entries(people).some(([id,p])=>!xsDeleted(id)&&p.name===f.name))return toast('这个昵称已在使用，换个称呼更容易分辨')
 const indexes=[...new Set([0,Math.floor(n/2),n-1])]
 f.memories=f.kind==='file'?indexes.map((j,i)=>{
 const line=f.lines[j]
 return [line.date||f.platform+'片段 '+(i+1),['最早的消息','记忆片段','最后的消息'][i],line.text,'你还记得这句话吗？']
 }):[...(f.meet?.trim()?[['相识','初遇',f.meet.trim(),'还记得我们第一次见面吗？']]:[]),['回忆','一直记得的事',f.story.trim(),'你还记得那天吗？']]
 modal('preview','确认创建分身',`<p class="note">为 ${esc(f.name)} 选择分身形象。创建后，会开启一段模拟单聊。</p>
 <b>分身形象</b>${avatarChoices(f.art-3,f.avatarPhoto,'art','avatar-manual')}
 <b>回忆预览</b><p class="note inset">${esc(f.memories.map(m=>m[2]).join(' · ').slice(0,130))}</p>
 ${xsLearningStatus()}
 <div class="row">${btn('back','上一步',icon('ArrowLeft',17)+'上一步','sample')+btn('finish','生成分身','生成分身'+icon('Sparkles',17),'primary wide stretch')}</div>`)
}
function creationAction(action,value){
 const f=creation
 switch(action){
 case 'method':f.kind=value;creationForm();break
 case 'pick':$('#upload').click();break
 case 'sample':loadRecords(sample,'南风的聊天记录.txt');break
 case 'next':creationPreview();break
 case 'art':f.art=Number(value)+3;f.avatarPhoto='';creationPreview();break
 case 'back':creationForm();break
 case 'finish':{
 const id='local-'+Date.now().toString(36)
 P[id]={...xsLocalAvatar,name:f.name,art:f.art,avatarPhoto:f.avatarPhoto||'',rel:f.kind==='file'?f.platform+'记录':'手写回忆',custom:true,memories:f.memories.map(fromDesktopMemory)}
 const saved=xsWrite(id,false,P[id].memories,true)
 exes.push(id)
 creation=null;xsStartSolo(id);$('.nav-inner').scrollTop=$('.nav-inner').scrollHeight;toast(saved?'分身已生成，可以开始聊了':'当前浏览器无法在刷新后保留这个分身');break
 }
 }
}
function customReply(p,text,turn,seen,prev){
 const m=p.memories.find(m=>prev.includes(m[1]))||p.memories[turn%p.memories.length]
 return Scripted.custom(p.tone,text,turn,m?.[2],seen)
}
const memoryLines=Scripted.memories
