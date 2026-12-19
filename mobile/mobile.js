'use strict';
const $ = s => document.querySelector(s)
const {people:P,questions:Q}=Story
const page=$('#page'), tabs=$('#tabs'), app=$('#app'), overlay=$('#overlay'), sheet=$('#sheet')
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const I=(name,size=21)=>`<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]}</svg>`
const B=(a,label,html,cls='',v='')=>`<button type="button" aria-label="${esc(label)}" data-act="${a}" data-v="${esc(v)}" class="${cls}">${html}</button>`
const A=id=>avatarFace('a'+P[id].art,P[id].avatarPhoto)
const nameOf=id=>esc(P[id].name)
const arrows=(a,label,v,cls='link')=>B(a,label,esc(label)+I('ChevronRight',15),cls,v)
function image(m,id){
 const empty=m.xiaoshi||!Number.isFinite(m.photo)
 const frame=empty?'scene xs-scene':'scene'
 const placeholder=empty?I('BookHeart',25):''
 const style=empty?'':`--x:${m.photo%3*50}%;--y:${Math.floor(m.photo/3)*50}%`
 if(id!==undefined)return coverPicture(id,m,frame,placeholder,style)
 return `<span class="${frame}"${style?' style="'+style+'"':''}>${placeholder}</span>`
}
const time=()=>new Date().toTimeString().slice(0,5)
const exes=['0','1','2'], stages=['刚分手','单身中','恋爱中']
let scene='home', stage=1, guide=false, group=['0','1','2'], memoryId='0', mediator='0', conflict=0, extra='', sheetType='', toastId, editor
let current=null,lastDuo=null
let xsWidth=0,xsFullHeight=0
const chats = new Map()
const zero=()=>({page:'home'})
function fit(){
 const desk=matchMedia('(min-width:650px) and (min-height:500px)').matches
 const v=window.visualViewport
 const s=document.documentElement.style
 const visibleHeight=v?.height??innerHeight
 if(xsWidth!==innerWidth){xsWidth=innerWidth;xsFullHeight=innerHeight}
 const typing=scene==='home'&&document.activeElement?.id==='xs-input'
 if(!typing)xsFullHeight=Math.max(xsFullHeight,visibleHeight)
 const keyboard=typing&&xsFullHeight-visibleHeight>100
 $('#device').toggleAttribute('data-xs-keyboard',keyboard)
 s.setProperty('--scale',Math.min((innerWidth-32)/420,(innerHeight-34)/876,1.19))
 if((v&&!desk)||keyboard){s.setProperty('--view',visibleHeight+'px');s.setProperty('--offset',(v?.offsetTop??0)+'px')}
 else{s.removeProperty('--view');s.removeProperty('--offset')}
 const log=scene==='home'&&$('#xs-log')
 if(typing&&log)log.scrollTop=log.scrollHeight
 if(scene==='chat'&&$('#log'))$('#log').scrollTop=$('#log').scrollHeight
}
fit()
$('#clock').textContent=time()
setInterval(()=>$('#clock').textContent=time(),15000)
addEventListener('resize',fit)
window.visualViewport?.addEventListener('resize',fit)
window.visualViewport?.addEventListener('scroll',fit)
function toast(text){
 clearTimeout(toastId)
 $('#toast').textContent=text;$('#toast').hidden=false
 toastId=setTimeout(()=>$('#toast').hidden=true,2100)
}
const closeBtn=()=>B('close','关闭',I('X',19),'round')
function showSheet(type,title,body){
 sheetType=type
 app.inert=true
 overlay.hidden=false
 sheet.innerHTML=`<div class="grab"></div><div class="between sheet-top"><h2 id="sheet-title">${esc(title)}</h2>${closeBtn()}</div><div class="sheet-body">${body}</div>`
 sheet.scrollTop=0
}
function closeSheet(){
 const refreshCard=sheetType==='xs-draft'&&xsAvatarCard
 if(sheetType.startsWith('cover-'))coverReset()
 overlay.hidden=true;app.inert=false;sheetType='';sheet.replaceChildren()
 if(refreshCard)xsRefresh()
}
const navItems=[['home','问前任','MessageCircleHeart'],['memory','回忆','BookHeart'],['duo','调解室','HeartHandshake'],['mine','我的','UserRound']]
function paint(route){
 if(route.page==='chat'&&route.key==='solo-che'&&acheConsent()!=='approved'){
  route={page:'ache'}
  history.replaceState(route,'')
 }
 if(route.page==='chat'&&!chats.has(route.key))route=zero()
 xsVoiceLeave()
 closeSheet()
 scene=route.page
 $('.panel').dataset.page=scene
 $('#device').removeAttribute('data-xs-keyboard')
 tabs.hidden=scene==='chat'||scene==='ache'
 if(!tabs.hidden)tabs.innerHTML=navItems.map(([id,n,ic])=>B('tab',n,I(ic,24)+n,'tab '+(scene===id?'on':''),id)).join('')
 page.innerHTML=''
 if(scene==='chat'){current=chats.get(route.key);drawChat();return}
 const view={home:homePage,memory:memoryPage,duo:duoPage,mine:minePage,ache:achePage}[scene]
 page.innerHTML=`<div class="scroller active-page ${scene}">${view()}</div>`
 if(scene==='home')resizeXsMobileInput()
 if(scene==='memory')$('.pick.on')?.scrollIntoView({inline:'center',block:'nearest'})
}
function tab(id){
 const route={page:id}
 history.replaceState(route,'')
 paint(route)
}
function back(){
 if(sheetType.startsWith('avatar-'))return avatarExit()
 if(!overlay.hidden)return closeSheet()
 if(scene==='chat'||scene==='ache')history.back()
}
history.replaceState(zero(),'')
addEventListener('popstate',event=>paint(event.state||zero()))
addEventListener('keydown',e=>{if(e.key==='Escape')back()})
function homePage(){
 return `<div class="between xs-home-header"><div class="brand row"><img src="${$('link[rel=icon]').href}" alt="">问前任</div>
 <div class="row">${B('history','对话记录',I('History',22),'history-btn')+B('stage','情感阶段',A('me')+stages[stage]+I('ChevronDown',14),'stage')}</div></div>
 ${xsHome()}
 <section class="xs-group" aria-labelledby="xs-group-title">
 <div class="xs-group-heading"><span class="xs-group-avatars" aria-hidden="true">${group.map(A).join('')}</span><h2 id="xs-group-title">问一问前任团</h2></div>
 ${B('members','选择前任团成员',group.length+' 位成员'+I('ChevronDown',15),'link xs-group-members')}
 ${B('resume-group','进入群聊',`<span>今天想问前任们什么？</span><strong>进入群聊${I('ChevronRight',13)}</strong>`,'xs-group-open')}
 </section>
 <section class="home-block"><div class="between section-head"><h2>单独聊聊</h2>${arrows('tab','全部分身','mine')}</div>
 <div class="avatars">${exes.slice(0,3).map(id=>B('solo','和'+P[id].name+'单聊',A(id)+`<span class="one">${nameOf(id)}</span>`,'',id)).join('')}
 ${B('create','创建分身',`<span class="dashed">${I('Plus',26)}</span>创建分身`)}</div></section>`
}
function resizeXsMobileInput(){
 const field=$('#xs-input')
 field.style.height=''
 if(field.scrollHeight>field.clientHeight)field.style.height=field.scrollHeight+'px'
}
function xsMobileChat(){
 $('.home').setAttribute('data-xs-chat','')
 const log=$('#xs-log')
 requestAnimationFrame(()=>{log.scrollTop=log.scrollHeight})
}
function heading(title,control=''){return `<div class="between heading"><h1>${title}</h1>${control}</div>`}
function memoryPage(){
 const people=xsMemoryPeople()
 if(!people.includes(memoryId))memoryId=people[0]||''
 if(!memoryId)return heading('回忆时间线')+'<p class="intro">这里还没有回忆。可以回到首页和小拾聊聊。</p>'
 const id=memoryId, person=P[id]
 const options=people.map(v=>B('pick',P[v].name,A(v)+nameOf(v),'pick '+(v===id?'on':''),v)).join('')
 const upgrade=B('xs-upgrade','创建分身',I('Sparkles',17)+'创建分身','pill',id)
 const solo=B('solo','和'+person.name+'单聊',I('MessageCircleHeart',17)+'单聊','pill',id)
 const action=person.memoryOnly?(person.memories.length?upgrade:''):solo
 const cards=person.memories.map((m,i)=>B('moment','查看'+m.title,`<span class="date">${esc(m.date||'时间待补')}</span><span class="moment-card">${image(m,id)}<span class="moment-copy"><b class="between">${esc(m.title)}${I('ChevronRight',17)}</b><span>${esc(m.text)}</span></span></span>`,'moment',i)).join('')
 return `${heading('回忆时间线',action)}
 <div class="people-row">${options}</div>
 <div class="memory-tools">${B('xs-manage','管理回忆','管理回忆','pill')}</div>
 ${cards?`<div class="timeline">${cards}</div>`:'<p class="intro">这里还没有回忆。可以回到首页和小拾聊聊。</p>'}`
}
function momentSheet(i){
 const m=P[memoryId].memories[i]
 showSheet('moment',m.title,`<div class="snapshot">${image(m,memoryId)}</div>${coverControls(memoryId,i)}<div class="dim">${esc(m.date||'时间待补')} · 我和${nameOf(memoryId)}</div><p class="excerpt">${esc(m.text)}</p>
 ${P[memoryId].memoryOnly?'':`<p class="quote">“${esc(m.question)}”</p>${B('relive','回到这一刻',I('History',19)+'回到这一刻','primary',i)}`}
 ${B('xs-edit','编辑回忆','编辑回忆','link xs-continue',i)}`)
}
function coverShowMemory(id,i){memoryId=id;momentSheet(i)}
function duoPage(){
 const acheLink=B('ache-entry','现任的前任 · 阿澈',I('MessageCircleHeart',17)+'现任的前任 · 阿澈'+I('ChevronRight',15),'link ache-duo-link')
 if(!mediator)return heading('情侣调解室')+acheLink+'<p class="intro">先创建一位前任分身，再开始调解。</p>'
 const items=[['MessageCircleMore','消息总是隔很久才回'],['Clock3','约会又迟到了'],['CalendarDays','忘记了纪念日']]
 const item=(id,rel,change=false)=>`<div class="seat">${change?B('mediator','选择我的前任',A(id)+`<span>${I('RefreshCw',13)}</span>`,'switch-face'):
  id==='che'?B('ache-entry','阿澈，打开单聊',A(id)):A(id)}<b class="one">${nameOf(id)}</b><small>${rel}</small></div>`
 return `${heading('情侣调解室',lastDuo?arrows('resume','继续上次',lastDuo.key):'')}
 <div class="intro">两个人没说清的话，让彼此的前任分身帮忙翻译。</div>
 <div class="four">${item(mediator,'我的前任',true)+item('me','我')+item('partner','现任 · 模拟')+item('che','小宇的前任')}<span class="heart">${I('Heart',18)}</span></div>
 ${acheLink}
 <h2>这次想聊什么？</h2>
 <div class="choices">${items.map(([ic,n],i)=>B('conflict',n,`<span class="badge k${i}">${I(ic,18)}</span><span class="grow">${n}</span><span class="radio">${I('Check',14)}</span>`,`choice ${i===conflict?'on':''}`,i)).join('')}</div>
 <textarea class="free-text" id="extra" placeholder="也可以自己说说发生了什么…" aria-label="自定义矛盾" maxlength="350">${esc(extra)}</textarea>
 ${B('begin','开始四人调解',I('HeartHandshake',21)+'开始四人调解','primary')}<p class="fine">仅在本机模拟四人对话，不会联系任何人</p>`
}
const personSummary=id=>A(id)+`<span class="grow"><b class="one">${nameOf(id)}</b><small>${esc(P[id].rel)}</small></span>`
const listPerson=(id,act='solo',end=I('ChevronRight',17),cls='')=>B(act,act==='solo'?'和'+P[id].name+'单聊':P[id].name,personSummary(id)+end,'list-item '+cls,id)
function minePage(){
 return `${heading('我的',B('history','对话记录',I('History',17)+'对话记录','pill'))}
 <div class="me row">${A('me')}<div><h2>小鱼</h2>${B('stage','情感阶段',stages[stage]+I('ChevronDown',15),'link')}</div></div>
 <div class="card"><div class="list-item">${I('HandHeart',22)}<div class="grow"><b>陪我走出分手</b><small>单聊优先推荐放下与告别的话题</small></div>${switcher()}</div>
 ${B('xs-wallet','TokenPay 钱包',I('Sparkles',20)+'<span class="grow">TokenPay 钱包</span>'+I('ChevronRight',18),'list-item')}</div>
 <div class="section-head between"><h2>我的前任分身</h2>${B('create','创建分身',I('Plus',16)+'创建分身','link pink')}</div>
 <div class="card">${exes.map(id=>listPerson(id)).join('')}</div>
 <p class="fine">确认保存的回忆和分身会留在此浏览器。<br>原始导入文件只在本页读取。</p>`
}
function switcher(){return `<button type="button" role="switch" aria-label="陪我走出分手" aria-checked="${guide}" class="switch" data-act="guide"><span></span></button>`}
let proposed=1, selected=[], groupCandidate=''
function stageSheet(){
 proposed=stage
 showSheet('stage','你现在处于哪个阶段？',`<p class="intro">选好后，我们会带你到对应的页面。</p><div class="choices">${stages.map((s,i)=>B('select-stage',s,I(['HeartCrack','MessageCircleHeart','HeartHandshake'][i])+`<span class="grow">${s}<small>${['回到一段回忆，好好说再见','问问前任团，聊聊过去的自己','进入四人调解室'][i]}</small></span><span class="radio">${I('Check',14)}</span>`,'choice '+(stage===i?'on':''),i)).join('')}</div>
 <div class="list-item"><span class="grow">陪我走出分手<small>单聊优先推荐放下与告别的话题</small></span>${switcher()}</div>${B('save-stage','确定','确定','primary')}`)
}
function memberSheet(single=false){
 selected=single?[mediator]:[...group]
 showSheet(single?'mediator':'members',single?'选择我的前任':'前任团成员',`<p class="intro">${single?'这位分身会和你一起加入四人调解。':'选择 1 到 3 位分身，依次回答你的问题。'}</p>
 ${exes.map(id=>listPerson(id,'select-member',`<span class="radio">${I('Check',14)}</span>`,selected.includes(id)?'on':'')).join('')}
 ${B('save-members','确定','确定','primary')}`)
}
function groupStatus(cast){return cast.length+' 位 AI 前任在线'}
function changeGroup(next){
 const c=chats.get('group')
 if(c?.queue.length){toast('等这一轮回复结束后再调整成员');return false}
 if(!next.length){toast('至少保留一位分身');return false}
 if(next.length>3){toast('最多 3 位分身，先移出一位吧');return false}
 const left=group.filter(id=>!next.includes(id))
 const joined=next.filter(id=>!group.includes(id))
 group=next.slice()
 if(c){
  c.cast=group.slice()
  if(!group.includes(c.target))c.target=''
  for(const id of left)c.messages.push({notice:P[id].name+' 已移出群聊'})
  for(const id of joined)c.messages.push({notice:P[id].name+' 加入了群聊'})
  if(left.length||joined.length)c.updated=Date.now()
  if(scene==='chat'&&current===c){
   $('#chat-sub').textContent=groupStatus(c.cast)
   renderLog()
  }
 }
 return true
}
function groupMembers(){
 const rows=current.cast.map(id=>`<div class="list-item group-member-row">${personSummary(id)}
 ${current.cast.length===1?'<small class="group-member-min">最后一位</small>':B('group-remove','移出'+P[id].name,'移出','pill group-remove',id)}</div>`).join('')
 showSheet('group-members','管理成员',`<p class="intro">群里可以有 1 到 3 位分身。</p>${rows}
 ${B('group-add','添加分身',I('Plus',18)+'添加分身','soft')}`)
}
function groupAdd(){
 if(current.cast.length===3)return toast('前任团已满，先移出一位分身吧')
 groupCandidate=''
 const available=exes.filter(id=>!current.cast.includes(id))
 showSheet('group-add','添加分身',available.length?`${available.map(id=>listPerson(id,'group-add-option',`<span class="radio">${I('Check',14)}</span>`)).join('')}
 ${B('group-join','加入','加入','primary')}`:'<p class="intro">已有分身都在群里了。</p>')
 const join=$('[data-act=group-join]')
 if(join)join.disabled=true
}
function groupRemove(id){
 if(!current.cast.includes(id))return
 if(current.cast.length===1)return toast('至少保留一位分身')
 showSheet('group-remove','移出'+P[id].name+'？',`<p class="intro">之前的聊天消息会保留在群里。</p>
 ${B('group-remove-confirm','确认移出','确认移出','primary',id)}
 ${B('group-manage','返回成员管理','返回成员管理','link xs-continue')}`)
}
const linXiaOpening=[
 {by:'me',text:'分开第三天了。我写了条消息，删了三次，还是想发给你。'},
 {by:'0',text:'你先说，我听着。那条消息如果只能留一句，你最想写哪句？'},
 {by:'me',text:'我想问，图书馆下雨那天，你为什么绕那么远来接我？'},
 {by:'0',text:'那天我嘴上说顺路，手里倒是实打实拿了两把伞。你今天怎么突然想起这个？'},
 {by:'me',text:'我怕以后再也等不到你回消息了。我其实就想听你把话说清楚。'},
 {by:'0',text:'嗯，你想要的是一句明白话。光盯着消息有没有回，等久了确实难受。'},
 {by:'me',text:'我先把消息留在草稿里，出去走十分钟。'},
 {by:'0',text:'好。等你走回来，再决定要不要发。'}
]
function acheMobileConversation(messages=[{by:'che',text:acheOpening}]){
 const sent=messages.filter(message=>message.by==='me')
 return {room:'solo',key:'solo-che',title:P.che.name,cast:['che'],topic:'',messages,queue:[],
  turn:sent.length,prev:sent.at(-1)?.text||'',draft:'',target:'',time:time(),updated:Date.now()}
}
const savedAcheMobile=acheReadChat('mobile')
if(savedAcheMobile.length)chats.set('solo-che',acheMobileConversation(savedAcheMobile))

const acheConsentKey='wenqianren.ache.mobile.consent'
let acheConsentInMemory='new', achePendingTopic=''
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
function achePage(){
 const consent=acheConsent()
 const status={
  new:'和阿澈单聊前，需要先征得小宇同意。',
  pending:'等待小宇同意 · 模拟',
  approved:'小宇已同意 · 模拟',
  declined:'小宇暂时不同意 · 模拟'
 }[consent]
 const actions={
  new:B('ache-request','发送模拟请求',I('MessageCircleHeart',18)+'发送模拟请求','primary'),
  pending:B('ache-approve','模拟小宇同意','模拟小宇同意','primary')+
   B('ache-decline','模拟小宇暂不同意','模拟小宇暂不同意','soft'),
  approved:B('ache-continue','和阿澈聊聊',I('MessageCircleHeart',18)+'和阿澈聊聊','primary'),
  declined:B('ache-request','重新发送模拟请求','重新发送模拟请求','soft')+
   B('ache-return','返回调解室','返回调解室','soft')
 }[consent]
 return heading('现任的前任',B('back','返回',I('ArrowLeft',22),'round'))+
  `<section class="card ache-consent-card">
  <div class="row">${A('che')}<div><h2>阿澈</h2><small>${acheRole}</small></div></div>
  <p class="ache-consent-status" role="status">${status}</p>
  <p class="fine">此流程为模拟，不会联系小宇。</p>
  <div class="ache-consent-actions">${actions}</div></section>`
}
function acheEntry(fromHistory=false){
 const duoChat=scene==='chat'&&current.room==='duo'?current:lastDuo
 achePendingTopic=fromHistory?'':(scene==='duo'?extra.trim():duoChat?.draft.trim())||
  duoChat?.messages.findLast(message=>message.by==='me')?.text||duoChat?.topic||''
 const fromDuo=scene==='duo'||(scene==='chat'&&current.room==='duo')
 const route={page:'ache',fromDuo}
 history.pushState(route,'')
 paint(route)
}
function acheReturn(){
 achePendingTopic=''
 if(history.state?.fromDuo)return history.back()
 tab('duo')
}
function acheContinue(){
 if(acheConsent()!=='approved')return
 if(achePendingTopic)return showSheet('ache-topic','和阿澈单聊',acheTopicChoices(achePendingTopic))
 openAche()
}
function openAche(topic=''){
 if(acheConsent()!=='approved')return acheEntry(true)
 achePendingTopic=''
 if(!chats.has('solo-che'))chats.set('solo-che',acheMobileConversation())
 const chat=chats.get('solo-che')
 const draft=[chat.draft,topic].filter(Boolean).join('\n')
 if(topic&&draft.length<=500)chat.draft=draft
 resume(chat.key,scene==='chat'&&current.room==='duo')
 if(topic&&draft.length>500)toast('阿澈的草稿空间不足，这次没有带入话题')
}
function startChat(room, who, first='',moment=null){
 if(room==='solo'&&who==='che')return acheEntry(true)
 if(room==='solo'&&xsDeleted(who))return toast('这位分身已删除')
 if(room==='duo'&&!mediator)return toast('先创建一位前任分身')
 const cast=room==='duo'?['partner',mediator,'che']:room==='group'?[...group]:[who]
 const key=room==='duo'?'duo-'+chats.size:room==='group'?'group':room+'-'+cast.join('-')
 if(!chats.has(key)){
  const messages=[],title=room==='solo'?P[who].name:room==='group'?'前任团聊':'情侣调解室'
  const opening=room==='solo'&&who==='0'&&!moment
  if(opening)messages.push(...linXiaOpening)
  else if(room==='solo'&&!moment)messages.push({by:who,text:P[who].custom?xsOpenings[P[who].tone]:Scripted.starts[who]})
  chats.set(key,{room,key,title,cast,topic:room==='duo'?first:'',messages,queue:[],turn:opening?linXiaOpening.length/2:0,prev:opening?linXiaOpening.at(-2).text:'',draft:'',target:'',time:time(),updated:Date.now()})
 }
 const chat=chats.get(key)
 if(first&&chat.queue.length)return toast('还有分身正在回复，稍等一下')
 if(room==='duo')lastDuo=chat
 if(moment)chat.messages.push({moment})
 resume(key)
 if(first)send(first,moment)
}
function resume(key,keepParent=false){
 if(key==='solo-che'&&acheConsent()!=='approved')return acheEntry(true)
 const route={page:'chat',key}
 if(scene==='ache'&&key==='solo-che')history.replaceState(route,'')
 else if(scene!=='chat'||keepParent)history.pushState(route,'')
 else history.replaceState(route,'')
 paint(route)
}
function historySheet(){
 const recent=[...chats.values()].sort((a,b)=>b.updated-a.updated)
 showSheet('history','对话记录',recent.length?recent.map(c=>B('resume',c.title,`<span class="stack">${c.cast.map(A).join('')}</span><span class="grow"><b class="one">${esc(c.title)}</b><small class="one">${esc(c.key==='solo-che'&&acheConsent()!=='approved'?'需要先征得小宇同意':c.messages.at(-1)?.text||c.messages.at(-1)?.notice||'说说想问的问题')}</small></span><small>${c.time}</small>`,'list-item',c.key)).join(''):'<p class="intro">这次还没有对话。先选个问题听听前任团怎么说吧。</p>'+B('resume-group','去问前任团','去问前任团','primary'))
}
function drawChat(){
 const c=current,solo=c.room==='solo',duo=c.room==='duo'
 const sub=duo?'4 人群聊 · 模拟调解':c.key==='solo-che'?acheRole:solo?'AI 分身':groupStatus(c.cast)
 page.innerHTML=`<section class="conversation active-page">
 <header class="chat-head">${B('back','返回',I('ArrowLeft',24),'round')}<div><h2 class="one">${esc(c.title)}</h2><small id="chat-sub">${esc(sub)}</small></div>${B('details','对话选项',I('Ellipsis',23),'round')}</header>
 <div id="log" aria-live="polite" role="log"></div>
 <div class="chat-bottom">
 <div id="prompts"></div><div id="address"></div>
 <div id="chat-wallet-hint" class="wallet-send-hint" hidden></div>
 <form class="compose" id="messageform">
 ${solo?(c.key==='solo-che'?'':B('timeline','回忆时间线',I('BookHeart',23),'utility',c.cast[0])):B('target','指定回复人',I('AtSign',23),'utility')}
 <textarea id="msg" rows="1" maxlength="500" enterkeyhint="send" placeholder="${solo?'说说心里话…':duo?'聊聊你的感受…':'问问前任团…'}" aria-label="输入消息">${esc(c.draft)}</textarea>${duo?'':xsChatModelButton()}${B('send','发送',I('ArrowUp',22),'go')}</form>
 <p class="fine">AI 模拟对话，不代表本人观点</p>
 </div></section>`
 renderLog()
}
function messageBubble(own,face,author,content,footer=''){
 return `<article class="bubble ${own?'own':''}">${face}<div>${author}<div class="words">${content}</div>${footer}</div></article>`
}
function bubble(c,m){
 if(m.notice)return `<p class="group-notice">${esc(m.notice)}</p>`
 if(m.moment){
 const data=m.moment
 return `<div class="past">${image(data)}<b>${esc(data.date)} · ${esc(data.title)}</b><p>${esc(data.text)}</p></div>`
 }
 const own=m.by==='me',p=P[m.by]
 const content=m.wait?'<span class="typing">正在输入<i>···</i></span>':esc(m.text)
 if(c.room==='duo'&&(m.by===c.cast[1]||m.by===c.cast[2])){
  const role=m.by===c.cast[1]?'我的前任':'对方的前任'
  return `<article class="duo-interjection"><div class="duo-speaker">${esc(p.name)} · ${role}</div><p>${content}</p>${xsWalletRetryControls(m)}</article>`
 }
 const face=own||c.room!=='group'?A(m.by):B('solo','和'+p.name+'单聊',A(m.by),'',m.by)
 const author=own?'':`<div class="author">${esc(p.name)}${c.room==='duo'?'<span class="tag tag-partner">现任 · 模拟</span>':''}</div>`
 return messageBubble(own,face,author,content,xsWalletRetryControls(m))
}
function xsMobileBubbles(){
 const face=`<span class="av xs-chat-avatar" aria-hidden="true">${I('Sparkles',19)}</span>`
 return xsHistory.slice(1).map((m,i)=>messageBubble(m.own,m.own?A('me'):face,m.own?'':'<div class="author">小拾</div>',esc(m.text),
  m.own?'':(i+1===xsAvatarCard?xsMobileAvatarCard():'')+(m.walletRetry?xsWalletRetryControls(m):xsReadButton(i+1)))).join('')
}
function xsMobileAvatarCard(){
 const nick=xsDraft.nick.trim()
 if(!nick||!xsDraft.memories.length)return ''
 const id=xsDraft.target||xsMemoryPeople().find(v=>P[v].name===nick)||''
 const person=P[id], f=xsAvatarOptions(id)
 const updating=person&&!person.memoryOnly
 const art=updating?person.art:3+f.look
 const label=updating?'保存并去单聊':'生成分身'
 const first=xsDraft.memories[0]
 return `<section class="xs-piece xs-avatar-preview" aria-label="分身预览">
 <div class="row">${avatarFace('a'+art,f.avatarPhoto)}<div><h3>${esc(nick)}</h3><small>分身预览 · 本地模拟</small></div>${updating?'':B('avatar-inline','换头像','换头像','cover-action')}</div>
 <p class="xs-avatar-memory"><b>回忆</b> ${esc(first.text)}${xsDraft.memories.length>1?'（共 '+xsDraft.memories.length+' 段）':''}</p>
 ${xsLearningStatus()}
 ${B('xs-card-confirm',label,label,'primary',xsAvatarCard)}
 </section>`
}
function renderLog(latest=true){
 const c=current,log=$('#log'),pos=log.scrollTop
 const who=c.queue[0]?.by
 const solo=c.room==='solo'
 let list=Q[solo&&guide?'healing':solo?'solo':'group']
 if(c.key==='solo-che')list=acheQuestions
 if(c.room==='duo')list=c.turn<2?['我们能不能定个约定？','我还是有些委屈']:['好，就这么说定了','我还是有些委屈','下次怎么做？']
 else if(c.room==='group'&&c.turn)list=['那我该怎么改？','我有那么难懂吗？','你们还记得我什么？',...Q.group]
 const offset=solo?c.turn%list.length:0
 list=[...new Set([...list.slice(offset),...list.slice(0,offset)])].filter(q=>q!==c.prev).slice(0,4)
 $('#prompts').innerHTML=list.map(q=>B('prompt',q,esc(q),'prompt',q)).join('')
 $('#prompts').scrollLeft=0
 $('#address').innerHTML=c.target?B('unmark','取消指定','只问 '+nameOf(c.target)+I('X',14),'marked'):''
 log.innerHTML=`<div class="stamp">今天　${c.time}</div>`+c.messages.map(m=>bubble(c,m)).join('')+(who?bubble(c,{by:who,wait:true}):'')+
 (!c.turn&&solo&&P[c.cast[0]].memories.length?B('timeline','查看我们的回忆',image(P[c.cast[0]].memories[0])+`<span class="grow"><b>我们的回忆</b><small>${P[c.cast[0]].memories.length} 个时间点 · 回到那一天</small></span>`+I('ChevronRight',17),'mem-link',c.cast[0]):'')+
 (c.room==='group'&&!c.cast.length?`<div class="ready"><p>群里暂时没有分身。</p>${B('group-add','添加分身',I('Plus',18)+'添加分身','pill')}</div>`:!c.turn&&!solo?`<div class="ready"><div class="stack">${c.cast.map(A).join('')}</div><h2>前任团到齐了</h2><p>${c.cast.map(nameOf).join('、')} 在等你提问</p></div>`:'')
 $('.compose .go').disabled=!!who
 log.scrollTop=latest?log.scrollHeight:pos
}
function send(value,moment=null){
 const c=current,text=value.trim()
 if(!xsRequireWallet('chat-wallet-hint',$('#msg'),value))return
 if(!text)return $('#msg').focus()
 if(c.queue.length)return toast('等大家说完再继续吧')
 if(c.room==='group'&&!c.cast.length)return toast('请先添加一位分身')
 if(c.room==='duo'&&c.cast.some(xsDeleted))return toast('本次调解的分身已删除，请重新开始调解')
 const list=c.target?[c.target]:c.cast
 const seen=c.messages.filter(m=>m.by&&m.by!=='me').map(m=>m.text)
 const fullTrio=list.join(',')==='0,1,2'
 c.queue=list.map(by=>({by,text:c.key==='solo-che'?acheLocalReply(text):Story.reply({room:c.room,by,text,topic:c.topic,turn:c.turn,prev:c.prev,seen,fullTrio,moment}),model:by==='partner'?'':xsModel}))
 c.turn++;c.prev=text;c.updated=Date.now()
 c.messages.push({by:'me',text})
 if(c.key==='solo-che')acheSaveChat('mobile',c.messages)
 c.draft='';c.target='';$('#msg').value='';$('#msg').style.height=''
 renderLog()
 const queue=c.queue
 async function next(){
  if(c.queue!==queue||!queue.length)return
  const message=queue[0]
  if(message.model){
   const result=await xsPersonaReply(message.model,P[message.by],c.room,c.messages,message.by,nameOf,message.text)
   if(c.queue!==queue||!chats.has(c.key))return
   if(queue[0]!==message){
    if(queue.length)next()
    return
   }
   xsWalletApplyReply(message,result,()=>{
    if(c.key==='solo-che')acheSaveChat('mobile',c.messages)
    if(scene==='chat'&&current===c)renderLog(false)
   })
   if(result.error&&scene==='chat'&&current===c)toast(result.error)
  }
  c.messages.push(queue.shift())
  if(c.key==='solo-che')acheSaveChat('mobile',c.messages)
  if(scene==='chat'&&current===c){
   const log=$('#log')
   renderLog(log.scrollHeight-log.scrollTop-log.clientHeight<75)
  }
  if(queue.length)setTimeout(next,820)
 }
 setTimeout(next,590)
}
function details(){
 const c=current
 const isGroup=c.room==='group'
 const add=isGroup?B('group-add','添加分身',`<span class="dashed">${I('Plus',22)}</span><small>添加</small>`,'group-cast-add'):''
 const isDuo=c.room==='duo'
 showSheet('details',c.title,`<div class="cast${isGroup?' group-cast':''}">${[...c.cast,'me'].map(id=>`<div>${isDuo&&id==='che'?B('ache-entry','阿澈，打开单聊',A(id)):A(id)}<b class="one">${nameOf(id)}</b><small>${id==='me'?'我':id==='partner'?'现任 · 模拟':isDuo?id==='che'?'小宇的前任':'我的前任':esc(P[id].rel)}</small></div>`).join('')}${add}</div>
 ${isDuo?B('ache-entry','和阿澈单聊',I('MessageCircleHeart',18)+'和阿澈单聊','soft'):''}
 ${isGroup?B('group-manage','管理成员',I('UsersRound',20)+'管理成员','soft'):''}
 ${c.room==='solo'?(c.key==='solo-che'?'':B('timeline','回忆时间线',I('BookHeart')+'回忆时间线','soft',c.cast[0])):B('target','指定回复人',I('AtSign')+'指定回复人','soft')}
 ${c.room==='solo'&&P[c.cast[0]].custom?B('xs-learning','资料学习',I('Sparkles',18)+'资料学习','soft',c.cast[0]):''}
 ${xsWalletConnected?B('xs-models','选择回复模型',I('Sparkles',18)+'选择回复模型 · '+esc(xsModelLabel()),'soft'):
 B('xs-wallet-connect','连接 TokenPay 钱包',I('Sparkles',18)+'连接 TokenPay 钱包','soft')}
 ${B('history','对话记录',I('History')+'对话记录','soft')}
 ${c.room==='solo'&&exes.includes(c.cast[0])?B('xs-delete-person','删除分身','删除分身','cover-action cover-danger xs-continue',c.cast[0]):''}
 <p class="fine">${c.key==='solo-che'?'这段单聊记录保存在当前浏览器。':'对话仅保留到本页面刷新或关闭。'}</p>`)
}
function xsAfterPersonDeletion(id){
 group=group.filter(v=>v!==id)
 if(mediator===id)mediator=exes[0]||''
 if(memoryId===id)memoryId=xsMemoryPeople()[0]||''
 chats.delete('solo-'+id)
 for(const c of chats.values()){
  for(let i=c.queue.length-1;i>=0;i--)if(c.queue[i].by===id)c.queue.splice(i,1)
  if(c.target===id)c.target=''
  if(c.room==='group'&&c.cast.includes(id)){
   c.cast=c.cast.filter(v=>v!==id)
   c.messages.push({notice:P[id].name+' 已移出群聊'})
  }
 }
 if(scene==='chat'&&current?.room==='solo'&&current.cast[0]===id)tab('mine')
 else paint(history.state||zero())
}
function openTimeline(id){
 memoryId=id
 if(scene!=='chat')tab('memory')
 else{
 const cards=P[id].memories.map((m,i)=>B('moment','查看'+m.title,image(m,id)+`<span class="grow"><b>${esc(m.title)}</b><small>${esc(m.date||'时间待补')}</small></span>`+I('ChevronRight',17),'list-item thumb',i)).join('')
 showSheet('timeline','和'+P[id].name+'的回忆',`<div class="memory-tools">${B('xs-manage','管理回忆','管理回忆','pill')}</div>${cards||'<p class="intro">这里还没有回忆。</p>'}`)
 }
}
function xsRefreshMemory(managing=false){
 if(managing)xsManageMemories()
 else if(scene==='chat'){closeSheet();renderLog()}
 else tab('memory')
}
function xsReturnTimeline(){openTimeline(memoryId)}
function xsStartSolo(id){startChat('solo',id)}
function toggleSet(action,labels,idx){
 return `<div class="toggle">${labels.map((s,i)=>B(action,s,esc(s),i===idx?'on':'',i)).join('')}</div>`
}
function edit(){
 const f=editor
 const source=toggleSet('network',['微信','QQ','短信'],f.network)
 const log=`${source}<input hidden type="file" accept=".txt,text/plain" id="file">
 ${B('file','选择 TXT 文件',I(f.file?'FileText':'Upload',26)+`<b>${f.file?esc(f.file):'选择聊天记录'}</b><small>${f.file?'已提取 '+f.moments.length+' 段回忆，点击更换':'UTF-8 编码的 TXT 文件，最多 5 MB'}</small>`,'upload')}
 ${B('sample','使用示例聊天记录',I('Sparkles',17)+'使用示例聊天记录','demo')}<small>每行一条，如“南风：到家告诉我一声”。</small>`
 const form=`<label class="field">你们怎么认识的？<input class="entry" id="met" value="${esc(f.met)}" placeholder="比如，在操场散步时认识" maxlength="60"></label>
 <label class="field">最想回到哪一刻？<textarea class="entry" id="fragment" rows="4" maxlength="220" placeholder="写下难忘的一个场景，或对方说过的话">${esc(f.fragment)}</textarea></label>`
 showSheet('create','创建前任分身',`<p class="intro">建议使用虚构或脱敏内容，仅在本页读取。</p>
 ${toggleSet('method',['导入聊天记录','手动填写'],f.method)}
 ${f.method===0?log:form}<label class="field">对方的昵称<input class="entry" id="nick" value="${esc(f.nick)}" maxlength="8" placeholder="怎么称呼对方？"></label>
 ${B('next','下一步','下一步'+I('ArrowRight',17),'primary')}`)
 if($('#file'))$('#file').onchange=async event=>{
 const file=event.target.files[0]
 if(!file)return
 if(file.size>5*1024*1024||!file.name.toLowerCase().endsWith('.txt'))return toast('请选择 5 MB 以内的 TXT 文件')
 try{
 const raw=await file.text()
 if(editor===f&&sheetType==='create'&&!f.method)applyText(raw,file.name)
 }catch{toast('读取失败，请换一份文本试试')}
 }
}
function applyText(raw,name){
 const data=Story.parse(raw)
 if(!data)return toast('没读到对方发来的文字，请检查文件格式')
 if(!editor.nick||editor.nick===editor.auto)editor.nick=editor.auto=data.name.slice(0,8)
 editor.file=name;editor.moments=data.memories
 edit()
}
function preview(){
 const f=editor
 f.nick=f.nick.trim()
 if(!f.method&&!f.file)return toast('请选择文件或使用示例记录')
 if(f.method&&!f.fragment.trim())return toast('写下一个你还记得的瞬间吧')
 if(!f.nick)return toast('填一下对方的昵称吧')
 if(Object.entries(P).some(([id,p])=>!xsDeleted(id)&&p.name===f.nick))return toast('这个昵称已经在用了，请换一个')
 f.memories=f.method?[
 ...(f.met.trim()?[{title:'第一次相遇',photo:0,date:'初识',text:f.met.trim(),question:'你还记得第一次见面吗？',reply:'记得啊。那时候我哪想得到咱俩后来能谈上'}]:[]),
 {title:'难忘的瞬间',photo:7,date:'往事',text:f.fragment.trim(),question:'那一刻，你也记得吗？',reply:'嗯。原来你也记得，我还以为就我呢'}]:f.moments
 showSheet('preview','确认创建分身',`<p class="intro">为${esc(f.nick)}选择分身形象。</p>${avatarChoices(f.look,f.avatarPhoto,'look','avatar-manual')}
 <b>回忆预览</b><p class="excerpt">${esc(f.memories[0].text)}</p>
 ${xsLearningStatus()}
 <div class="row">${B('edit','上一步',I('ArrowLeft',17)+'上一步','link')+B('finish','生成分身',I('Sparkles',19)+'生成分身','primary grow')}</div>`)
}
function finish(){
 const f=editor
 let id='new'+exes.length
 while(P[id]||xsDeleted(id))id+='x'
 P[id]={...xsLocalAvatar,name:f.nick,art:String(3+f.look),avatarPhoto:f.avatarPhoto||'',rel:f.method?'手写回忆':['微信','QQ','短信'][f.network]+'记录',custom:true,memories:f.memories}
 const saved=xsWrite(id,false,f.memories,true)
 exes.unshift(id);memoryId=id;editor=null
 startChat('solo',id)
 if(!saved)toast('当前浏览器无法在刷新后保留这个分身')
}
function chooseOne(action,id){
 document.querySelectorAll('[data-act="'+action+'"]').forEach(b=>b.classList.toggle('on',b.dataset.v===id))
}
function handle(a,v,b){
 if(a==='close'&&sheetType.startsWith('avatar-'))return avatarExit()
 if(a==='avatar-manual')return avatarStart(editor.look,editor.avatarPhoto,(look,photo)=>Object.assign(editor,{look,avatarPhoto:photo}),preview)
 if(a==='avatar-inline'){
  const f=xsAvatarOptions(xsDraft.target)
  return avatarStart(f.look,f.avatarPhoto,(look,photo)=>Object.assign(xsDraft,{look,avatarPhoto:photo,avatarPicked:true}),()=>{closeSheet();xsRefresh()},true)
 }
 if(a.startsWith('avatar-'))return avatarHandle(a,v)
 if(a.startsWith('cover-'))return coverHandle(a,v)
 if(xsVoiceAction(a,v))return
 if(a==='xs-home'){paint(zero());fit();return}
 if(a==='xs-resume'){xsMobileChat();return}
 if(a==='xs-help'){
  if(xsOnlineBusy)return
  xsHistory.push({text:b.textContent.trim(),own:true})
  xsMobileChat()
 }
 if(a.startsWith('xs-'))return xsHandle(a,v)
 switch(a){
 case 'ache-entry':acheEntry();break
 case 'ache-request':
 if(scene==='ache'&&['new','declined'].includes(acheConsent())){
  setAcheConsent('pending');paint(history.state)
 }
 break
 case 'ache-approve':
 if(scene==='ache'&&acheConsent()==='pending'){
  setAcheConsent('approved');paint(history.state)
 }
 break
 case 'ache-decline':
 if(scene==='ache'&&acheConsent()==='pending'){
  setAcheConsent('declined');acheReturn();toast('模拟结果：小宇暂时不同意')
 }
 break
 case 'ache-return':acheReturn();break
 case 'ache-continue':acheContinue();break
 case 'ache-open':openAche(v);break
 case 'close':closeSheet();break
 case 'back':back();break
 case 'tab':tab(v);break
 case 'stage':stageSheet();break
 case 'select-stage':proposed=+v;chooseOne(a,v);break
 case 'save-stage':stage=proposed;tab(['memory','home','duo'][stage]);break
 case 'guide':guide=!guide;document.querySelectorAll('[role="switch"]').forEach(sw=>sw.setAttribute('aria-checked',guide));break
 case 'members':memberSheet();break
 case 'mediator':memberSheet(true);break
 case 'select-member':
 if(sheetType==='mediator'){selected=[v];chooseOne(a,v)}
 else{
 if(selected.includes(v))selected=selected.filter(x=>x!==v)
 else if(selected.length===3)return toast('最多选 3 位，先取消一位吧')
 else selected.push(v)
 b.classList.toggle('on',selected.includes(v))
 }
 break
 case 'save-members':
 if(!selected.length)return toast('至少选择一位分身')
 if(sheetType==='mediator')mediator=selected[0]
 else if(!changeGroup(selected))break
 tab(scene);break
 case 'history':historySheet();break
 case 'resume':if(v==='solo-che')acheEntry(true);else resume(v);break
 case 'resume-group':startChat('group');break
 case 'solo':startChat('solo',v);break
 case 'pick':memoryId=v;tab('memory');break
 case 'moment':momentSheet(+v);break
 case 'timeline':openTimeline(v);break
 case 'relive':{
 const m=P[memoryId].memories[+v]
 startChat('solo',memoryId,m.question,m);break
 }
 case 'conflict':conflict=+v;chooseOne(a,v);extra='';$('#extra').value='';break
 case 'begin':{
 const topic=extra.trim()||Q.duo[conflict]
 if(!topic)return toast('请选择或写下这次的矛盾')
 startChat('duo',null,topic);break
 }
 case 'details':details();break
 case 'group-manage':groupMembers();break
 case 'group-add':groupAdd();break
 case 'group-add-option':
 groupCandidate=v;chooseOne(a,v);$('[data-act=group-join]').disabled=false;break
 case 'group-join':
 if(exes.includes(groupCandidate)&&!current.cast.includes(groupCandidate)&&changeGroup([...current.cast,groupCandidate]))closeSheet()
 break
 case 'group-remove':groupRemove(v);break
 case 'group-remove-confirm':
 if(current.cast.includes(v)&&changeGroup(current.cast.filter(id=>id!==v)))closeSheet()
 break
 case 'send':send($('#msg').value);break
 case 'prompt':send(v);break
 case 'target':
 showSheet('target','只让谁回复？',current.cast.filter(id=>!xsDeleted(id)).map(id=>B('mark',P[id].name,A(id)+nameOf(id),'list-item',id)).join('')||'<p class="intro">请先添加一位分身。</p>');break
 case 'mark':case 'unmark':current.target=v||'';closeSheet();renderLog();$('#msg').focus();break
 case 'create':editor={method:0,network:0,met:'',fragment:'',nick:'',look:0};edit();break
 case 'method':editor.method=+v;edit();break
 case 'network':editor.network=+v;chooseOne(a,v);break
 case 'file':$('#file').click();break
 case 'sample':applyText(Story.sample,'南风的聊天记录.txt');break
 case 'next':preview();break
 case 'edit':edit();break
 case 'look':editor.look=+v;editor.avatarPhoto='';preview();break
 case 'finish':finish();break
 }
}
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-act]')
 if(b)handle(b.dataset.act,b.dataset.v,b)
})
document.addEventListener('submit',e=>{
 e.preventDefault()
 if(e.target.id==='xs-form'){
  if(xsOnlineBusy)return
  const field=$('#xs-input')
  if(!xsRequireWallet('xs-wallet-hint',field))return
  if(field.value.trim())xsMobileChat()
  field.focus({preventScroll:true})
  const previous=xsHistory.length
  const pending=xsSend(field.value)
  if(pending)pending.then(()=>{if($('#xs-log[data-layout="mobile"]'))xsReadVoiceReply()})
  else if(xsHistory.length>previous)xsReadVoiceReply()
  resizeXsMobileInput()
  const log=$('#xs-log')
  log.scrollTop=log.scrollHeight
 }
 else if(e.target.id==='messageform')send($('#msg').value)
})
document.addEventListener('pointerdown',e=>{
 if(e.target.closest('#xs-form .go')&&document.activeElement?.id==='xs-input')e.preventDefault()
})
for(const event of ['focusin','focusout'])document.addEventListener(event,e=>{
 if(e.target.id==='xs-input')requestAnimationFrame(fit)
})
document.addEventListener('keydown',e=>{
 if(e.target.id==='xs-input'&&e.key==='Enter'&&!e.shiftKey&&!e.isComposing&&e.keyCode!==229){e.preventDefault();e.target.form.requestSubmit()}
 if(e.target.id==='msg'&&e.key==='Enter'&&!e.shiftKey&&!e.isComposing&&e.keyCode!==229){e.preventDefault();send(e.target.value)}
})
document.addEventListener('input',e=>{
 const {id,value}=e.target
 if(id==='xs-input')resizeXsMobileInput()
 if(id==='msg'){
 current.draft=value
 e.target.style.height='auto';e.target.style.height=e.target.scrollHeight+'px'
 }else if(id==='extra'){
 extra=value;conflict=value.trim()?-1:0;chooseOne('conflict',String(conflict))
 }else if(['nick','fragment','met'].includes(id))editor[id]=value
})
xsLoad()
group=group.filter(id=>!xsDeleted(id))
if(xsDeleted(mediator))mediator=exes[0]||''
coverLoad()
paint(zero())
