'use strict'
const http = require('node:http')
const fs = require('node:fs')
const path = require('node:path')
const { complete, discover, ApiError } = require('./chat.cjs')
const root = path.resolve(__dirname, '..')
const pages = new Map([
 ['/', '问前任-手机端.html'], ['/mobile/', '问前任-手机端.html'], ['/desktop/', '问前任.html'],
 ['/compare', '问前任-两版对比.html'], ...['问前任.html','问前任-手机端.html','问前任-两版对比.html'].map(f=>['/'+f,f])
])
function fail(status,msg){ throw new ApiError(status,msg) }
async function readBody(req){
 const chunks=[]
 let size=0
 for await (const chunk of req){
  size+=chunk.length
  if(size>70000)fail(413,'这段对话太长，请缩短消息后重试')
  chunks.push(chunk)
 }
 try{return JSON.parse(Buffer.concat(chunks).toString('utf8'))}
 catch{fail(400,'请求格式有误')}
}
function createApp({key=process.env.DEEPSEEK_API_KEY?.trim(),model=process.env.DEEPSEEK_MODEL?.trim(),transport=fetch}={}){
 let session=key?{key,model}:null, active=0,checking=false
 const stamps=[]
 const srv=http.createServer(async(req,res)=>{
  const host='127.0.0.1:'+srv.address().port, origin='http://'+host
  const json=(code,obj)=>{res.writeHead(code,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(obj))}
  const redirect=location=>{res.writeHead(303,{Location:location});res.end()}
  const send=(html,type='text/html')=>{res.writeHead(200,{'Content-Type':type+'; charset=utf-8'});res.end(html)}
  res.setHeader('Cache-Control','no-store')
  res.setHeader('Referrer-Policy','no-referrer')
  res.setHeader('X-Content-Type-Options','nosniff')
  res.setHeader('Content-Security-Policy',"default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: 'self'; frame-src 'self'; frame-ancestors 'self'; base-uri 'none'; form-action 'none'; connect-src 'self'")
  try{
   if(req.headers.host!==host)fail(403,'仅限本机访问')
   let route
   try{route=decodeURIComponent(req.url.split('?')[0])}catch{fail(400,'链接有误')}
   if(req.method==='GET'){
    if(route==='/api/status')return json(200,{app:'wenqianren',configured:!!session,model:session?.model||null})
    if(route==='/setup')return send(fs.readFileSync(path.join(__dirname,'setup.html'),'utf8'))
    if(route==='/deepseek.js')return send(fs.readFileSync(path.join(__dirname,'client.js'),'utf8'),'application/javascript')
    const name=pages.get(route)
    if(!name)fail(404,'页面不存在')
    if(!session)return redirect('/setup?next='+encodeURIComponent(route))
    const html=fs.readFileSync(path.join(root,name),'utf8')
    return send(html.replace('<body>','<body><script src="/deepseek.js" data-turns="2"></script>'))
   }
   if(req.method!=='POST'||req.headers.origin!==origin||
      req.headers['content-type']?.split(';')[0]!=='application/json')fail(403,'请从本机应用发送请求')
   const data=await readBody(req)
   if(route==='/api/disconnect'){
    session=null
    return json(200,{ok:true})
   }
   if(route==='/api/key'){
    if(checking)fail(429,'正在验证，请稍等')
    const value=typeof data?.key==='string'?data.key.trim():''
    if(!/^[!-~]{12,256}$/.test(value))fail(400,'请输入完整的 DeepSeek API Key')
    checking=true
    try{
     const chosen=await discover(transport,value,model)
     session={key:value,model:chosen}
     return json(200,{model:chosen})
    }finally{checking=false}
   }
   if(route!=='/api/chat')fail(404,'接口不存在')
   if(!session)fail(401,'请先配置 DeepSeek API Key')
   const at=Date.now()
   while(stamps.length&&stamps[0]<at-60000)stamps.shift()
   if(active>=4||stamps.length>=30)fail(429,'请求太频繁，稍等片刻再试')
   active++;stamps.push(at)
   const controller=new AbortController()
   res.once('close',()=>controller.abort())
   const current=session
   try{
    current.model ||= await discover(transport,current.key,model)
    const result=await complete(transport,current,data,controller.signal)
    return json(200,{replies:result,model:current.model})
   }finally{active--}
  }catch(e){
   if(!res.destroyed&&!res.headersSent)json(e instanceof ApiError?e.status:500,{error:e instanceof ApiError?e.message:'本地服务出现错误，请重试'})
  }
 })
 return srv
}
if(require.main===module){
 const port=32179
 const server=createApp()
 server.on('error',e=>{console.error(e.code==='EADDRINUSE'?'端口已占用，请检查服务是否已经启动':'无法启动本地服务'); process.exitCode=1})
 server.listen(port,'127.0.0.1',()=>console.log('问前任 DeepSeek 版  http://127.0.0.1:'+port+'/  按 Ctrl+C 停止'))
}
module.exports={createApp}
