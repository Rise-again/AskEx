'use strict';
const $ = s => document.querySelector(s)
const {people:P,questions:Q}=Story
const online=window.DeepTalk
const localLink='<a style="color:inherit;text-decoration:underline" href="http://127.0.0.1:32179/mobile/">打开 DeepSeek 版</a>'
const page=$('#page'), tabs=$('#tabs'), app=$('#app'), overlay=$('#overlay'), sheet=$('#sheet')
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const I=(name,size=21)=>`<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]}</svg>`
const B=(a,label,html,cls='',v='')=>`<button type="button" aria-label="${esc(label)}" data-act="${a}" data-v="${esc(v)}" class="${cls}">${html}</button>`
const A=id=>`<span class="av a${P[id].art}" aria-hidden="true"></span>`
const nameOf=id=>esc(P[id].name)
const arrows=(a,label,v,cls='link')=>B(a,label,esc(label)+I('ChevronRight',15),cls,v)
const image=m=>`<span class="scene" style="--x:${m.photo%3*50}%;--y:${Math.floor(m.photo/3)*50}%"></span>`
const time=()=>new Date().toTimeString().slice(0,5)
const exes=['0','1','2'], stages=['刚分手','单身中','恋爱中']
let scene='home', stage=1, guide=false, group=['0','1','2'], shuff=0, memoryId='0', mediator='0', conflict=0, extra='', homeDraft='', sheetType='', toastId, editor
let current=null,lastDuo=null
const chats = new Map()
const zero=()=>({page:'home'})
function fit(){
 const desk=matchMedia('(min-width:650px) and (min-height:500px)').matches
 const v=window.visualViewport
 const s=document.documentElement.style
 s.setProperty('--scale',Math.min((innerWidth-32)/420,(innerHeight-34)/876,1.19))
 if(v&&!desk){s.setProperty('--view',v.height+'px');s.setProperty('--offset',v.offsetTop+'px')}
 else{s.removeProperty('--view');s.removeProperty('--offset')}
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
 overlay.hidden=true;app.inert=false;sheetType='';sheet.replaceChildren()
}
const navItems=[['home','问前任','MessageCircleHeart'],['memory','回忆','BookHeart'],['duo','调解室','HeartHandshake'],['mine','我的','UserRound']]
function paint(route){
 closeSheet()
 scene=route.page
 $('.panel').dataset.page=scene
 tabs.hidden=scene==='chat'
 if(!tabs.hidden)tabs.innerHTML=navItems.map(([id,n,ic])=>B('tab',n,I(ic,24)+n,'tab '+(scene===id?'on':''),id)).join('')
 page.innerHTML=''
 if(scene==='chat'){current=chats.get(route.key);drawChat();return}
 const view={home:homePage,memory:memoryPage,duo:duoPage,mine:minePage}[scene]
 page.innerHTML=`<div class="scroller active-page ${scene}">${view()}</div>`
 if(scene==='memory')$('.pick.on')?.scrollIntoView({inline:'center',block:'nearest'})
}
function tab(id){
 const route={page:id}
 history.replaceState(route,'')
 paint(route)
}
function back(){
 if(!overlay.hidden)return closeSheet()
 if(scene==='chat')history.back()
}
history.replaceState(zero(),'')
addEventListener('popstate',event=>paint(event.state||zero()))
addEventListener('keydown',e=>{if(e.key==='Escape')back()})
const doodles=`<svg class="doodle" viewBox="0 0 400 170" fill="none" aria-hidden="true">
 <g stroke-linejoin="round" stroke-linecap="round"><path d="M73 19q-6-16-15-10c-7 6 4 15 21 20C89 4 76-2 73 19z" stroke="#fa7891" stroke-width="3.3" transform="translate(25 -9) rotate(8 76 16)"/>
 <path d="M8 57l12 5M17 40l9 8M32 26l4 11M323 19l6-12m3 18 12-8" stroke="#fff" stroke-width="4"/>
 <path d="M345 46q15 0 15-16 0 16 15 16-15 0-15 16 0-16-15-16M143 22q9 0 9-10 0 10 9 10-9 0-9 10 0-10-9-10" fill="#fff" stroke="#fff" stroke-width="2.3"/>
 <path d="M364 86q10 0 10-11 0 11 10 11-10 0-10 11 0-11-10-11" fill="#ff966d" stroke="#ff966d" stroke-width="1.8"/></g></svg>`
function homePage(){
 return `<div class="between"><div class="brand row"><img src="${$('link[rel=icon]').href}" alt="">问前任</div>
 <div class="row">${B('history','对话记录',I('History',22),'history-btn')+B('stage','情感阶段',A('me')+stages[stage]+I('ChevronDown',14),'stage')}</div></div>
 <div class="hero">
 <h1>今天想<span>问点什么<svg viewBox="0 0 120 10" fill="none"><path d="M2 8Q57-2 117 5" stroke="currentColor" stroke-linecap="round" stroke-width="3.2"/></svg></span>？</h1>
 ${B('members','选择前任团成员',`<i></i>${group.length} 位 AI 前任在线${I('ChevronDown',15)}`,'online')}
 <div class="mascots" aria-hidden="true">${doodles}<div class="image"></div></div>
 <form class="askbar" id="homeform">${I('MessageCircleMore',23)}<input id="ask" maxlength="500" enterkeyhint="send" placeholder="问问前任团…" aria-label="向前任团提问" autocomplete="off" value="${esc(homeDraft)}">${B('home-send','发送给前任团',I('ArrowUp',24),'go')}</form>
 </div>
 <section class="home-block"><div class="between section-head"><h2>猜你想问</h2>${B('shuffle','换一换',I('RefreshCw',15)+'换一换','link')}</div><div class="suggestions">${suggestions()}</div></section>
 <section class="home-block"><div class="between section-head"><h2>单独聊聊</h2>${arrows('tab','全部分身','mine')}</div>
 <div class="avatars">${exes.slice(0,3).map(id=>B('solo','和'+P[id].name+'单聊',A(id)+`<span class="one">${nameOf(id)}</span>`,'',id)).join('')}
 ${B('create','创建分身',`<span class="dashed">${I('Plus',26)}</span>创建分身`)}</div></section>`
}
function suggestions(){
 return Q.group.slice(shuff,shuff+3).map((q,i)=>B('question',q,`<span class="badge k${i}">${I(['Flame','Sparkles','HeartCrack'][i],18)}</span>${esc(q)}<svg width="17" height="17" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 14L14 4H5M14 4v9"/></svg>`,'',q)).join('')
}
function heading(title,control=''){return `<div class="between heading"><h1>${title}</h1>${control}</div>`}
function memoryPage(){
 const id=memoryId, person=P[id]
 const options=exes.map(v=>B('pick',P[v].name,A(v)+nameOf(v),'pick '+(v===id?'on':''),v)).join('')
 return `${heading('回忆时间线',B('solo','和'+person.name+'单聊',I('MessageCircleHeart',17)+'单聊','pill',id))}
 <div class="people-row">${options}</div>
 <div class="timeline">${person.memories.map((m,i)=>B('moment','回到'+m.title,`<span class="date">${esc(m.date)}</span><span class="moment-card">${image(m)}<span class="moment-copy"><b class="between">${esc(m.title)}${I('ChevronRight',17)}</b><span>${esc(m.text)}</span></span></span>`,'moment',i)).join('')}</div>`
}
function momentSheet(i){
 const m=P[memoryId].memories[i]
 showSheet('moment',m.title,`<div class="snapshot">${image(m)}</div><div class="dim">${esc(m.date)} · 我和${nameOf(memoryId)}</div><p class="excerpt">${esc(m.text)}</p><p class="quote">“${esc(m.question)}”</p>${B('relive','回到这一刻',I('History',19)+'回到这一刻','primary',i)}`)
}
function duoPage(){
 const items=[['MessageCircleMore','消息总是隔很久才回'],['Clock3','约会又迟到了'],['CalendarDays','忘记了纪念日']]
 const item=(id,rel,change=false)=>`<div class="seat">${change?B('mediator','选择我的前任',A(id)+`<span>${I('RefreshCw',13)}</span>`,'switch-face'):A(id)}<b class="one">${nameOf(id)}</b><small>${rel}</small></div>`
 return `${heading('情侣调解室',lastDuo?arrows('resume','继续上次',lastDuo.key):'')}
 <div class="intro">两个人没说清的话，让彼此的前任分身帮忙翻译。</div>
 <div class="four">${item(mediator,'我的前任',true)+item('me','我')+item('partner','现任 · 模拟')+item('che','小宇的前任')}<span class="heart">${I('Heart',18)}</span></div>
 <h2>这次想聊什么？</h2>
 <div class="choices">${items.map(([ic,n],i)=>B('conflict',n,`<span class="badge k${i}">${I(ic,18)}</span><span class="grow">${n}</span><span class="radio">${I('Check',14)}</span>`,`choice ${i===conflict?'on':''}`,i)).join('')}</div>
 <textarea class="free-text" id="extra" placeholder="也可以自己说说发生了什么…" aria-label="自定义矛盾" maxlength="350">${esc(extra)}</textarea>
 ${B('begin','开始四人调解',I('HeartHandshake',21)+'开始四人调解','primary')}<p class="fine">${online?"DeepSeek 模拟四人对话，不会联系任何人":"仅在本机模拟四人对话，不会联系任何人"}</p>`
}
const listPerson=(id,act='solo',end=I('ChevronRight',17),cls='')=>B(act,act==='solo'?'和'+P[id].name+'单聊':P[id].name,A(id)+`<span class="grow"><b class="one">${nameOf(id)}</b><small>${esc(P[id].rel)} · ${esc(P[id].trait)}</small></span>`+end,'list-item '+cls,id)
function minePage(){
 return `${heading('我的',B('history','对话记录',I('History',17)+'对话记录','pill'))}
 <div class="me row">${A('me')}<div><h2>小鱼</h2>${B('stage','情感阶段',stages[stage]+I('ChevronDown',15),'link')}</div></div>
 <div class="card"><div class="list-item">${I('HandHeart',22)}<div class="grow"><b>陪我走出分手</b><small>单聊优先推荐放下与告别的话题</small></div>${switcher()}</div></div>
 <div class="section-head between"><h2>我的前任分身</h2>${B('create','创建分身',I('Plus',16)+'创建分身','link pink')}</div>
 <div class="card">${exes.map(id=>listPerson(id)).join('')}</div>
 <p class="fine">${online?online.source+'<br>'+online.setup:'本地脚本模拟，刷新后清空。启动本机服务后可'+localLink}</p>`
}
function switcher(){return `<button type="button" role="switch" aria-label="陪我走出分手" aria-checked="${guide}" class="switch" data-act="guide"><span></span></button>`}
let proposed=1, selected=[]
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
function startChat(room, who, first='',moment=null){
 const cast=room==='duo'?['partner',mediator,'che']:room==='group'?[...group]:[who]
 const key=room==='duo'?'duo-'+chats.size:room+'-'+cast.join('-')
 if(!chats.has(key)){
  const messages=[],title=room==='solo'?P[who].name:room==='group'?'前任团聊':'情侣调解室'
  if(room==='solo'&&!moment)messages.push({by:who,text:P[who].custom?['哟，今天怎么想起找我了','嗯，在呢。你说','好久不见呀，最近还好吗'][P[who].tone]:Scripted.starts[who]})
  chats.set(key,{room,key,title,cast,topic:room==='duo'?first:'',messages,queue:[],turn:0,prev:'',draft:'',target:'',time:time(),updated:Date.now()})
 }
 const chat=chats.get(key)
 if(first&&chat.queue.length)return toast('还有分身正在回复，稍等一下')
 if(room==='duo')lastDuo=chat
 if(moment)chat.messages.push({moment})
 resume(key)
 if(first)send(first)
}
function resume(key){
 const route={page:'chat',key}
 if(scene!=='chat')history.pushState(route,'')
 else history.replaceState(route,'')
 paint(route)
}
function historySheet(){
 const recent=[...chats.values()].sort((a,b)=>b.updated-a.updated)
 showSheet('history','对话记录',recent.length?recent.map(c=>B('resume',c.title,`<span class="stack">${c.cast.map(A).join('')}</span><span class="grow"><b class="one">${esc(c.title)}</b><small class="one">${esc(c.messages.at(-1)?.text||'说说想问的问题')}</small></span><small>${c.time}</small>`,'list-item',c.key)).join(''):'<p class="intro">这次还没有对话。先选个问题听听前任团怎么说吧。</p>'+B('resume-group','去问前任团','去问前任团','primary'))
}
function drawChat(){
 const c=current,solo=c.room==='solo',duo=c.room==='duo'
 const sub=duo?'4 人群聊 · 模拟调解':solo?'AI 分身 · '+P[c.cast[0]].trait:c.cast.length+' 位 AI 前任在线'
 page.innerHTML=`<section class="conversation active-page">
 <header class="chat-head">${B('back','返回',I('ArrowLeft',24),'round')}<div><h2 class="one">${esc(c.title)}</h2><small>${esc(sub)}</small></div>${B('details','对话选项',I('Ellipsis',23),'round')}</header>
 <div id="log" aria-live="polite" role="log"></div>
 <div class="chat-bottom">
 <div id="prompts"></div><div id="address"></div>
 <form class="compose" id="messageform">
 ${solo?B('timeline','回忆时间线',I('BookHeart',23),'utility',c.cast[0]):B('target','指定回复人',I('AtSign',23),'utility')}
 <textarea id="msg" rows="1" maxlength="500" enterkeyhint="send" placeholder="${solo?'说说心里话…':duo?'聊聊你的感受…':'问问前任团…'}" aria-label="输入消息">${esc(c.draft)}</textarea>${B('send','发送',I('ArrowUp',22),'go')}</form>
 <p class="fine">${online?online.footer:'离线模拟 · '+localLink}</p>
 </div></section>`
 renderLog()
}
function bubble(c,m){
 if(m.moment){
 const data=m.moment
 return `<div class="past">${image(data)}<b>${esc(data.date)} · ${esc(data.title)}</b><p>${esc(data.text)}</p></div>`
 }
 const own=m.by==='me',p=P[m.by]
 const role=c.room==='duo'?(m.by==='partner'?'现任 · 模拟':m.by==='che'?'小宇的前任':'我的前任'):p.trait
 return `<article class="bubble ${own?'own':''}">${own||c.room!=='group'?A(m.by):B('solo','和'+p.name+'单聊',A(m.by),'',m.by)}
 <div>${own?'':`<div class="author">${esc(p.name)}<span class="tag tag-${p.art}">${esc(role)}</span></div>`}<div class="words">${m.wait?'<span class="typing">正在输入<i>···</i></span>':esc(m.text)}</div></div></article>`
}
function renderLog(latest=true){
 const c=current,log=$('#log'),pos=log.scrollTop
 const who=c.queue[0]?.by
 const solo=c.room==='solo'
 let list=Q[solo&&guide?'healing':solo?'solo':'group']
 if(c.room==='duo')list=c.turn<2?['我们能不能定个约定？','我还是有些委屈']:['好，就这么说定了','我还是有些委屈','下次怎么做？']
 else if(c.room==='group'&&c.turn)list=['那我该怎么改？','我有那么难懂吗？','你们还记得我什么？',...Q.group]
 const offset=solo?c.turn%list.length:0
 list=[...new Set([...list.slice(offset),...list.slice(0,offset)])].filter(q=>q!==c.prev).slice(0,4)
 $('#prompts').innerHTML=list.map(q=>B('prompt',q,esc(q),'prompt',q)).join('')
 $('#prompts').scrollLeft=0
 $('#address').innerHTML=c.target?B('unmark','取消指定','只问 '+nameOf(c.target)+I('X',14),'marked'):''
 log.innerHTML=`<div class="stamp">今天　${c.time}</div>`+c.messages.map(m=>bubble(c,m)).join('')+(who?bubble(c,{by:who,wait:true}):'')+
 (!c.turn&&solo?B('timeline','查看我们的回忆',image(P[c.cast[0]].memories[0])+`<span class="grow"><b>我们的回忆</b><small>${P[c.cast[0]].memories.length} 个时间点 · 回到那一天</small></span>`+I('ChevronRight',17),'mem-link',c.cast[0]):'')+
 (!c.turn&&!solo?`<div class="ready"><div class="stack">${c.cast.map(A).join('')}</div><h2>前任团到齐了</h2><p>${c.cast.map(nameOf).join('、')} 在等你提问</p></div>`:'')
 if(online&&c.problem){
  log.insertAdjacentHTML('beforeend',online.errorHTML(esc(c.problem.message)))
  log.querySelector('[data-retry]').onclick=()=>runLive(c,c.problem.payload)
 }
 $('.compose .go').disabled=!!who
 log.scrollTop=latest?log.scrollHeight:pos
}
function addReplies(c,queue,delay){
 c.queue=queue
 function next(){
  if(c.queue!==queue||!queue.length)return
  c.messages.push(queue.shift())
  if(scene==='chat'&&current===c){
   const log=$('#log')
   renderLog(log.scrollHeight-log.scrollTop-log.clientHeight<75)
  }
  if(queue.length)setTimeout(next,820)
 }
 if(delay)setTimeout(next,delay)
 else next()
}
async function runLive(c,payload){
 if(c.queue.length)return
 c.problem=null
 c.queue=[{by:payload.replyTo[0]}]
 if(scene==='chat'&&current===c)renderLog()
 try{
  const replies=await online.generate(payload)
  addReplies(c,replies,0)
 }catch(error){
  c.queue=[]
  c.problem={payload,message:error.message}
  if(scene==='chat'&&current===c)renderLog()
 }
}
function send(value){
 const c=current,text=value.trim()
 if(!text)return $('#msg').focus()
 if(c.queue.length)return toast('等大家说完再继续吧')
 const list=c.target?[c.target]:c.cast
 if(online){
  const get=id=>P[id]
  if(!online.allow(c.cast,get))return
  c.messages.push({by:'me',text})
  const payload=online.pack({room:c.room,cast:c.cast,replyTo:list,get,history:c.messages,topic:c.topic,stage:stages[stage],guide})
  c.turn++;c.prev=text;c.updated=Date.now()
  c.draft='';c.target='';$('#msg').value='';$('#msg').style.height=''
  runLive(c,payload)
  return
 }
 const seen=c.messages.filter(m=>m.by&&m.by!=='me').map(m=>m.text)
 const fullTrio=list.join(',')==='0,1,2'
 c.queue=list.map(by=>({by,text:Story.reply({room:c.room,by,text,topic:c.topic,turn:c.turn,prev:c.prev,seen,fullTrio})}))
 c.turn++;c.prev=text;c.updated=Date.now()
 c.messages.push({by:'me',text})
 c.draft='';c.target='';$('#msg').value='';$('#msg').style.height=''
 renderLog()
 addReplies(c,c.queue,590)
}
function details(){
 const c=current
 showSheet('details',c.title,`<div class="cast">${[...c.cast,'me'].map(id=>`<div>${A(id)}<b class="one">${nameOf(id)}</b><small>${id==='me'?'我':id==='partner'?'现任 · 模拟':c.room==='duo'?id==='che'?'小宇的前任':'我的前任':esc(P[id].trait)}</small></div>`).join('')}</div>
 ${c.room==='solo'?B('timeline','回忆时间线',I('BookHeart')+'回忆时间线','soft',c.cast[0]):B('target','指定回复人',I('AtSign')+'指定回复人','soft')}
 ${B('history','对话记录',I('History')+'对话记录','soft')}<p class="fine">${online?online.source+' '+online.setup:'对话仅保留到本页面刷新或关闭。'}</p>`)
}
function openTimeline(id){
 memoryId=id
 if(scene!=='chat')tab('memory')
 else{
 showSheet('timeline','和'+P[id].name+'的回忆',P[id].memories.map((m,i)=>B('moment','回到'+m.title,image(m)+`<span class="grow"><b>${esc(m.title)}</b><small>${esc(m.date)}</small></span>`+I('ChevronRight',17),'list-item thumb',i)).join(''))
 }
}
function groupAsk(text){
 const q=text.trim()
 if(!q)return startChat('group')
 if(chats.get('group-'+group.join('-'))?.queue.length)return toast('前任团还在回复，稍等一下')
 homeDraft='';startChat('group',null,q)
}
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
 showSheet('create','创建前任分身',`<p class="intro">${online?'建议使用脱敏内容。'+online.source:'建议使用虚构或脱敏内容，仅在本页读取。'}</p>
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
 if(Object.values(P).some(p=>p.name===f.nick))return toast('这个昵称已经在用了，请换一个')
 f.memories=f.method?[
 ...(f.met.trim()?[{title:'第一次相遇',photo:0,date:'初识',text:f.met.trim(),question:'你还记得第一次见面吗？',reply:'记得啊。那时候我哪想得到咱俩后来能谈上'}]:[]),
 {title:'难忘的瞬间',photo:7,date:'往事',text:f.fragment.trim(),question:'那一刻，你也记得吗？',reply:'嗯。原来你也记得，我还以为就我呢'}]:f.moments
 showSheet('preview','设置分身',`<p class="intro">为${esc(f.nick)}选择形象和说话方式。</p><div class="appearance">${['蓝色','绿色','粉色'].map((n,i)=>B('look',n,`<span class="av a${3+i}"></span>`,f.look===i?'on':'',i)).join('')}</div>${toggleSet('tone',['直球派','理性派','温柔派'],f.tone)}
 <b>回忆预览</b><p class="excerpt">${esc(f.memories[0].text)}</p>
 <div class="row">${B('edit','上一步',I('ArrowLeft',17)+'上一步','link')+B('finish','生成分身',I('Sparkles',19)+'生成分身','primary grow')}</div>`)
}
function finish(){
 const f=editor,id='new'+exes.length
 P[id]={name:f.nick,art:String(3+f.look),rel:f.method?'手写回忆':['微信','QQ','短信'][f.network]+'记录',custom:true,tone:f.tone,trait:['直球派','理性派','温柔派'][f.tone],memories:f.memories}
 exes.unshift(id);memoryId=id;editor=null
 startChat('solo',id)
}
function chooseOne(action,id){
 document.querySelectorAll('[data-act="'+action+'"]').forEach(b=>b.classList.toggle('on',b.dataset.v===id))
}
function handle(a,v,b){
 switch(a){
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
 if(sheetType==='mediator')mediator=selected[0];else group=selected.slice()
 tab(scene);break
 case 'shuffle':shuff=(shuff+3)%Q.group.length;$('.suggestions').innerHTML=suggestions();break
 case 'home-send':groupAsk($('#ask').value);break
 case 'question':groupAsk(v);break
 case 'history':historySheet();break
 case 'resume':resume(v);break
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
 case 'send':send($('#msg').value);break
 case 'prompt':send(v);break
 case 'target':
 showSheet('target','只让谁回复？',current.cast.map(id=>B('mark',P[id].name,A(id)+nameOf(id),'list-item',id)).join(''));break
 case 'mark':case 'unmark':current.target=v||'';closeSheet();renderLog();$('#msg').focus();break
 case 'create':editor={method:0,network:0,met:'',fragment:'',nick:'',look:(exes.length+1)%3,tone:2};edit();break
 case 'method':editor.method=+v;edit();break
 case 'network':editor.network=+v;chooseOne(a,v);break
 case 'file':$('#file').click();break
 case 'sample':applyText(Story.sample,'南风的聊天记录.txt');break
 case 'next':preview();break
 case 'edit':edit();break
 case 'look':case 'tone':editor[a]=+v;chooseOne(a,v);break
 case 'finish':finish();break
 }
}
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-act]')
 if(b)handle(b.dataset.act,b.dataset.v,b)
})
document.addEventListener('submit',e=>{
 e.preventDefault()
 if(e.target.id==='homeform')groupAsk($('#ask').value)
 else if(e.target.id==='messageform')send($('#msg').value)
})
document.addEventListener('keydown',e=>{
 if(e.target.id==='msg'&&e.key==='Enter'&&!e.shiftKey&&!e.isComposing&&e.keyCode!==229){e.preventDefault();send(e.target.value)}
})
document.addEventListener('input',e=>{
 const {id,value}=e.target
 if(id==='msg'){
 current.draft=value
 e.target.style.height='auto';e.target.style.height=e.target.scrollHeight+'px'
 }else if(id==='ask')homeDraft=value
 else if(id==='extra'){
 extra=value;conflict=value.trim()?-1:0;chooseOne('conflict',String(conflict))
 }else if(['nick','fragment','met'].includes(id))editor[id]=value
})
paint(zero())
