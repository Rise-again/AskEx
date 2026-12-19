'use strict'

let avatarEditor=null
const avatarLabels=['蓝色','绿色','粉色']

function avatarFace(art,photo,online=false){
 const imported=typeof photo==='string'&&/^data:image\/jpeg;base64,[a-z0-9+/]+=*$/i.test(photo)
 return `<span class="av ${imported?'avatar-photo':art}${online?' online':''}" aria-hidden="true">${imported?`<img src="${esc(photo)}" alt="">`:''}</span>`
}
function avatarChoices(look,photo,cartoon,upload){
 return `<div class="appearance avatar-choices">${avatarLabels.map((name,i)=>B(cartoon,name,avatarFace('a'+(3+i)),!photo&&i===look?'on':'',i)).join('')}
 ${B(upload,'从相册导入头像',photo?avatarFace('',photo):`<span class="avatar-import">${I('Plus',22)}</span>`,photo?'on':'')}</div>`
}
function avatarRelease(){
 if(avatarEditor?.source)URL.revokeObjectURL(avatarEditor.source)
 avatarEditor=null
}
function avatarExit(){
 if(!avatarEditor)return
 const back=avatarEditor.back
 avatarRelease()
 back()
}
function avatarStart(look,photo,apply,back,choose=false){
 avatarRelease()
 avatarEditor={look,photo,apply,back,choose}
 if(choose)avatarChoose()
 else avatarUpload()
}
function avatarChoose(){
 const e=avatarEditor
 showSheet('avatar-choose','换头像',`${avatarChoices(e.look,e.photo,'avatar-cartoon','avatar-upload')}
 ${B('avatar-back','取消换头像','取消','cover-action')}`)
}
function avatarUpload(){
 showSheet('avatar-file','导入头像',`<input type="file" id="avatar-file" accept="image/*" hidden>
 ${B('avatar-file-pick','从相册选择图片',I('Upload',18)+'从相册选择图片','primary cover-primary')}
 ${B('avatar-back','取消换头像','取消','cover-action')}`)
 $('#avatar-file').click()
}
async function avatarRead(file){
 const e=avatarEditor
 if(!e||!file)return
 if(file.size>25*1024*1024){toast('请选择 25 MB 以内的图片');return}
 if(e.source)URL.revokeObjectURL(e.source)
 const url=URL.createObjectURL(file), photo=new Image()
 e.source=url;photo.src=url
 try{await photo.decode()}
 catch{if(avatarEditor===e&&e.source===url)toast('这张图片无法打开，请换一张图片');return}
 if(avatarEditor!==e||e.source!==url)return
 Object.assign(e,{photo,zoom:1,x:0,y:0})
 showSheet('avatar-crop','裁切头像',`
 <canvas class="cover-canvas avatar-canvas" id="avatar-canvas" width="256" height="256" tabindex="0" aria-label="圆形头像预览，拖动或按方向键调整位置"></canvas>
 <label class="cover-zoom">缩放<input id="avatar-zoom" type="range" min="100" max="250" value="100" aria-label="缩放头像"></label>
 <p class="cover-hint">拖动图片，圆形区域就是最终头像。</p>
 ${B('avatar-save','用作头像','用作头像','primary cover-primary')}
 ${B('avatar-upload','重新选图','重新选图','cover-action')}${B('avatar-back','取消裁切','取消','cover-action')}`)
 coverBindCrop(e,$('#avatar-canvas'),$('#avatar-zoom'))
}
function avatarConfirm(look,photo){
 const {apply,back}=avatarEditor
 avatarRelease()
 apply(look,photo)
 back()
}
function avatarHandle(action,value){
 switch(action){
 case 'avatar-cartoon':avatarConfirm(+value,'');break
 case 'avatar-upload':avatarUpload();break
 case 'avatar-file-pick':$('#avatar-file').click();break
 case 'avatar-back':avatarExit();break
 case 'avatar-save':avatarConfirm(avatarEditor.look,$('#avatar-canvas').toDataURL('image/jpeg',.88));break
 }
}
document.addEventListener('change',e=>{
 if(e.target.id!=='avatar-file')return
 const file=e.target.files[0]
 e.target.value=''
 avatarRead(file)
})
