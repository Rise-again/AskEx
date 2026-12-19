// Injected by the loopback server only. No provider credentials in this client.
;(()=>{
 'use strict'
 // A running v1 process holds the API key only in memory. Keep it usable until restart.
 const legacy=document.currentScript?.dataset.turns!=='2'
 const voices={
  '0':'林夏，大学初恋，嘴硬，反应快，爱吐槽，真被戳中偶尔突然认真。别每句都损人。',
  '1':'阿哲，异地恋，讲话实在，有时慢半拍。常记得时间和细节，会承认自己的疏忽，不列条目。',
  '2':'小满，上一任，心细、柔和，也会说自己不高兴，怕尴尬会收半句。不写文艺金句。',
  partner:'小宇，小鱼现在的伴侣。像正在和对象解释的人，不要总站在第三方说话，不要一上来就许诺一大堆。',
  che:'阿澈，小宇的前任，知道小宇有时话说一半。直接、稍带调侃，不是来争输赢的。'
 }
 const approved=new WeakSet()
 const source='当前对话最近 28 条消息和参与角色的回忆会发给 DeepSeek。不会发送原始文件。'
 const setup='<a href="/setup" style="color:#bf425c;text-decoration:underline">DeepSeek 设置</a>'
 const footer=setup+' · AI 模拟对话'
 const errorHTML=msg=>'<div role="alert" style="text-align:center;padding:12px 8px;color:#93405b;font-size:13px;line-height:1.8">'+msg+'　<button type="button" data-retry style="font-weight:bold;color:#c7375d">重试</button>　'+setup+'</div>'
 function allow(cast,get){
  const fresh=cast.map(get).filter(p=>p.custom&&!approved.has(p))
  if(!fresh.length)return true
  if(!confirm('这次对话包含自建分身。'+source+'请确认内容已脱敏并有权分享。是否继续？'))return false
  fresh.forEach(p=>approved.add(p))
  return true
 }
 function pack({room,cast,replyTo,get,history,topic='',stage='',guide=false}){
  const actors=cast.map(id=>{
   const p=get(id)
   const pace=legacy?'平常一句。激动、意外、想挽留或急于解释时连发2至3条，同一个text用｜隔开。收尾、不想接、答不上或别人说过了就不回，text仅填静默'+id+'，别说不知道。':''
   const voice=p.custom?'说话风格为'+p.trait+'，不借用其他角色的故事。':voices[id]
   return {id,name:p.name,relation:room==='duo'&&!['partner','che'].includes(id)?'小鱼的前任':p.rel||p.trait,
    voice:voice+pace+'没提供的往事别说成“你以前说过”。',
    memories:(p.memories||[]).slice(0,3).map(m=>(Array.isArray(m)?m.slice(0,3):[m.date,m.title,m.text]).join(' · ').slice(0,340))}
  })
  const messages=history.slice(-28).map(m=>{
   if(m.moment)return {by:'memory',text:m.moment.title+' · '+m.moment.text}
   return {by:m.memory!==undefined?'memory':m.by,text:m.text}
  })
  return {room,cast:actors,replyTo,topic,stage,guide,history:messages}
 }
 async function generate(payload,signal){
  let response
  try{
   response=await fetch('/api/chat',{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify(payload),signal:signal?AbortSignal.any([signal,AbortSignal.timeout(57000)]):AbortSignal.timeout(57000)})
  }catch{throw Error('连接超时或本机服务已停止')}
  const data=await response.json().catch(()=>null)
  if(!response.ok||!Array.isArray(data?.replies))throw Error(data?.error||'未收到有效回复')
  if(!legacy)return data.replies
  return data.replies.flatMap(({by,text})=>text.split(/[｜|\n]+/).map(s=>s.trim())
   .filter(s=>s.replace(/[\s\p{P}]/gu,'')&&!/^(?:静默|沉默|不回复|已读(?:不回)?|正在输入|无回复)(?:new\d+|\d+|che|partner)?$/i.test(s.replace(/[\s\p{P}]/gu,'')))
   .slice(0,3).map(text=>({by,text}))).slice(0,6)
 }
 window.DeepTalk={allow,pack,generate,source,setup,footer,errorHTML}
})()
