// 手机端的虚构人物与故事。复用第一版的本地对话脚本。
;(() => {
  'use strict'

  const people = {
    '0': {
      name: '林夏', rel: '大学初恋', trait: '毒舌派', art: '0',
      memories: [
        {
          date: '2020.09', title: '丢了的学生证', photo: 0,
          text: '开学头一天，我把学生证落在食堂。林夏追了我半个校园，见面第一句就问我，走这么快是要去上哪节课。',
          question: '那天你怎么一眼就认出我了？',
          reply: '你书包上挂了只跟书包差不多大的熊。全校能找出第二个吗？'
        },
        {
          date: '2021.06', title: '图书馆的雨夜', photo: 1,
          text: '图书馆快闭馆了，雨还没停。我揣了两把伞去接林夏，明明多绕了半个学校，见了面还是说顺路。',
          question: '那天我说顺路，你信了吗？',
          reply: '你宿舍在反方向，我又不傻。倒是那两把伞，我还以为我们能挤一把呢。'
        },
        {
          date: '2023.06', title: '毕业那天', photo: 2,
          text: '毕业那天，林夏替我把行李箱推到校门口。车来了，我还在等一句挽留，最后只听见一句“到了说一声”。',
          question: '那天你还有什么没说完？',
          reply: '“下次见面能不能现在就定？”我在校门口练了三遍，开口就剩一句报平安了。'
        }
      ]
    },
    '1': {
      name: '阿哲', rel: '异地恋', trait: '理性派', art: '1',
      memories: [
        {
          date: '2023.10', title: '第一张车票', photo: 3,
          text: '第一次去车站接阿哲，火车晚点两小时。我们匆匆吃了一碗面，又回到刚刚见面的地方挥手告别。',
          question: '坐四小时的车来吃一碗面，值得吗？',
          reply: '回去路上我算过，来回八小时，见了四十分钟。算完我就买了下一周的票。'
        },
        {
          date: '2024.01', title: '周五晚九点', photo: 4,
          text: '我把手机靠在水杯上，朝着窗外。阿哲那边也在下雨，我们开着视频听了好一会儿，谁都没挂。',
          question: '你还记得那晚我们聊了什么吗？',
          reply: '就两句。“你那边也下雨了？”“嗯。”后来我发现，隔这么远也可以一起发呆。'
        },
        {
          date: '2024.08', title: '五分钟的电话', photo: 5,
          text: '我翻到八月的通话记录。曾经一聊就是一小时，后来最长的那通只有五分钟，连道晚安都变得匆忙。',
          question: '那阵子你真的每天都很忙吗？',
          reply: '有几晚其实不忙。我怕一接通又聊到下次什么时候见，那时我连自己在哪座城都定不下来。'
        }
      ]
    },
    '2': {
      name: '小满', rel: '上一任', trait: '温柔派', art: '2',
      memories: [
        {
          date: '2025.03', title: '口袋里的太阳', photo: 6,
          text: '第一次野餐，风把餐布吹得乱飞。我掏出两只橘子压住布角，小满笑着说，我在口袋里藏了两个小太阳。',
          question: '那天你是什么时候心动的？',
          reply: '你剥好两只橘子，每只都尝了一瓣，然后把甜的那只递给我。你以为我没看见吧。'
        },
        {
          date: '2025.09', title: '海边的日落', photo: 7,
          text: '赶到海边时，太阳已经落下去了。我把一只橘子举到小满眼前，说给你补一个。录音里全是风和笑声。',
          question: '还记得那段海浪声吗？',
          reply: '记得呀。录了整整一分钟，前面全是浪，最后两秒是我们在笑。我最喜欢那两秒。'
        },
        {
          date: '2026.04', title: '最后一个路口', photo: 8,
          text: '最后一次散步，我们在路口停住。我看着红灯亮了三回，才把手从小满的口袋里抽出来，说了声再见。',
          question: '如果回到那个路口，可以好好告别吗？',
          reply: '当然可以。谢谢你陪我多等了三次绿灯。这一次，想说的话我们都慢慢说完。'
        }
      ]
    },
    me: { name: '小鱼', rel: '我', trait: '我', art: 'me', memories: [] },
    partner: { name: '小宇', rel: '我的现任', trait: '我的现任', art: 'partner', memories: [] },
    che: { name: '阿澈', rel: '小宇的前任', trait: '小宇的前任', art: 'che', memories: [] }
  }

  const questions = {
    group: [
      '跟我谈恋爱，最累的是什么？', '我适合什么样的人？', '你们是怎么放下我的？',
      '我有那么难懂吗？', '你们还记得我什么？', '我总说没事，你们真的信吗？',
      '吵架后谁该先低头？', '我是不是太缺安全感了？', '下一段恋爱，我能怎么改？'
    ],
    solo: [
      '你还记得我什么？', '我们是怎么走散的？', '当时为什么喜欢我？',
      '你最近好吗？', '我那时可以怎么做？', '如果再来一次呢？'
    ],
    healing: [
      '我还是很想你', '还想联系前任怎么办？', '我想好好告别',
      '分手后还能做朋友吗？', '我能从这段关系里学到什么？', '我想走出来'
    ],
    duo: [
      '小宇，你总是隔好久才回消息。', '约会又迟到了，我在门口等了半小时。', '你又忘了我们的纪念日。'
    ]
  }

  const movingOn = [
    '以前进食堂总顺手拿两双筷子。有天拿了一双，吃完才发现自己没再拿错。',
    '我把周五晚九点的闹钟改成了跑步提醒。跑到第七周，终于没再中途掏手机。',
    '后来又去看了一次海。那天日落很好看，我拍了张照片，留给了自己。'
  ]

  // 自建分身仅引用本次输入，避免借用预设人物的经历。
  const customLines = [
    [/最累|难懂|没事/, '你不高兴就说嘛，我猜错了还得再猜一轮。', '我最怕听到“随便”。我不知道你是都可以，还是已经失望了。', '有时候我想靠近一点，又怕你说想安静是真的。'],
    [/适合|什么样的人/, '找个敢多问一句的人。你也别再让人猜了。', '找个愿意和你把计划说清楚的人，你会安心很多。', '你能自在地说“我今天想被照顾一下”的那个人。'],
    [/怎么放下|走出来/, '手痒想发消息，我就先出门走一圈。回来再决定。', '我把以前一起做的事，挑了一件自己去试。第一次挺难，第二次就容易些了。', '想起来就让自己想一会儿，然后慢慢去过今天。'],
    [/朋友/, '真能听对方聊新生活，再试着做朋友吧。', '可以先留点距离，过阵子再看看彼此的期待。', '如果还会难过，晚一点再做朋友也来得及。'],
    [/告别|再见/, '这回咱俩都别嘴硬了。谢谢你，照顾好自己。', '谢谢你愿意好好说完。接下来的路，各自慢慢走吧。', '很开心能陪你走过一段。这次我们好好说再见。'],
    [/联系|想你/, '先把那句话写在这儿，今晚别急着发。', '你现在想要一个答复，还是想把心里话说完？', '想念的时候，你可以先在这里把那句话说给我听。'],
    [/走散|分开|分手/, '有些话我们都等着对方先说，结果谁也没说。', '我们对以后有不同的想法，却一直没坐下来细聊。', '也许有一阵子，我们都太怕让对方失望了。'],
    [/喜欢我|心动/, '你认真听人说话的样子，挺让人心动的。', '和你聊小事也觉得有意思，这点很难得。', '你会记得我随口说过的小事。被记住的感觉很温暖。'],
    [/最近好吗|还好吗/, '还行。倒是你，最近过得怎么样？', '慢慢有自己的节奏了。你最近怎么样？', '还好呀。最近有没有什么小事让你开心？'],
    [/安全感|不安/, '想要一句肯定就开口问，不丢人。', '试着找到最近一次不安的时刻，看看你当时最需要什么。', '想被惦记很正常。最近是什么时候让你觉得孤单了？'],
    [/吵架|低头/, '想和好就先说，别把冷战熬成比赛。', '谁先平静下来，谁就提议约个时间把话说完。', '你可以先说“我还在难过，但我想听你讲”。'],
    [/下一段|学到|怎么改|怎么做|来一次/, '先把“随便”换成你真正想要的那句话。', '下次试着先说感受，再提一个具体的请求。', '不舒服的时候，也可以温柔地告诉对方你的需要。']
  ]

  function customReply(person, text, turn) {
    const tone = [0, 1, 2].includes(person.tone) ? person.tone : 2
    const memory = person.memories?.[turn % person.memories.length]
    if (/记得|回忆|那天|以前/.test(text) && memory?.text) {
      const snippet = memory.text.slice(0, 38)
      return ['记得呀。', '我想起了这一段。', '我还记得呢。'][tone] + '「' + snippet + '」你那时在想什么？'
    }
    const line = customLines.find(([pattern]) => pattern.test(text))
    if (line) return line[tone + 1]
    return [
      ['那你当时最想说的那句话是什么？', '能挑一个具体的瞬间说说吗？', '我在听。你可以慢慢说。'],
      ['说真的，你想听我怎么回答？', '现在回头看，你最想弄懂哪一点？', '那时你希望我知道什么呢？']
    ][turn % 2][tone]
  }

  function reply({ room, by, text = '', turn = 0, prev = '', topic = '' }) {
    const person = people[by]
    const prompt = text.trim().replace(/^@\S+\s+/, '')
    if (room === 'duo') {
      const idx = by === 'partner' ? 0 : by === 'che' ? 2 : 1
      // 话题优先保留最初的冲突，避免被中途的一句情绪表达覆盖。
      const context = prompt === topic ? '' : topic || prev
      const line = window.Scripted.duo(prompt, turn, context)[idx]
      if (idx === 1 && String(by) !== '0' && /以前我也说过|我作证|这句我熟/.test(line)) {
        if (/迟到|约会|等了/.test(prompt)) return '等在门口最难受的是不知道还得等多久。小宇，能给个准一点的时间吗？'
        if (/纪念日|生日/.test(prompt)) return '你在意的是小宇有没有把这个日子放在心上。可以直接把这句话告诉小宇。'
        return '你想要的可能只是一句“我在忙，忙完来找你”。小宇，这个能做到吗？'
      }
      return line
    }
    if (room === 'solo') {
      const memory = person?.memories?.find(item => item.question === prompt)
      if (memory?.reply) return memory.reply
    }
    if (person?.custom) return customReply(person, prompt, turn)
    const i = Number(by)
    if (!movingOn[i]) return '你想从哪件事聊起？'
    if (/怎么放下|怎么走出来/.test(prompt)) return movingOn[i]
    if (/你们?还记得我什么/.test(prompt)) return window.Scripted.group('以前的回忆')[i]
    if (/想走出来/.test(prompt)) return ['先别翻旧记录了。今晚去吃点自己真正想吃的吧。', '把原本留给通话的时间空出来，试试一件你一直想做的事。', '不必逼自己马上忘记。今天先为自己留一点时间，好吗？'][i]
    return room === 'solo' ? window.Scripted.solo(i, prompt, turn, prev) : window.Scripted.group(prompt, turn, prev)[i]
  }

  const sample = `2024-05-11 19:20 我：楼下的唱片店还开着吗？
2024-05-11 19:21 南风：开着。我买了你说的那张蓝色封面的唱片。
2024-08-28 22:16 我：你今天怎么这么晚才到家？
2024-08-28 22:19 南风：末班车上睡过站了。醒来第一件事就是想给你打电话。
2025-02-02 17:41 我：搬家翻到了那张唱片。
2025-02-02 17:48 南风：留着吧。那段日子很开心，真的。`

  // 接受「日期 时间 昵称：正文」，以及 QQ 导出中时间昵称和正文分行的写法。
  function parse(raw) {
    if (typeof raw !== 'string' || /[\0\uFFFD]/.test(raw)) return null
    const records = []
    let name = '', date = '', pending = ''
    for (const row of raw.split(/\r?\n/)) {
      let line = row.trim()
      if (!line) continue
      const stamp = line.match(/^\[?(?:(\d{4})[-/.年](\d{1,2})[-/.月]\d{1,2}日?\s*)?(\d{1,2}:\d{2}(?::\d{2})?)\]?\s*/)
      if (stamp) {
        if (stamp[1]) date = stamp[1] + '.' + stamp[2].padStart(2, '0')
        line = line.slice(stamp[0].length)
        pending = ''
      }
      const entry = line.match(/^([^:：]{1,30})[:：]\s*(.*)$/)
      if (!entry && stamp) {
        pending = line
        continue
      }
      let speaker = (entry ? entry[1] : pending).replace(/\(\d{5,12}\)$/, '').trim()
      if (!speaker) continue
      const text = (entry ? entry[2] : line).trim()
      pending = text ? '' : speaker
      if (!text || /^(我|自己|本人|小鱼|me|系统消息|消息记录|消息对象|消息分组)$/i.test(speaker)) continue
      if (/^\[(图片|表情|语音|视频|文件|动画表情)\]$/.test(text)) continue
      if (!name) name = speaker
      if (name === speaker) records.push({ date, text: text.slice(0, 120) })
    }
    if (!records.length) return null
    const indices = [...new Set([0, Math.floor(records.length / 2), records.length - 1])]
    const memories = indices.map((index, i) => {
      const item = records[index]
      const n = i === 0 ? 0 : i === indices.length - 1 ? 2 : 1
      return {
        date: item.date || '聊天记录',
        title: ['最初的消息', '聊天片段', '最后的消息'][n],
        text: item.text,
        question: ['你还记得这句话吗？', '那时你在想什么？', '如果再聊一次呢？'][n],
        reply: '「' + item.text.slice(0, 38) + '」' + ['你也还留着这句话呀。', '现在再看，你读到的和当时一样吗？', '这次我想先听听你那时没说完的话。'][n],
        photo: [3, 4, 7][n]
      }
    })
    return { name, memories }
  }

  window.Story = { people, questions, reply, parse, sample }
})()
