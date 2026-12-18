const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
const git=require('node:child_process')
const root=path.resolve(__dirname,'..')
global.window=global
const d=require('../dialogue.js')
require('../mobile/story.js')
const {people,questions,reply}=Story
for(const [i,name] of ['林夏','阿哲','小满'].entries()){
 const by=String(i)
 assert.equal(people[by].name,name)
 for(const [j,m] of people[by].memories.entries()){
  assert.equal(reply({room:'solo',by,text:m.question}),d.memories[i][j])
 }
 for(const text of [...questions.solo,...questions.healing,...questions.group]){
  const line=reply({room:'solo',by,text})
  assert.ok(line.length>1&&line.length<=60,line)
  assert.doesNotMatch(line,/一起探索|可以试着|你愿意分享|你现在最|我听到了|先缓一缓|能具体说说/)
 }
}
for(const text of questions.group){
 const lines=d.group(text)
 for(let i=0;i<3;i++)assert.equal(reply({room:'group',by:String(i),text}),lines[i])
 assert.equal(new Set(lines).size,3)
 assert.notDeepEqual(d.group(text,1,text,lines),lines)
}
const q='你们是怎么放下我的？'
const first=d.group(q)
assert.match(first[1],/闹钟/)
const more=d.group('然后呢',1,q,first)
assert.match(more[1],/下班/)
assert.match(more[2],/两个/)
assert.match(d.solo(0,'你有新对象了吗'),/没/)
assert.doesNotMatch(d.group('我还没放下').join(''),/再见|保重/)
assert.match(d.solo(1,'吃了吗'),/吃/)
const plans=[/先跟你说|忙之前/,/导航/,/周六/]
for(const [i,topic] of questions.duo.entries()){
 assert.match(reply({room:'duo',by:'partner',topic,text:'我们能不能定个约定？',prev:'我还是委屈'}),plans[i])
}
assert.ok(d.score('我那会儿都没敢看你')>d.score('你可以试着表达你的需求。'))
// Compare the entire published document except the inline scripts, including CSS and images.
const strip=s=>s.replace(/<script>[\s\S]*?<\/script>/g,'<script></script>').replaceAll('\r\n','\n')
for(const name of ['问前任.html','问前任-手机端.html']){
 const baseline=git.execFileSync('git',['show','before-dialogue:'+name],{cwd:root,encoding:'utf8',maxBuffer:5000000})
 assert.ok(strip(baseline)===strip(fs.readFileSync(path.join(root,name),'utf8')),name)
}
console.log('Dialogue checks passed. Both HTML shells, images and styles are unchanged.')
