'use strict'
const {createApp}=require('./server.cjs')
const {spawn}=require('node:child_process')
const port=32179,host='127.0.0.1',base='http://'+host+':'+port
function open(){
 console.log('手机端  '+base+'/mobile/\n桌面端  '+base+'/desktop/\n对比页  '+base+'/compare\n连接设置  '+base+'/setup')
 if(process.platform==='win32'){
  const proc=spawn('explorer.exe',[base+'/mobile/'],{stdio:'ignore',windowsHide:true})
  proc.on('error',()=>console.log('请在浏览器中打开以上地址'))
  proc.unref()
 }
}
const app=createApp()
app.on('error',async e=>{
 if(e.code==='EADDRINUSE'){
  try{
   const r=await fetch(base+'/api/status',{redirect:'error',signal:AbortSignal.timeout(2500)})
   if((await r.json())?.app==='wenqianren'){open();return}
  }catch{}
 }
 console.error('本机端口不可用，请检查 32179 端口')
 process.exitCode=1
})
app.listen(port,host,()=>{
 open()
 console.log('请保留此窗口，按 Ctrl+C 退出并清除本次输入的密钥。')
})
