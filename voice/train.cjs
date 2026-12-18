/* Offline training. Input: the pinned LoveConflict jsonl. Output: only coefficients. */
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto')
const target=path.resolve(__dirname,'../dialogue.js')
const raw=fs.readFileSync(process.argv[2])
const hash=crypto.createHash('sha256').update(raw).digest('hex')
if(hash!=='cc876591060b8a58e7f17f30e481a64ef15f3724c86ce0d98a4feec0966e5f31')throw Error('Unexpected corpus checksum')
const records=raw.toString().trim().split(/\r?\n/).map(s=>JSON.parse(s))
const model=require(target)
const sceneLines=records.map(record=>record.examples.flatMap(s=>
 [...s.matchAll(/[“‘「"'《]([^”’」"'》\n]{2,90})[”’」"'》]/gu)].map(m=>m[1].trim())
).filter(s=>s.length<=40 && !/方说|甲方|乙方|双方|[A-Za-z0-9]|威胁|蠢|滚|废物|去死|没用的东西|傻[逼比]/.test(s)))
// Keep all turns in each source scenario in the same fold.
const pairs=[
 ['在 刚洗完头','我在的。你今天想从哪个话题开始聊起呢？'],
 ['你还真信了啊','你希望对方如何回应你的感受？'],
 ['别发了 你明天上班呢','先给自己一点空间，等情绪稳定以后再做决定。'],
 ['我说挂了你还真挂啊','试着告诉伴侣你没有表达出来的真实需求。'],
 ['我也想啊 但算了吧','怀念过去和重新开始，是两件不同的事。'],
 ['嗯 那天是我说重了','你可以先表达歉意，再考虑修复关系。'],
 ['几点，我去接你','你可以给彼此一个具体的时间。'],
 ['有啊 偶尔吧','记忆本身也是一种珍贵的陪伴。'],
 ['我当时没敢说','可以试着把那句话补充完整。'],
 ['都行 你点吧','好好沟通，一起寻找彼此都能接受的方案。'],
 ['这你都记得','当你再次回忆起这个瞬间，有怎样的感受？'],
 ['还气呢？','能具体说说刚刚发生了什么吗？'],
 ['我真不想跟你吵','我们可以先梳理一下各自的想法。'],
 ['行 下楼吧','现在的你，有没有比过去更懂自己一点？'],
 ['哎我就嘴欠','你愿意承认这一点，已经很不容易了。'],
 ['我想你了，没别的','想念很正常，允许自己有这样的情绪。'],
 ['好好好我错了','谢谢你愿意把这些告诉我。'],
 ['你那句哦我能琢磨半宿','先分清楚事实和猜测，再进行有效沟通。'],
 ['那你倒是说呀','可以试着把你的需求告诉对方吗？'],
 ['成，你先吃','不用着急，我们可以慢慢来。']
]
// Older coaching-style replies from this project's baseline plus new counterexamples.
const legacy=[
 '你现在更想让我听你讲完，还是一起想办法？','过去的就让它过去吧，给自己一点时间。',
 '我也想听听你那边的故事。说不定当时我们都误会了你。','不如直接讲，那天你最想听到什么？',
 '不必逼自己马上忘记。今天先为自己留一点时间，好吗？','你可以先从最想说、又一直没说出口的那句开始。',
 '你会怕说出来以后，对方只是照着做。可愿意照着做，也很珍贵呀。','好好道过别的人，也可以只是偶尔想起。',
 '挑一句你觉得合适的，留给下一次真正需要开口的时候。','感谢你分享这段经历。',
 '当你需要的时候，我会一直在这里。','先缓一缓，喝口水。我们可以只聊眼下最难熬的那一件事。',
 '你愿意慢慢说就慢慢说，暂时说不出来也没关系。','想被惦记很正常呀。最近是哪一刻，让你觉得自己没那么重要了？',
 '有些想念像海浪，来一阵就退一点。你今天是被什么勾起回忆了？','我们先不急着下结论。你现在心里最舍不得的是什么？',
 '如果把那个瞬间放慢一点，你最希望对方怎么回应？','我在听呀。你可以慢慢说，哪一刻最让你舍不得？',
 '现在的你，有没有比那时多懂自己一点？','说说你的想法，我们一起探索。',
 '过几天再聊聊实际感受，哪条不合适就一起调整。','听起来你真的很难过。',
 '你可以先讲自己那一刻的感受。','我们先分清楚，你想念的是当时的陪伴，还是那时的自己？',
 '要是你最好的朋友碰到同样的事，你想对朋友说什么？','你最希望小宇听明白的那句话，再说一遍吧。',
 '挑出当时最想让对方知道的一件事，十几个字就够了。','接下来的路，各自慢慢走吧。',
 '可以试试先不联系。等你们都能接受对方开始新生活，再商量边界。','不舒服的时候，也可以温柔地告诉对方你的需要。'
]
const used=new Set(),train=[],test=[]
function add(s,y,i){
 const key=s.replace(/[\s\p{P}]/gu,'')
 if(!key||used.has(key))return
 used.add(key)
 ;(i%5===0?test:train).push({x:model.features(s),y})
}
sceneLines.forEach((lines,i)=>lines.forEach(s=>add(s,1,i)))
const publicCount=used.size
pairs.forEach(([good,bad],i)=>{add(good,1,i);add(bad,0,i)})
legacy.forEach((s,i)=>add(s,0,i))
const w=train[0].x.map(()=>0)
const size=[0,1].map(y=>train.filter(t=>t.y===y).length)
function prob(x){return 1/(1+Math.exp(-x.reduce((s,a,i)=>s+a*w[i],0)))}
for(let epoch=0;epoch<1200;epoch++){
 const g=w.map((v,i)=>i?v*.012:0)
 for (const {x,y} of train){
  const error=(prob(x)-y)*.5/size[y]
  x.forEach((v,i)=>g[i]+=v*error)
 }
 g.forEach((v,i)=>w[i]-=.28*v)
}
const report={scenes:records.length,publicCount,training:size,heldout:[0,1].map(y=>{
 const rows=test.filter(t=>t.y===y)
 return {class:y,count:rows.length,correct:rows.filter(t=>Number(prob(t.x)>=.5)===y).length}
})}
console.log(report)
const code=fs.readFileSync(target,'utf8')
if(!/const weights = \[[^\]]*\]/.test(code))throw Error('Missing inline weights')
fs.writeFileSync(target,code.replace(/const weights = \[[^\]]*\]/,'const weights = '+JSON.stringify(w.map(v=>+v.toFixed(6)))))
