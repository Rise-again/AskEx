// Injected by the loopback server only. No provider credentials in this client.
;(()=>{
 'use strict'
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
  const round=history.filter(m=>m.by==='me').length
  const beats=[
   ['先说你的直觉，别替其他人说。','接第一个人的话，只补一个不同的小细节，或者直接不同意。','前面说过的答案跳过，换个角度。猜不到可以直接问小鱼。'],
   ['随口接话，能用几个字就别讲一段。','认真回小鱼真正问的那个点。不要换个说法重复上一个人。','可以跟前面的人搭一句，或者补一句还没聊到的。不做总结。'],
   ['直说自己的答案或反应，不要分析小鱼。','允许吐槽前面那句或承认不知道，不要同义改写。','说点前两个人都没提到的，给聊天留点余地。']
  ]
  const actors=cast.map(id=>{
   const p=get(id)
   const seat=replyTo.indexOf(id)
   const distinct=room==='group'&&replyTo.length>1&&seat>=0?beats[(round-1)%3][seat]:''
   const voice=p.custom?'说话风格为'+p.trait+'，不借用其他角色的故事。':voices[id]
   return {id,name:p.name,relation:room==='duo'&&!['partner','che'].includes(id)?'小鱼的前任':p.rel||p.trait,
    voice:voice+distinct+'没提供的往事别说成“你以前说过”。',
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
  if(!response.ok||!data?.replies?.length)throw Error(data?.error||'未收到有效回复')
  return data.replies
 }
 window.DeepTalk={allow,pack,generate,source,setup,footer,errorHTML}
})()
