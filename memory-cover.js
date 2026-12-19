'use strict'

const coverUrls=new Map()
const coverWidth=940, coverHeight=400
const coverFormat='image/jpeg'
let coverDb, coverEditor=null

function coverKey(id,m){
 if(m.coverId===undefined)m.coverId=m.xiaoshi?JSON.stringify([m.date,m.title,m.text]):P[id].memories.indexOf(m)
 return JSON.stringify([id,m.xiaoshi?'memory':'original',m.coverId])
}
async function coverDiscard(key){
 try{
  await coverTransaction('readwrite',store=>store.delete(key))
  coverUpdate(key,null)
  coverRefresh()
 }catch{
  // The memory has already been removed from the timeline.
 }
}
function coverDatabase(){
 return coverDb??=new Promise((resolve,reject)=>{
  const request=indexedDB.open('wenqianren.memory-covers',1)
  request.onupgradeneeded=()=>request.result.createObjectStore('covers',{keyPath:'key'})
  request.onsuccess=()=>resolve(request.result)
  request.onerror=()=>reject(request.error)
 })
}
async function coverTransaction(mode,operation){
 const db=await coverDatabase()
 return new Promise((resolve,reject)=>{
  const tx=db.transaction('covers',mode)
  const req=operation(tx.objectStore('covers'))
  tx.oncomplete=()=>resolve(req.result)
  tx.onabort=()=>reject(tx.error)
 })
}
function coverUpdate(key,blob){
 const previous=coverUrls.get(key)
 if(previous)URL.revokeObjectURL(previous)
 if(blob)coverUrls.set(key,URL.createObjectURL(blob))
 else coverUrls.delete(key)
}
function coverRefresh(){
 document.querySelectorAll('[data-cover-image]').forEach(img=>{
  const url=coverUrls.get(img.dataset.coverImage)
  if(url)img.src=url
  else img.removeAttribute('src')
  img.hidden=!url
  img.parentElement.classList.toggle('has-cover',!!url)
 })
 document.querySelectorAll('[data-cover-controls]').forEach(box=>{
  const button=box.querySelector('button')
  const label=coverUrls.has(box.dataset.coverControls)?'更换封面':'添加封面'
  button.textContent=label
  button.setAttribute('aria-label',label)
  if(button.hasAttribute('title'))button.title=label
 })
}
async function coverLoad(){
 try{
  const records=await coverTransaction('readonly',store=>store.getAll())
  records.forEach(record=>coverUpdate(record.key,new Blob([record.bytes],{type:coverFormat})))
  coverRefresh()
 }catch{
  // The existing timeline remains usable where browser storage is unavailable.
 }
}
function coverPicture(id,m,frame,placeholder,style=''){
 const key=coverKey(id,m)
 const url=coverUrls.get(key)
 return `<span class="${frame} memory-cover${url?' has-cover':''}"${style?' style="'+style+'"':''}>
 ${placeholder}<img data-cover-image="${esc(key)}" alt="回忆封面"${url?' src="'+esc(url)+'"':' hidden'}></span>`
}
function coverControls(id,i){
 const key=coverKey(id,P[id].memories[i])
 const label=coverUrls.has(key)?'更换封面':'添加封面'
 return `<div class="cover-controls" data-cover-controls="${esc(key)}">${B('cover-edit',label,label,'cover-action',i)}</div>`
}
function coverReset(){
 if(coverEditor?.source)URL.revokeObjectURL(coverEditor.source)
 coverEditor=null
}
function coverBack(){
 const {id,i}=coverEditor
 coverReset()
 coverShowMemory(id,i)
}
function coverMenu(id,i){
 coverReset()
 const m=P[id].memories[i]
 const key=coverKey(id,m)
 const existing=coverUrls.has(key)
 coverEditor={id,i,key}
 showSheet('cover-menu',existing?'更换封面':'添加封面',`
 <input type="file" id="cover-file" accept="image/*" hidden>
 ${B('cover-pick','从相册导入',I('Upload',18)+'从相册导入','primary cover-primary')}
 <button type="button" class="cover-ai" disabled aria-label="AI 生成，待接入">${I('Sparkles',17)}<span>AI 生成</span><small>待接入</small></button>
 ${existing?B('cover-remove','移除封面','移除封面','cover-action cover-danger'):''}
 ${B('cover-back','返回回忆','返回回忆','cover-action')}`)
}
async function coverPick(file){
 if(!file||!coverEditor)return
 if(file.size>25*1024*1024){toast('请选择 25 MB 以内的图片');return}
 const editor=coverEditor
 if(editor.source)URL.revokeObjectURL(editor.source)
 const source=URL.createObjectURL(file)
 editor.source=source
 const photo=new Image()
 photo.src=source
 try{await photo.decode()}
 catch{
  if(coverEditor===editor&&editor.source===source)toast('这张图片无法打开，可以换一张 JPG、PNG 或 WebP。')
  return
 }
 if(coverEditor!==editor||editor.source!==source)return
 Object.assign(editor,{photo,zoom:1,x:0,y:0})
 showSheet('cover-crop','预览裁切',`
 <canvas class="cover-canvas" id="cover-canvas" width="${coverWidth}" height="${coverHeight}" tabindex="0" aria-label="裁切预览，拖动或按方向键调整照片位置"></canvas>
 <label class="cover-zoom">缩放<input id="cover-zoom" type="range" min="100" max="250" value="100" aria-label="缩放封面"></label>
 <p class="cover-hint">拖动图片调整显示位置。</p>
 ${B('cover-save','用作封面','用作封面','primary cover-primary')}
 ${B('cover-repick','重新选择图片','重新选择图片','cover-action')}${B('cover-back','取消裁切','取消','cover-action')}`)
 coverBindCrop(editor)
}
function paintCroppedPhoto(canvas,e){
 const {width:coverWidth,height:coverHeight}=canvas
 const w=e.photo.naturalWidth,h=e.photo.naturalHeight
 const scale=Math.max(coverWidth/w,coverHeight/h)*e.zoom
 const dw=w*scale,dh=h*scale
 const maxX=Math.max(0,(dw-coverWidth)/2),maxY=Math.max(0,(dh-coverHeight)/2)
 e.x=Math.min(maxX,Math.max(-maxX,e.x))
 e.y=Math.min(maxY,Math.max(-maxY,e.y))
 const ctx=canvas.getContext('2d')
 ctx.fillStyle='#fffaf8'
 ctx.fillRect(0,0,coverWidth,coverHeight)
 ctx.drawImage(e.photo,(coverWidth-dw)/2+e.x,(coverHeight-dh)/2+e.y,dw,dh)
}
function coverBindCrop(editor,canvas=$('#cover-canvas'),slider=$('#cover-zoom')){
 const paint=()=>paintCroppedPhoto(canvas,editor)
 slider.oninput=e=>{editor.zoom=+e.target.value/100;paint()}
 let drag
 canvas.onpointerdown=e=>{
  if(e.button!==0||drag)return
  drag={id:e.pointerId,x:e.clientX,y:e.clientY}
  canvas.setPointerCapture(e.pointerId)
 }
 canvas.onpointermove=e=>{
  if(!drag||drag.id!==e.pointerId)return
  const bounds=canvas.getBoundingClientRect()
  editor.x+=(e.clientX-drag.x)*canvas.width/bounds.width
  editor.y+=(e.clientY-drag.y)*canvas.height/bounds.height
  drag.x=e.clientX;drag.y=e.clientY
  paint()
 }
 canvas.onlostpointercapture=()=>{drag=null}
 canvas.onkeydown=e=>{
  const moves={ArrowLeft:[-18,0],ArrowRight:[18,0],ArrowUp:[0,-18],ArrowDown:[0,18]}
  const move=moves[e.key]
  if(!move)return
  e.preventDefault()
  editor.x+=move[0];editor.y+=move[1]
  paint()
 }
 paint()
}
async function coverCommit(remove=false){
 const editor=coverEditor
 if(!editor||editor.busy)return
 editor.busy=true
 const button=$(`[data-act="${remove?'cover-remove-confirm':'cover-save'}"]`)
 button.disabled=true
 try{
  const blob=remove?null:await new Promise(resolve=>$('#cover-canvas').toBlob(resolve,coverFormat,.88))
  if(!remove&&!blob)throw new Error('Could not encode cover')
  const bytes=blob?await blob.arrayBuffer():null
  await coverTransaction('readwrite',store=>remove?store.delete(editor.key):store.put({key:editor.key,bytes}))
  coverUpdate(editor.key,blob)
  coverRefresh()
  if(coverEditor===editor){
   coverBack()
   toast(remove?'封面已移除':'封面已保存')
  }
 }catch{
  if(coverEditor===editor){
   button.disabled=false
   editor.busy=false
   toast('这次未能保存封面，请检查浏览器存储后重试。')
  }
 }
}
function coverHandle(action,value){
 switch(action){
  case 'cover-edit':coverMenu(memoryId,+value);break
  case 'cover-pick':$('#cover-file').click();break
  case 'cover-repick':coverMenu(coverEditor.id,coverEditor.i);$('#cover-file').click();break
  case 'cover-back':coverBack();break
  case 'cover-save':coverCommit();break
  case 'cover-remove':
   showSheet('cover-remove','移除这张封面？',`
   ${B('cover-remove-confirm','确认移除','确认移除','primary cover-primary')}
   ${B('cover-back','取消移除','取消','cover-action')}`);break
  case 'cover-remove-confirm':coverCommit(true);break
 }
}
document.addEventListener('change',e=>{
 if(e.target.id==='cover-file'){
  const file=e.target.files[0]
  e.target.value=''
  coverPick(file)
 }
})
