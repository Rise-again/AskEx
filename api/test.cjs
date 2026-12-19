'use strict'
const {test}=require('node:test')
const assert=require('node:assert/strict')
const {createApp}=require('./server.cjs')
const {once}=require('node:events')
const {randomUUID}=require('node:crypto')
const key=randomUUID()
const user='你还记得那天吗？'
const single={room:'solo',cast:[{id:'1',name:'阿哲',relation:'异地恋',voice:'理性',memories:['雨夜']}],replyTo:['1'],history:[{by:'me',text:user}]}
function completion(lines){
 return Response.json({choices:[{finish_reason:'stop',message:{content:JSON.stringify({replies:lines})}}]})
}
async function serve(t,fn){
 const server=createApp({key:'',model:'',transport:fn})
 server.listen(0,'127.0.0.1')
 await once(server,'listening')
 t.after(()=>server.close())
 const url='http://127.0.0.1:'+server.address().port
 const post=(path,body,origin=url)=>fetch(url+'/api/'+path,{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify(body)})
 return {url,post}
}
test('setup, same origin, whitelist, no credential exposure, disconnect',async t=>{
 let sent=0
 const {url,post}=await serve(t,async(endpoint,opts)=>{
  assert.equal(opts.headers.Authorization,'Bearer '+key)
  if(endpoint.endsWith('/models'))return Response.json({data:[{id:'deepseek-flash'}]})
  assert.equal(endpoint,'https://api.deepseek.com/chat/completions')
  const body=JSON.parse(opts.body)
  assert.equal(body.model,'deepseek-flash')
  assert.ok(!opts.body.includes(key))
  assert.equal(JSON.parse(body.messages[1].content).history[0].text,user)
  sent++
  return completion([{id:'1',text:'你在听雨，我在听你嗑瓜子'}])
 })
 assert.match((await fetch(url+'/')).url,/setup/)
 assert.equal((await post('chat',single)).status,401)
 assert.equal((await post('key',{key},'https://other.example')).status,403)
 assert.equal((await post('key',{key})).status,200)
 for(const p of ['/api/status','/','/desktop/','/compare','/setup','/deepseek.js']){
  const r=await fetch(url+p)
  assert.equal(r.status,200)
  assert.ok(!(await r.text()).includes(key))
 }
 for(const p of ['/.env','/.git/config','/api/server.cjs','/voice/train.cjs'])assert.equal((await fetch(url+p)).status,404)
 assert.equal((await post('chat',{...single,replyTo:['partner']})).status,400)
 assert.equal((await post('chat',single)).status,200)
 assert.equal(sent,1)
 assert.equal((await post('disconnect',{})).status,200)
 assert.equal((await post('chat',single)).status,401)
})
test('reject repeats and incorrect speaker IDs, preserve speaking order and stop after one retry',async t=>{
 let calls=0
 const {post}=await serve(t,async url=>{
  if(url.endsWith('/models'))return Response.json({data:[{id:'deepseek-v4-flash'}]})
  calls++
  if(calls===1)return completion([{id:'1',text:'刚下地铁。'}])
  if(calls===2)return completion([{id:'1',text:'刚看见'}])
  if(calls===3)return completion([{id:'2',text:'我也记得'},{id:'1',text:'嗯，记得'}])
  return completion([{id:'me',text:'错了'}])
 })
 await post('key',{key})
 const data={...single,history:[{by:'1',text:'刚下地铁。'},...single.history]}
 assert.equal((await (await post('chat',data)).json()).replies[0].text,'刚看见')
 assert.equal(calls,2)
 const group={...single,room:'group',cast:[...single.cast,{...single.cast[0],id:'2'}],replyTo:['1','2']}
 assert.deepEqual((await (await post('chat',group)).json()).replies.map(x=>x.by),['2','1'])
 assert.equal((await post('chat',single)).status,502)
 assert.equal(calls,5)
})
test('zero, one and multiple messages from eligible speakers',async t=>{
 let calls=0
 const turns=[
  [],
  [{id:'1',text:'（已读）'},{id:'2',text:'……'}],
  [{id:'2',text:'嗯，你先说'}],
  [{id:'2',text:'等下'},{id:'2',text:'你真要去啊'},{id:'1',text:'几点的车？'},{id:'2',text:'我还以为你逗我呢'}],
  [{id:'2',text:'越过指定回复人'}],
  [{id:'1',text:'嗯'}]
 ]
 const {post}=await serve(t,async url=>{
  if(url.endsWith('/models'))return Response.json({data:[{id:'deepseek-flash'}]})
  return completion(turns[calls++])
 })
 await post('key',{key})
 const group={...single,room:'group',cast:[...single.cast,{...single.cast[0],id:'2'}],replyTo:['1','2']}
 for(const ids of [[],[],['2'],['2','2','1','2']]){
  const r=await post('chat',group)
  assert.equal(r.status,200)
  assert.deepEqual((await r.json()).replies.map(x=>x.by),ids)
 }
 assert.equal(calls,4)
 assert.equal((await (await post('chat',{...group,replyTo:['1']})).json()).replies[0].text,'嗯')
 assert.equal(calls,6)
})
test('long bursts survive API validation and both browser protocols without truncation',async t=>{
 const lines=Array.from({length:14},(_,n)=>({id:'1',text:'第'+(n+1)+'条消息'}))
 const expected=lines.map(({id,text})=>({by:id,text}))
 const {post}=await serve(t,async url=>url.endsWith('/models')
  ?Response.json({data:[{id:'deepseek-flash'}]}):completion(lines))
 await post('key',{key})
 const r=await post('chat',single)
 assert.equal(r.status,200)
 const result=await r.json()
 assert.deepEqual(result.replies,expected)
 const source=require('node:fs').readFileSync(require.resolve('./client.js'),'utf8')
 for(const legacy of [true,false]){
  const window={}
  const response=legacy?{replies:[{by:'1',text:lines.map(x=>x.text).join('｜')}]}:result
  require('node:vm').runInNewContext(source,{window,document:{currentScript:{dataset:legacy?{}:{turns:'2'}}},AbortSignal,fetch:async()=>Response.json(response)})
  const replies=await window.DeepTalk.generate(single)
  assert.deepEqual(JSON.parse(JSON.stringify(replies)),expected)
 }
 const offline=require('../dialogue.js').offlineTurn([{by:'1',text:'等一下。刚才说快了。那天我也去了。就在你后面。没敢叫你。'}],'我想你了',[])
 assert.equal(offline.length,5)
})
test('no reply on a clear request for space, no permanent mute',()=>{
 const d=require('../dialogue.js')
 const names=id=>({name:['林夏','阿哲','小满'][id]})
 assert.equal(d.addressee('林夏，你还记得吗？',['0','1','2'],names),'0')
 assert.equal(d.addressee('林夏，阿哲，你们觉得呢？',['0','1','2'],names),undefined)
 assert.equal(d.addressee('林夏说的你们同意吗？',['0','1','2'],names),undefined)
 assert.equal(d.quiet('我先去忙了，不用回我了。'),true)
 assert.equal(d.quiet('你为什么不回我？'),false)
 assert.equal(d.quiet('我想死，别回我了'),false)
 const history=[{by:'1',text:'好，晚安'}]
 assert.equal(d.quiet('晚安！',history),true)
 assert.equal(d.quiet('你还在吗？',history),false)
 assert.equal(d.quiet('嗯',[{by:'0',text:'那我先去上课了'}]),true)
 assert.equal(d.quiet('嗯',[{by:'0',text:'真想听我说吗？'}]),false)
 const lines=d.offlineTurn([{by:'1',text:'我也想你。刚刚差点就给你打电话了'}],'我想你了',history)
 assert.deepEqual(lines.map(m=>m.by),['1','1'])
})
test('interrupting a burst discards unsent messages',async()=>{
 const d=require('../dialogue.js')
 const received=[]
 await new Promise((resolve,reject)=>{
  const controller=d.deliver({
   load:()=>[{by:'1',text:'等下'},{by:'1',text:'第二句'}],
   push:m=>{received.push(m.text);controller.abort();setTimeout(resolve,600)},
   fail:reject
  })
 })
 assert.deepEqual(received,['等下'])
})
test('provider auth and billing failures do not fall back to scripted replies',async t=>{
 const {post}=await serve(t,async(url,opts)=>url.endsWith('/models')?Response.json({data:[{id:'deepseek-flash'}]}):new Response(opts.headers.Authorization,{status:402}))
 await post('key',{key})
 const r=await post('chat',single)
 assert.equal(r.status,402)
 const error=await r.text()
 assert.ok(!error.includes(key))
 assert.match(error,/余额/)
})
