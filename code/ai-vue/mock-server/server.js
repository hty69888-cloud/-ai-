/**
 * 奶龙心理健康 —— 开发用 Mock 后端
 *
 * 零依赖，只用 Node 内置模块。启动：npm run mock（或 node mock-server/server.js）
 * 监听 3000 端口，正好对应 vite.config.js 里 '/api' 的 proxy target。
 *
 * 注意：本文件所在目录属于 ai-vue 项目，而 package.json 声明了 "type": "module"，
 * 所以这里必须用 ESM 语法（import 而非 require）。
 *
 * 接口清单和字段对照见同目录的 API.md。
 */
import { createServer } from 'node:http'
import { randomUUID } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
/** 上传文件的落盘目录：mock-server/uploads */
const UPLOAD_DIR = path.join(__dirname, 'uploads')

const PORT = Number(process.env.PORT) || 3000

/* ------------------------------------------------------------------ *
 * 内存数据库（重启即重置）
 * ------------------------------------------------------------------ */

const users = [
  {
    id: 1, username: 'admin', password: '123456', nickname: '系统管理员',
    email: 'admin@example.com', phone: '13123456789',
    avatar: '/files/bussiness/user_avatar/1757687320361.jpg',
    gender: 1, birthday: '2019-09-02', userType: 2, status: 1,
    createdAt: '2025-08-30 12:00:01', updatedAt: '2025-09-12 22:28:42',
  },
  {
    id: 2, username: 'test', password: '123456', nickname: 'tyest',
    email: '15165@qq.com', phone: '13132584165',
    avatar: '/files/bussiness/user_avatar/1757816752928.jpg',
    gender: 1, birthday: '2002-08-01', userType: 1, status: 1,
    createdAt: '2025-08-30 17:22:24', updatedAt: '2025-09-14 10:25:54',
  },
  {
    id: 4, username: 'ces', password: '123456', nickname: '1561',
    email: '111111111111@qq.com', phone: '13123456654',
    avatar: null,
    gender: 1, birthday: '2025-09-10', userType: 1, status: 1,
    createdAt: '2025-08-30 18:53:07', updatedAt: '2025-11-10 19:07:27',
  },
]

/** token -> userId，登录成功后写入 */
const sessions = new Map()

/* ------------------------------------------------------------------ *
 * 种子数据 —— 全部照抄 mental_health_assistant.sql 的真实记录
 *
 * 字段名用 camelCase，跟接口输出一致（见 API.md 第 0.4 节）。
 * 唯一例外是知识文章 id：库里是 UUID 字符串，原样保留。
 * ------------------------------------------------------------------ */

/** knowledge_category 表，4 条 */
const categories = [
  { id: 1, parentId: 0, categoryName: '心理健康基础', categoryCode: null, description: '心理健康基础知识和概念.', sortOrder: 30, status: 1 },
  { id: 2, parentId: 0, categoryName: '情绪管理', categoryCode: null, description: '情绪识别、调节和管理技巧', sortOrder: 40, status: 1 },
  { id: 3, parentId: 0, categoryName: '压力缓解', categoryCode: null, description: '压力来源分析和缓解方法', sortOrder: 20, status: 1 },
  { id: 4, parentId: 0, categoryName: '人际关系', categoryCode: null, description: '人际交往和关系处理', sortOrder: 10, status: 1 },
]

/** knowledge_article 表，7 条。正文字段是 HTML 串，和库里一致 */
const articles = [
  {
    id: '550e8400-e29b-41d4-a716-446655440001',
    categoryId: 1,
    title: '如何识别和管理焦虑情绪',
    summary: '焦虑是现代生活中常见的情绪反应，学会识别和管理焦虑对心理健康至关重要。',
    content:
      '<p>焦虑是一种正常的情绪反应，但过度的焦虑可能会影响我们的日常生活。本文将介绍如何识别焦虑的症状，以及一些有效的管理方法。</p><h3>识别焦虑的症状</h3><ul><li>心跳加速、出汗</li><li>呼吸急促</li><li>思维混乱</li><li>难以集中注意力</li></ul><h3>管理焦虑的方法</h3><ol><li>深呼吸练习</li><li>正念冥想</li><li>适度运动</li><li>寻求专业帮助</li></ol>',
    coverImage: '',
    tags: '焦虑,情绪管理,心理健康',
    authorId: 1,
    readCount: 15,
    status: 1,
    publishedAt: '2025-09-01 10:00:00',
    createdAt: '2025-09-01 10:00:00',
    updatedAt: '2025-09-01 10:00:00',
  },
  {
    id: '550e8400-e29b-41d4-a716-446655440002',
    categoryId: 2,
    title: '情绪调节的五个有效策略',
    summary: '掌握情绪调节技巧，让生活更加平衡和谐。',
    content:
      '<p>情绪调节是心理健康的重要组成部分。以下是五个经过科学验证的情绪调节策略：</p><h3>1. 认知重构</h3><p>学会从不同角度看待问题，挑战负面思维模式。</p><h3>2. 情绪标记</h3><p>准确识别和命名自己的情绪状态。</p><h3>3. 渐进式肌肉放松</h3><p>通过身体放松来缓解情绪紧张。</p><h3>4. 表达性写作</h3><p>通过写作来处理复杂的情绪体验。</p><h3>5. 社交支持</h3><p>寻求朋友和家人的理解与支持。</p>',
    coverImage: '',
    tags: '情绪调节,心理技巧,自我管理',
    authorId: 1,
    readCount: 23,
    status: 1,
    publishedAt: '2025-09-02 14:30:00',
    createdAt: '2025-09-02 14:30:00',
    updatedAt: '2025-09-02 14:30:00',
  },
  {
    id: '550e8400-e29b-41d4-a716-446655440003',
    categoryId: 3,
    title: '职场压力管理指南',
    summary: '在快节奏的工作环境中，学会有效管理压力是职业成功的关键。',
    content:
      '<p>职场压力是现代工作生活中不可避免的挑战。本指南将帮助您建立有效的压力管理体系。</p><h3>识别压力源</h3><ul><li>工作量过大</li><li>人际关系紧张</li><li>职业发展焦虑</li><li>工作与生活平衡困难</li></ul><h3>压力管理策略</h3><ol><li>时间管理技巧</li><li>设定合理目标</li><li>建立支持网络</li><li>培养兴趣爱好</li><li>定期休息和放松</li></ol><h3>长期压力预防</h3><p>建立健康的工作习惯和生活方式，预防压力累积。</p>',
    coverImage: '',
    tags: '职场压力,时间管理,工作生活平衡',
    authorId: 1,
    readCount: 31,
    status: 1,
    publishedAt: '2025-09-03 09:15:00',
    createdAt: '2025-09-03 09:15:00',
    updatedAt: '2025-09-03 09:15:00',
  },
  {
    id: '550e8400-e29b-41d4-a716-446655440004',
    categoryId: 4,
    title: '建立健康的人际关系',
    summary: '良好的人际关系是心理健康和生活幸福的基石。',
    content:
      '<p>人际关系质量直接影响我们的心理健康和生活满意度。本文将探讨如何建立和维护健康的人际关系。</p><h3>健康关系的特征</h3><ul><li>相互尊重和信任</li><li>有效沟通</li><li>情感支持</li><li>个人边界清晰</li></ul><h3>沟通技巧</h3><ol><li>积极倾听</li><li>表达真实感受</li><li>非暴力沟通</li><li>冲突解决</li></ol><h3>维护关系的方法</h3><p>定期联系、表达感激、共同成长、处理分歧。</p>',
    coverImage: '',
    tags: '人际关系,沟通技巧,社交能力',
    authorId: 1,
    readCount: 18,
    status: 1,
    publishedAt: '2025-09-04 16:20:00',
    createdAt: '2025-09-04 16:20:00',
    updatedAt: '2025-09-04 16:20:00',
  },
  {
    id: '550e8400-e29b-41d4-a716-446655440005',
    categoryId: 1,
    title: '睡眠质量与心理健康',
    summary: '优质睡眠是维护心理健康的重要基础。',
    content:
      '<p>睡眠质量与心理健康密切相关。充足的睡眠不仅能恢复身体机能，还对情绪调节和认知功能有重要影响。</p><h3>睡眠对心理健康的影响</h3><ul><li>情绪稳定性</li><li>压力应对能力</li><li>记忆和学习能力</li><li>注意力集中</li></ul><h3>改善睡眠质量的方法</h3><ol><li>建立规律作息</li><li>创造良好睡眠环境</li><li>睡前放松活动</li><li>避免刺激性物质</li><li>适度运动</li></ol>',
    coverImage: '',
    tags: '睡眠健康,心理健康,生活习惯',
    authorId: 1,
    readCount: 27,
    status: 1,
    publishedAt: '2025-09-05 11:45:00',
    createdAt: '2025-09-05 11:45:00',
    updatedAt: '2025-09-05 11:45:00',
  },
  {
    id: '550e8400-e29b-41d4-a716-446655440006',
    categoryId: 2,
    title: '正念练习入门指南',
    summary: '正念练习是现代心理学推荐的有效减压和情绪调节方法。',
    content:
      '<p>正念是一种专注于当下体验的练习方法，能够帮助我们更好地管理情绪和压力。</p><h3>什么是正念</h3><p>正念是有意识地、不带评判地关注当下时刻的能力。</p><h3>正念的益处</h3><ul><li>减少焦虑和抑郁</li><li>提高专注力</li><li>改善情绪调节</li><li>增强自我觉察</li></ul><h3>基础正念练习</h3><ol><li>呼吸观察</li><li>身体扫描</li><li>行走冥想</li><li>日常正念</li></ol><h3>练习建议</h3><p>从每天5-10分钟开始，逐渐增加练习时间。</p>',
    coverImage: '',
    tags: '正念,冥想,减压,专注力',
    authorId: 1,
    readCount: 42,
    status: 1,
    publishedAt: '2025-09-06 13:10:00',
    createdAt: '2025-09-06 13:10:00',
    updatedAt: '2025-09-06 13:10:00',
  },
  {
    id: '550e8400-e29b-41d4-a716-446655440007',
    categoryId: 3,
    title: '学生心理压力应对策略',
    summary: '帮助学生识别和应对学习生活中的各种心理压力。',
    content:
      '<p>学生时期面临着学业、人际、未来规划等多重压力。掌握有效的应对策略对学生心理健康至关重要。</p><h3>常见压力源</h3><ul><li>学业成绩压力</li><li>同伴关系</li><li>家庭期望</li><li>未来规划焦虑</li></ul><h3>应对策略</h3><ol><li>合理规划学习时间</li><li>培养兴趣爱好</li><li>建立支持网络</li><li>学会放松技巧</li><li>寻求专业帮助</li></ol><h3>预防措施</h3><p>建立健康的学习习惯和生活方式。</p>',
    coverImage: '',
    tags: '学生心理,学业压力,青少年心理',
    authorId: 1,
    readCount: 35,
    status: 1,
    publishedAt: '2025-09-07 08:30:00',
    createdAt: '2025-09-07 08:30:00',
    updatedAt: '2025-11-10 19:07:53',
  },
]

/**
 * consultation_session 表（管理后台「咨询记录」页用）
 * messageCount 是从 consultMessages 统计的子查询结果，这里直接内置成字段。
 * lastEmotionAnalysis 是 JSON 列，直接放对象。
 */
const consultSessions = [
  {
    id: 17,
    userId: 2,
    sessionTitle: '小暖助手 - 9/14/2025, 2:11:52 PM',
    startedAt: '2025-09-14 14:11:53',
    lastEmotionAnalysis: {
      icon: '🤔',
      label: '求知',
      keywords: ['建议', '求知', '准备', '规划', '咨询'],
      riskLevel: 0,
      timestamp: 1719216000000,
      isNegative: false,
      suggestion: '很高兴能为你提供读研建议',
      emotionScore: 45,
      primaryEmotion: '思考',
      riskDescription: '情绪稳定',
      improvementSuggestions: ['列出具体问题清单', '咨询学长学姐经验', '规划研究方向', '制定学习计划'],
    },
    lastEmotionUpdatedAt: '2025-09-14 14:12:35',
    messageCount: 6,
  },
  {
    id: 18,
    userId: 2,
    sessionTitle: '小暖助手 - 2025/11/10 12:57:39',
    startedAt: '2025-11-10 12:57:39',
    lastEmotionAnalysis: {
      icon: '😐',
      label: '平静',
      keywords: [],
      riskLevel: 0,
      timestamp: 1762750675283,
      isNegative: false,
      suggestion: '情绪状态平稳，慢慢来就好',
      emotionScore: 50,
      primaryEmotion: '中性',
      riskDescription: '当前情绪状态稳定，无需特别关注',
      improvementSuggestions: ['保持规律作息', '适当运动', '与朋友交流'],
    },
    lastEmotionUpdatedAt: '2025-11-10 12:57:55',
    messageCount: 1,
  },
  {
    id: 19,
    userId: 2,
    sessionTitle: '小暖助手 - 2025/11/10 13:07:18',
    startedAt: '2025-11-10 13:07:18',
    lastEmotionAnalysis: {
      icon: '😔',
      label: '困扰',
      keywords: ['头疼', '不适', '烦恼'],
      riskLevel: 1,
      timestamp: 1711430400000,
      isNegative: true,
      suggestion: '头疼时不妨找个安静的地方休息一会儿',
      emotionScore: 45,
      primaryEmotion: '困扰',
      riskDescription: '需要关注',
      improvementSuggestions: ['喝杯温水', '闭目养神', '轻柔按摩太阳穴'],
    },
    lastEmotionUpdatedAt: '2025-11-10 13:07:25',
    messageCount: 2,
  },
  {
    id: 20,
    userId: 2,
    sessionTitle: '小暖助手 - 2025/11/10 19:05:16',
    startedAt: '2025-11-10 19:05:16',
    lastEmotionAnalysis: {
      icon: '😢',
      label: '低落',
      keywords: ['心情', '不好', '低落'],
      riskLevel: 1,
      timestamp: 1711861280000,
      isNegative: true,
      suggestion: '抱抱你，不开心的时候可以找朋友聊聊',
      emotionScore: 45,
      primaryEmotion: '悲伤',
      riskDescription: '需要关注',
      improvementSuggestions: ['深呼吸放松', '听首喜欢的歌', '写写心情日记'],
    },
    lastEmotionUpdatedAt: '2025-11-10 19:05:23',
    messageCount: 2,
  },
  {
    id: 21,
    userId: 2,
    sessionTitle: '小暖助手 - 2025/11/12 08:34:20',
    startedAt: '2025-11-12 08:34:20',
    lastEmotionAnalysis: {
      icon: '😊',
      label: '开心',
      keywords: ['旅游', '期待', '放松'],
      riskLevel: 0,
      timestamp: 1713866220000,
      isNegative: false,
      suggestion: '祝你旅途愉快，享受美好时光',
      emotionScore: 65,
      primaryEmotion: '开心',
      riskDescription: '情绪稳定',
      improvementSuggestions: ['规划旅行路线', '准备旅行清单', '分享旅行想法'],
    },
    lastEmotionUpdatedAt: '2025-11-12 08:34:26',
    messageCount: 2,
  },
]

/**
 * consultation_message 表（咨询会话详情页用，对应 SQL consultation_message）
 * sender_type: 1=用户, 2=AI助手；message_type: 1=文本
 * content 里多行内容用模板字符串原样保留 SQL 里的换行。
 */
const consultMessages = [
  {
    id: 98,
    sessionId: 17,
    senderType: 1,
    messageType: 1,
    content: '你好，我叫小明',
    emotionTag: null,
    aiModel: null,
    createdAt: '2025-09-14 14:11:53',
  },
  {
    id: 99,
    sessionId: 17,
    senderType: 2,
    messageType: 1,
    content: `你好呀小明！😊 很高兴认识你～我是你的心理健康助手，可以叫我"暖心"或者"小暖"都可以。最近过得怎么样呀？作为大学生，是不是有很多想分享的事情呢？💬

有什么想聊的都可以跟我说说，无论是学习压力、人际关系，还是对未来的一些迷茫和困惑...我都在这里认真听着呢✨`,
    emotionTag: null,
    aiModel: 'openai',
    createdAt: '2025-09-14 14:11:58',
  },
  {
    id: 100,
    sessionId: 17,
    senderType: 1,
    messageType: 1,
    content: '我考上研究生了，但是很迷茫',
    emotionTag: null,
    aiModel: null,
    createdAt: '2025-09-14 14:12:09',
  },
  {
    id: 101,
    sessionId: 17,
    senderType: 2,
    messageType: 1,
    content: `恭喜你考上研究生呀小明！🎉 这真是个值得骄傲的好消息呢～不过听到你说感到迷茫，这种心情我完全能理解😊

读研确实和本科阶段很不一样呢。可以跟我多说说你的迷茫具体来自哪里吗？✨比如是：
1️⃣ 担心学术压力太大？
2️⃣ 对研究方向不确定？
3️⃣ 还是对未来的职业规划有些困惑？

你知道吗？这种"上岸后的迷茫"其实很常见哦～就像站在新的起跑线上，眼前有太多可能性时的正常反应🌟

要不要我们一起来梳理看看？慢慢说，我都在听💛`,
    emotionTag: null,
    aiModel: 'openai',
    createdAt: '2025-09-14 14:12:19',
  },
  {
    id: 102,
    sessionId: 17,
    senderType: 1,
    messageType: 1,
    content: '能给我一些读研建议吗',
    emotionTag: null,
    aiModel: null,
    createdAt: '2025-09-14 14:12:29',
  },
  {
    id: 103,
    sessionId: 17,
    senderType: 2,
    messageType: 1,
    content: `当然可以呀，小明！🎓 作为即将开启研究生生涯的你，这些建议或许能帮到你呢～✨

🔍 **学术适应篇**：
1️⃣ 主动联系导师：开学前可以给导师发封邮件，聊聊研究方向和学习计划哦
2️⃣ 培养文献管理习惯：推荐试试Zotero/EndNote，从第一天就建立文献库
3️⃣ 每周做学术笔记：记录灵感比事后回忆容易多啦

💡 **心态调整贴士**：
- 第一学期允许自己"慢热"⏳ 很多人需要3-6个月适应节奏
- 把大目标拆解成季度/月度小目标，成就感UP↑
- 实验室同门是最佳战友，多分享困惑和资源呀

👩💻 **实用小工具**：
✓ 番茄工作法APP（专注25分钟+5分钟休息）
✓ 学术日历标记重要节点
✓ 定期备份研究数据！（血泪教训预警）

小明注意到你之前提到迷茫，特别想告诉你：研究生阶段迷茫真的太正常了~🤗 建议可以：
- 9月开学后多参加实验室组会
- 旁听1-2门相关领域的课
- 和师兄师姐约咖啡聊聊经验

记得哦，读研是场马拉松不是短跑🏃，找到自己的节奏最重要啦！你现在最想先从哪个方面开始准备呢？💭`,
    emotionTag: null,
    aiModel: 'openai',
    createdAt: '2025-09-14 14:12:47',
  },
  {
    id: 104,
    sessionId: 18,
    senderType: 1,
    messageType: 1,
    content: '头有点疼',
    emotionTag: null,
    aiModel: null,
    createdAt: '2025-11-10 12:57:39',
  },
  {
    id: 105,
    sessionId: 19,
    senderType: 1,
    messageType: 1,
    content: '头疼',
    emotionTag: null,
    aiModel: null,
    createdAt: '2025-11-10 13:07:18',
  },
  {
    id: 106,
    sessionId: 19,
    senderType: 2,
    messageType: 1,
    content: `听到你说头疼，我能感受到你现在一定不太舒服呢。😔 大学生活确实容易因为学习压力、作息不规律等原因引起头痛。我们先深呼吸几次好吗？🌬️

你可以试着：
1. 找一个安静的地方闭眼休息5分钟
2. 轻轻按摩太阳穴
3. 喝些温水
4. 如果是因为长时间看电脑，可以做做眼保健操

要记住，你的身体是最重要的～如果持续不适的话，建议去校医院看看。需要我陪你聊聊是什么原因引起的头痛吗？`,
    emotionTag: null,
    aiModel: 'openai',
    createdAt: '2025-11-10 13:07:25',
  },
  {
    id: 107,
    sessionId: 20,
    senderType: 1,
    messageType: 1,
    content: '你好，心情有点不好',
    emotionTag: null,
    aiModel: null,
    createdAt: '2025-11-10 19:05:17',
  },
  {
    id: 108,
    sessionId: 20,
    senderType: 2,
    messageType: 1,
    content: `亲爱的同学，我能感受到你现在的心情不太好。🥺 这种低落的感觉一定让你很不舒服吧？可以跟我聊聊是什么让你感到不开心吗？无论是学习压力、人际关系，还是其他烦恼，我都会认真倾听。

记住，每个人都会有情绪低落的时候，这很正常。你愿意主动说出来，已经是很好的第一步了呢。💪

（如果你暂时不想说具体原因也没关系，我们可以先聊聊其他让你感觉好一点的事情哦）`,
    emotionTag: null,
    aiModel: 'openai',
    createdAt: '2025-11-10 19:05:21',
  },
  {
    id: 109,
    sessionId: 21,
    senderType: 1,
    messageType: 1,
    content: '我想出去旅游',
    emotionTag: null,
    aiModel: null,
    createdAt: '2025-11-12 08:34:20',
  },
  {
    id: 110,
    sessionId: 21,
    senderType: 2,
    messageType: 1,
    content: `听到你说想出去旅游，我能感受到你对新鲜体验和放松心情的渴望呢～✨

旅游确实是给自己充电的好方式！不过你现在是遇到什么特别的原因突然想出发吗？比如最近压力有点大，还是单纯想换个环境？🧐

如果是想调节心情，其实哪怕在学校周边走走、探索些没去过的小店，也能带来新鲜感哦。当然啦，如果条件允许，做好攻略和预算去更远的地方也很棒！需要聊聊具体想去哪里吗？😊

P.S. 说走就走的旅行听起来很浪漫，但别忘了提前查好天气和交通信息呀～`,
    emotionTag: null,
    aiModel: 'openai',
    createdAt: '2025-11-12 08:34:27',
  },
]

/**
 * emotion_diary 表（管理后台「情感分析」页用）
 * ai_emotion_analysis 是 JSON 列，这里直接放对象（SQL 里是 JSON 字符串）；
 * SQL 里该列为 NULL 的，这里也用 null。
 */
const emotionDiaries = [
  {
    id: 2,
    userId: 2,
    diaryDate: '2025-09-08',
    moodScore: 7,
    dominantEmotion: '愉快',
    emotionTriggers: '完成了一个重要项目',
    diaryContent: '今天成功完成了一个重要的项目，感觉很有成就感。团队合作也很顺利，大家都很配合。',
    sleepQuality: 4,
    stressLevel: 2,
    aiEmotionAnalysis: null,
    aiAnalysisUpdatedAt: null,
    createdAt: '2025-09-08 09:41:02',
    updatedAt: '2025-09-08 09:41:02',
  },
  {
    id: 3,
    userId: 2,
    diaryDate: '2025-09-09',
    moodScore: 6,
    dominantEmotion: '平静',
    emotionTriggers: '日常学习',
    diaryContent: '今天是比较平常的一天，按计划完成了学习任务。没有特别的事情发生，心情比较平静。',
    sleepQuality: 4,
    stressLevel: 2,
    aiEmotionAnalysis: null,
    aiAnalysisUpdatedAt: null,
    createdAt: '2025-09-09 09:41:02',
    updatedAt: '2025-09-09 09:41:02',
  },
  {
    id: 4,
    userId: 2,
    diaryDate: '2025-09-10',
    moodScore: 8,
    dominantEmotion: '兴奋',
    emotionTriggers: '收到好消息',
    diaryContent: '收到了期待已久的好消息！心情特别好，忍不住想要分享给身边的朋友。',
    sleepQuality: 5,
    stressLevel: 1,
    aiEmotionAnalysis: null,
    aiAnalysisUpdatedAt: null,
    createdAt: '2025-09-10 09:41:02',
    updatedAt: '2025-09-10 09:41:02',
  },
  {
    id: 5,
    userId: 2,
    diaryDate: '2025-09-11',
    moodScore: 4,
    dominantEmotion: '焦虑',
    emotionTriggers: '考试压力',
    diaryContent: '明天有一场重要的考试，复习得不够充分，感到很焦虑。担心会考不好。',
    sleepQuality: 3,
    stressLevel: 4,
    aiEmotionAnalysis: {
      primaryEmotion: '焦虑',
      emotionScore: 40,
      isNegative: true,
      riskLevel: 1,
      keywords: ['考试', '压力', '焦虑', '复习'],
      suggestion: '适当的压力可以转化为动力',
      icon: '😰',
      label: '焦虑',
      riskDescription: '需要关注',
      improvementSuggestions: ['深呼吸放松', '做最后一次重点复习', '保证充足睡眠'],
      timestamp: 1716192000000,
    },
    aiAnalysisUpdatedAt: '2025-09-14 14:05:52',
    createdAt: '2025-09-11 09:41:02',
    updatedAt: '2025-09-14 14:05:51',
  },
  {
    id: 6,
    userId: 2,
    diaryDate: '2025-09-12',
    moodScore: 6,
    dominantEmotion: '轻松',
    emotionTriggers: '考试结束',
    diaryContent: '考试终于结束了，虽然不知道结果如何，但至少压力释放了。可以好好休息一下。',
    sleepQuality: 4,
    stressLevel: 2,
    aiEmotionAnalysis: null,
    aiAnalysisUpdatedAt: null,
    createdAt: '2025-09-12 09:41:02',
    updatedAt: '2025-09-12 09:41:02',
  },
  {
    id: 7,
    userId: 2,
    diaryDate: '2025-09-13',
    moodScore: 5,
    dominantEmotion: '疲惫',
    emotionTriggers: '工作繁忙',
    diaryContent: '今天工作特别忙，一直在处理各种事务。感觉身心都有些疲惫，需要好好休息。',
    sleepQuality: 3,
    stressLevel: 3,
    aiEmotionAnalysis: null,
    aiAnalysisUpdatedAt: null,
    createdAt: '2025-09-13 09:41:02',
    updatedAt: '2025-09-13 09:41:02',
  },
  {
    id: 8,
    userId: 2,
    diaryDate: '2025-09-14',
    moodScore: 3,
    dominantEmotion: '焦虑',
    emotionTriggers: '和朋友闹矛盾',
    diaryContent: '和朋友闹矛盾，很难过',
    sleepQuality: 2,
    stressLevel: 4,
    aiEmotionAnalysis: {
      primaryEmotion: '焦虑',
      emotionScore: 75,
      isNegative: true,
      riskLevel: 2,
      keywords: ['朋友', '矛盾', '焦虑', '压力', '睡眠'],
      suggestion: '和朋友之间的矛盾让你焦虑，试着冷静下来沟通',
      icon: '😰',
      label: '焦虑',
      riskDescription: '需要心理疏导',
      improvementSuggestions: ['深呼吸放松心情', '和朋友坦诚沟通', '改善睡眠环境', '适当运动缓解压力'],
      timestamp: 1719216000000,
    },
    aiAnalysisUpdatedAt: '2025-09-14 14:14:45',
    createdAt: '2025-09-14 09:41:02',
    updatedAt: '2025-09-14 14:14:44',
  },
  {
    id: 14,
    userId: 4,
    diaryDate: '2025-09-08',
    moodScore: 5,
    dominantEmotion: '紧张',
    emotionTriggers: '新环境适应',
    diaryContent: '刚到新环境，对一切都感到陌生。需要时间去适应新的生活节奏。',
    sleepQuality: 3,
    stressLevel: 3,
    aiEmotionAnalysis: null,
    aiAnalysisUpdatedAt: null,
    createdAt: '2025-09-08 09:41:02',
    updatedAt: '2025-09-08 09:41:02',
  },
  {
    id: 15,
    userId: 4,
    diaryDate: '2025-09-09',
    moodScore: 6,
    dominantEmotion: '好奇',
    emotionTriggers: '探索新事物',
    diaryContent: '开始探索周围的环境，发现了很多有趣的地方。对未来充满好奇。',
    sleepQuality: 4,
    stressLevel: 2,
    aiEmotionAnalysis: null,
    aiAnalysisUpdatedAt: null,
    createdAt: '2025-09-09 09:41:02',
    updatedAt: '2025-09-09 09:41:02',
  },
  {
    id: 16,
    userId: 4,
    diaryDate: '2025-09-10',
    moodScore: 8,
    dominantEmotion: '兴奋',
    emotionTriggers: '结识新朋友',
    diaryContent: '今天认识了几个很有趣的新朋友，大家聊得很投机。感觉生活开始变得丰富多彩。',
    sleepQuality: 5,
    stressLevel: 1,
    aiEmotionAnalysis: null,
    aiAnalysisUpdatedAt: null,
    createdAt: '2025-09-10 09:41:02',
    updatedAt: '2025-09-10 09:41:02',
  },
  {
    id: 17,
    userId: 4,
    diaryDate: '2025-09-11',
    moodScore: 4,
    dominantEmotion: '孤独',
    emotionTriggers: '思念家乡',
    diaryContent: '突然很想念家乡和家人，感到有些孤独。虽然新环境很好，但还是会想家。',
    sleepQuality: 3,
    stressLevel: 3,
    aiEmotionAnalysis: null,
    aiAnalysisUpdatedAt: null,
    createdAt: '2025-09-11 09:41:02',
    updatedAt: '2025-09-11 09:41:02',
  },
  {
    id: 18,
    userId: 4,
    diaryDate: '2025-09-12',
    moodScore: 7,
    dominantEmotion: '充实',
    emotionTriggers: '忙碌的一天',
    diaryContent: '今天过得很充实，完成了很多事情。感觉自己在慢慢适应新的生活。',
    sleepQuality: 4,
    stressLevel: 2,
    aiEmotionAnalysis: null,
    aiAnalysisUpdatedAt: null,
    createdAt: '2025-09-12 09:41:02',
    updatedAt: '2025-09-12 09:41:02',
  },
  {
    id: 19,
    userId: 4,
    diaryDate: '2025-09-13',
    moodScore: 3,
    dominantEmotion: '挫折',
    emotionTriggers: '遇到困难',
    diaryContent: '遇到了一些困难，感到有些挫败。但我相信通过努力一定能够克服。',
    sleepQuality: 2,
    stressLevel: 4,
    aiEmotionAnalysis: null,
    aiAnalysisUpdatedAt: null,
    createdAt: '2025-09-13 09:41:02',
    updatedAt: '2025-09-13 09:41:02',
  },
  {
    id: 20,
    userId: 4,
    diaryDate: '2025-09-14',
    moodScore: 6,
    dominantEmotion: '坚定',
    emotionTriggers: '制定计划',
    diaryContent: '为自己制定了详细的计划，感觉目标更加清晰了。有了方向就有了动力。',
    sleepQuality: 4,
    stressLevel: 2,
    aiEmotionAnalysis: null,
    aiAnalysisUpdatedAt: null,
    createdAt: '2025-09-14 09:41:02',
    updatedAt: '2025-09-14 09:41:02',
  },
  {
    id: 26,
    userId: 2,
    diaryDate: '2025-11-10',
    moodScore: 10,
    dominantEmotion: '开心',
    emotionTriggers: '开心',
    diaryContent: '愉快',
    sleepQuality: 5,
    stressLevel: 1,
    aiEmotionAnalysis: {
      primaryEmotion: '开心',
      emotionScore: 100,
      isNegative: false,
      riskLevel: 0,
      keywords: ['愉快', '开心', '满足'],
      suggestion: '保持这份美好心情，享受当下的快乐',
      icon: '😊',
      label: '愉快',
      riskDescription: '情绪稳定',
      improvementSuggestions: ['分享快乐时刻', '记录美好心情', '做些喜欢的事'],
      timestamp: 1711861280000,
    },
    aiAnalysisUpdatedAt: '2025-11-10 19:08:25',
    createdAt: '2025-11-10 13:00:26',
    updatedAt: '2025-11-10 19:08:24',
  },
  {
    id: 27,
    userId: 2,
    diaryDate: '2025-11-11',
    moodScore: 10,
    dominantEmotion: '开心',
    emotionTriggers: '开心',
    diaryContent: '开心',
    sleepQuality: 5,
    stressLevel: 1,
    aiEmotionAnalysis: {
      primaryEmotion: '开心',
      emotionScore: 100,
      isNegative: false,
      riskLevel: 0,
      keywords: ['开心', '兴奋', '满足'],
      suggestion: '继续保持这份美好的心情吧',
      icon: '😄',
      label: '开心',
      riskDescription: '情绪极佳',
      improvementSuggestions: ['分享你的快乐', '记录美好时刻', '做些有趣的事'],
      timestamp: 1715000000000,
    },
    aiAnalysisUpdatedAt: '2025-11-11 10:12:18',
    createdAt: '2025-11-11 08:44:08',
    updatedAt: '2025-11-11 10:12:17',
  },
  {
    id: 28,
    userId: 4,
    diaryDate: '2025-11-11',
    moodScore: 6,
    dominantEmotion: '平静',
    emotionTriggers: '开心',
    diaryContent: '开心',
    sleepQuality: 4,
    stressLevel: 2,
    aiEmotionAnalysis: {
      primaryEmotion: '开心',
      emotionScore: 60,
      isNegative: false,
      riskLevel: 0,
      keywords: ['开心', '平静', '满足'],
      suggestion: '保持这份开心的心情吧',
      icon: '😊',
      label: '开心',
      riskDescription: '情绪稳定',
      improvementSuggestions: ['记录美好时刻', '分享快乐给朋友', '做点喜欢的事'],
      timestamp: 1715000000000,
    },
    aiAnalysisUpdatedAt: '2025-11-11 09:34:49',
    createdAt: '2025-11-11 09:34:07',
    updatedAt: '2025-11-11 09:34:48',
  },
]

/** 自增游标，对应库里 knowledge_category 的 AUTO_INCREMENT = 12 */
let nextCategoryId = 12

/* ------------------------------------------------------------------ *
 * 响应工具
 * ------------------------------------------------------------------ */

/**
 * 统一响应出口。
 *
 * 关键约定（由前端 src/utils/request.js 的拦截器决定，不能随便改）：
 *   成功 -> HTTP 200 + { code: 200, data: {...} }  拦截器会 return data.data
 *   失败 -> HTTP 200 + { code: '-1', msg: '...' }  拦截器会弹 ElMessage 并 reject
 *
 * 业务失败也用 HTTP 200 是故意的：拦截器只看 body 里的 code，
 * 真正靠 HTTP 状态码判断会绕过前端的提示逻辑。
 *
 * code 用字符串 '-1' 而不是数字 -1，是因为 request.js 里写的是
 * `data.code === '-1'`（严格相等）。若这里返回数字，判断失败，
 * 用户点登录后界面上不会有任何反应 —— 详见 mock-server/README.md。
 */
const send = (res, status, payload) => {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': '*',
    'Access-Control-Allow-Methods': 'GET,POST,PUT,DELETE,OPTIONS',
  })
  res.end(JSON.stringify(payload))
}

const ok = (res, data) => send(res, 200, { code: 200, data })
const fail = (res, msg) => send(res, 200, { code: '-1', msg })

/** 读取并解析 JSON 请求体，解析失败时给出空对象而不是抛错 */
const readBody = (req) =>
  new Promise((resolve) => {
    let raw = ''
    req.on('data', (chunk) => {
      raw += chunk
    })
    req.on('end', () => {
      try {
        resolve(raw ? JSON.parse(raw) : {})
      } catch {
        resolve({})
      }
    })
  })

/** 对外暴露的用户信息，务必剔除密码 */
const toProfile = ({ password: _password, ...profile }) => profile

/** 从请求头取 token —— request.js 就是把 token 放在 headers.token 里的 */
const getToken = (req) => req.headers.token || ''

/* ------------------------------------------------------------------ *
 * 文件上传（multipart/form-data）支持 —— 零依赖手写解析
 * ------------------------------------------------------------------ */

/** 读取二进制请求体（上传文件时不能按字符串读） */
const readRawBody = (req) =>
  new Promise((resolve, reject) => {
    const chunks = []
    req.on('data', (chunk) => chunks.push(chunk))
    req.on('end', () => resolve(Buffer.concat(chunks)))
    req.on('error', reject)
  })

/**
 * 简易 multipart/form-data 解析器。
 * 返回 { fields: { 普通字段名: 值 }, files: { 字段名: { filename, body(Buffer) } } }
 */
const parseMultipart = (buffer, contentType) => {
  const result = { fields: {}, files: {} }
  const boundaryMatch = /boundary=(?:"([^"]+)"|([^;]+))/i.exec(contentType || '')
  const boundary = boundaryMatch ? (boundaryMatch[1] || boundaryMatch[2]).trim() : ''
  if (!boundary) return result

  const delimiter = Buffer.from(`--${boundary}`)
  let start = buffer.indexOf(delimiter)

  while (start !== -1) {
    start += delimiter.length
    // 结束分隔符 "--boundary--"
    if (buffer[start] === 0x2d && buffer[start + 1] === 0x2d) break
    // 跳过分隔符后的 \r\n
    if (buffer[start] === 0x0d && buffer[start + 1] === 0x0a) start += 2

    const next = buffer.indexOf(delimiter, start)
    if (next === -1) break

    let part = buffer.subarray(start, next)
    // 去掉 part 尾部的 \r\n
    if (part[part.length - 2] === 0x0d && part[part.length - 1] === 0x0a) {
      part = part.subarray(0, part.length - 2)
    }

    const headerEnd = part.indexOf('\r\n\r\n')
    if (headerEnd === -1) {
      start = next
      continue
    }
    const headerStr = part.subarray(0, headerEnd).toString('utf8')
    const body = part.subarray(headerEnd + 4)

    const nameMatch = /name="([^"]*)"/i.exec(headerStr)
    const filenameMatch = /filename="([^"]*)"/i.exec(headerStr)
    const name = nameMatch ? nameMatch[1] : ''

    if (filenameMatch && filenameMatch[1]) {
      result.files[name] = { filename: filenameMatch[1], body }
    } else {
      result.fields[name] = body.toString('utf8')
    }

    start = next
  }

  return result
}

/** 模拟 sys_file_info 自增主键 */
let fileIdSeq = 100

/* ------------------------------------------------------------------ *
 * 查询/组装工具
 * ------------------------------------------------------------------ */

/**
 * 取分页入参。
 *
 * admin.js 的写法是 service.post(url, { params })，所以真实请求体长这样：
 *   { "params": { "currentPage": 1, "size": 10 } }
 * 这层多余包裹是历史包袱（见 API.md 第 0.3 节），这里同时兼容扁平传参，
 * 将来前端去掉包裹也不用改后端。
 */
const readParams = async (req) => {
  const body = await readBody(req)
  return body.params ?? body
}

/**
 * 内存分页。
 *
 * 空串要当成「不筛选」——前端下拉框的「全部」选项 value 就是 '' ，
 * 直接拿去比较会把 '' 和 0 混淆（见 API.md 第 3.1 节）。
 */
const isBlank = (v) => v === undefined || v === null || v === ''

const paginate = (list, params = {}) => {
  const currentPage = Number(params.currentPage) || 1
  const size = Number(params.size) || 10
  const start = (currentPage - 1) * size
  return {
    records: list.slice(start, start + size),
    total: list.length,
    currentPage,
    size,
  }
}

/** 'YYYY-MM-DD HH:mm:ss'，跟库里 datetime 的展示格式保持一致 */
const now = () => {
  const d = new Date()
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`
}

/** 分类表 -> 接口输出（去掉 children，字段名原样，已经是 camelCase） */
const toCategoryVO = ({ id, parentId, categoryName, categoryCode, description, sortOrder, status }) => ({
  id,
  parentId,
  categoryName,
  categoryCode,
  description,
  sortOrder,
  status,
})

/**
 * 组装分类树。
 *
 * 注意 parent_id = 0 表示顶级（不是 NULL）；现有 4 条数据全是顶级，
 * 所以这棵树现在只有一层，但结构是按多层写的。
 * 找不到父节点的孤儿数据也当顶级处理，否则整条分支会从结果里消失。
 */
const buildCategoryTree = () => {
  const nodes = categories
    .filter((c) => c.status === 1)
    .sort((a, b) => b.sortOrder - a.sortOrder) // 同层按 sort_order 倒序
    .map((c) => ({ ...toCategoryVO(c), children: [] }))

  const byId = new Map(nodes.map((n) => [n.id, n]))
  const roots = []

  nodes.forEach((node) => {
    const parent = node.parentId ? byId.get(node.parentId) : null
    if (parent && parent !== node) {
      parent.children.push(node)
    } else {
      roots.push(node)
    }
  })

  return roots
}

/**
 * 判断 candidateId 是不是 ancestorId 的子孙节点。
 * 改分类的 parentId 前必须查这个，否则树会成环、buildCategoryTree 无限递归。
 */
const isDescendant = (candidateId, ancestorId) => {
  let current = categories.find((c) => c.id === candidateId)
  const seen = new Set()
  while (current && current.parentId) {
    if (seen.has(current.id)) return false // 数据已经有环了，别死循环
    seen.add(current.id)
    if (current.parentId === ancestorId) return true
    current = categories.find((c) => c.id === current.parentId)
  }
  return false
}

/**
 * 文章表 -> 列表输出。
 *
 * 不带 content：正文是 longtext，列表页用不上，全查出来白白撑大响应体（API.md 3.1）。
 * categoryName / authorName 相当于 SQL 里的 JOIN。
 */
const toArticleVO = ({ content: _content, ...rest }) => {
  const category = categories.find((c) => c.id === rest.categoryId)
  const author = users.find((u) => u.id === rest.authorId)
  return {
    ...rest,
    categoryName: category?.categoryName ?? null,
    authorName: author?.nickname ?? null,
  }
}

/* ------------------------------------------------------------------ *
 * 用户端 AI 对话（带情绪记忆）
 *
 * 口径和 Java 端 ChatEngine + UserStateService 保持一致：
 * 先把用户最近的情绪记录（日记 + 历史会话）汇总成 state，
 * 再让回复引用这份历史。改话术时两边要一起改。
 * ------------------------------------------------------------------ */

/** 情绪词典。数组顺序即命中优先级，危机必须排第一 */
const EMOTION_RULES = [
  {
    label: '危机', icon: '😔', score: 85, risk: 3, negative: true,
    words: ['自杀', '不想活', '活不下去', '轻生', '结束生命', '想死', '死了算了', '伤害自己', '自残', '绝望', '没有意义'],
    riskText: '你现在的状态让奶龙很担心，请立刻让身边的人知道',
    suggestion: '请马上联系身边信任的人陪着你，并拨打 12356 全国心理援助热线（24 小时）',
    improvements: ['找一个信任的人陪在身边', '拨打 12356 心理援助热线', '远离可能伤害自己的物品', '必要时前往医院急诊'],
    reply: '看到你说出这样的话，奶龙真的很担心你。你现在承受的痛苦一定很重，但你值得被帮助。\n\n'
      + '请现在就做一件事：联系一个你信任的人，让 TA 陪在你身边；然后拨打 **12356** 全国心理援助热线（24 小时免费）。'
      + '如果身边有危险物品，先请别人帮你收起来。\n\n'
      + '如果你愿意，可以告诉奶龙你现在在哪里、身边有没有人，我会一直在这里陪你说话。',
  },
  {
    label: '焦虑', icon: '😟', score: 38, risk: 1, negative: true,
    words: ['焦虑', '紧张', '害怕', '担心', '心慌', '压力', '失眠', '睡不着', '考试', '恐惧', '不安', '慌', '怎么办'],
    riskText: '情绪有些紧绷，需要一点放松',
    suggestion: '试试 4-7-8 呼吸：吸气 4 秒、屏住 7 秒、呼气 8 秒，重复 4 次',
    improvements: ['做 4-7-8 深呼吸', '把担心的事情写下来', '拆成今天能完成的一小步', '睡前少看手机'],
    reply: '先别急着把所有事都解决掉。焦虑通常是大脑在提醒「这件事很重要」，不是你没用。\n\n'
      + '现在试试：双脚踩实地面，慢慢吸气 4 秒、屏住 7 秒、呼气 8 秒，重复 4 次。'
      + '然后告诉我，最让你睡不着的那个念头是什么？我们只处理这一件。',
  },
  {
    label: '悲伤', icon: '😢', score: 35, risk: 1, negative: true,
    words: ['难过', '伤心', '哭', '失恋', '分手', '孤独', '低落', '沮丧', '委屈', '失望', '崩溃', '难受', 'emo'],
    riskText: '情绪低落，需要被倾听和陪伴',
    suggestion: '难过的时候不用急着振作，允许自己先难过一会儿',
    improvements: ['找一个安全的地方哭一会儿', '和信任的人聊聊', '写三行今天的心情', '做一件让自己舒服的小事'],
    reply: '听起来这段时间真的很难熬，你已经很努力了。难过不需要立刻好起来，奶龙会在这里听你说。\n\n'
      + '如果愿意，可以从「发生了什么」和「你当时最希望有人对你说什么」这两件事里挑一件告诉我。',
  },
  {
    label: '愤怒', icon: '😠', score: 32, risk: 1, negative: true,
    words: ['生气', '愤怒', '吵架', '讨厌', '气死', '烦死', '火大', '不公平', '憋屈'],
    riskText: '情绪比较激动，先降温再处理问题',
    suggestion: '先离开让你上火的场景十分钟，等身体冷静下来再决定怎么回应',
    improvements: ['离开现场十分钟', '把想说的话先写下来', '用「我感到…因为…」表达', '避免在气头上做决定'],
    reply: '这确实很让人上火。先不用压着情绪，也不用急着讲道理。\n\n'
      + '等心跳慢下来之后，可以试试这样表达：「我感到……，因为……，我希望……」。'
      + '如果你愿意，把整个经过讲给奶龙听，我陪你一起捋一捋。',
  },
  {
    label: '疲惫', icon: '😴', score: 40, risk: 1, negative: true,
    words: ['累', '疲惫', '好困', '熬夜', '没力气', '撑不住', '不想动', '加班'],
    riskText: '精力不足，需要休息和恢复',
    suggestion: '今天给自己留出半小时，什么都不做',
    improvements: ['今晚提前 30 分钟睡觉', '安排一次真正的休息', '把任务按优先级减半', '补充水分和一顿热饭'],
    reply: '累了就是累了，不用再逼自己撑一下。\n\n'
      + '今天的任务里，有哪一件其实可以明天再做？把它划掉。'
      + '如果方便，现在就去接杯水、伸个懒腰。你不需要一直高效，休息也是正事。',
  },
  {
    label: '开心', icon: '😊', score: 72, risk: 0, negative: false,
    words: ['开心', '高兴', '快乐', '幸福', '喜欢', '期待', '成功', '顺利', '兴奋', '好消息', '通过', '考上', '谢谢'],
    riskText: '情绪状态很好，继续保持',
    suggestion: '把这份好心情记下来，低落的时候翻出来看看',
    improvements: ['记录今天的好事', '和身边的人分享', '给自己一个小奖励', '保持规律作息'],
    reply: '太好了！奶龙隔着屏幕都能感受到你的开心。\n\n'
      + '愿意和我多说说吗？是什么事让你这么高兴？把细节讲出来，快乐会变得更具体，也更容易被记住。',
  },
]

const NEUTRAL_REPLY_FIRST = '你好呀，我是奶龙的小暖助手。你可以和我聊今天的心情、人际关系、学习压力，或者任何想不通的事。\n\n'
  + '现在感觉怎么样？用一个词形容就好。'
const NEUTRAL_REPLY_MORE = '嗯，我在认真听。很多时候，把心里的东西说出来，重量就会轻一点。\n\n'
  + '如果不知道从哪说起，可以先告诉我：这件事让你最难受的点是什么？'

/** 识别情绪 + 生成回复，对应 Java 端 ChatEngine.analyze() */
const analyzeEmotion = (text, turn) => {
  const hit = EMOTION_RULES.find((rule) => rule.words.some((word) => text.includes(word)))
  if (!hit) {
    return {
      analysis: {
        icon: '🐲',
        label: '平静',
        primaryEmotion: '平静',
        emotionScore: 50,
        isNegative: false,
        riskLevel: 0,
        riskDescription: '情绪平稳，适合梳理和规划',
        suggestion: '可以先说说今天最在意的一件事，或给情绪打个分（1-10）',
        improvementSuggestions: ['说说今天最在意的一件事', '给情绪打个分（1-10）', '做一次深呼吸', '睡前回顾三件小事'],
        keywords: [],
        timestamp: Date.now(),
      },
      reply: turn <= 1 ? NEUTRAL_REPLY_FIRST : NEUTRAL_REPLY_MORE,
    }
  }
  return {
    analysis: {
      icon: hit.icon,
      label: hit.label,
      primaryEmotion: hit.label,
      emotionScore: hit.score,
      isNegative: hit.negative,
      riskLevel: hit.risk,
      riskDescription: hit.riskText,
      suggestion: hit.suggestion,
      improvementSuggestions: hit.improvements,
      keywords: hit.words.filter((word) => text.includes(word)),
      timestamp: Date.now(),
    },
    reply: hit.reply,
  }
}

/** 'YYYY-MM-DD' 距今天几天（今天=0）。用本地 0 点算，避免时区把天数算偏一天 */
const daysSince = (dateStr) => {
  const target = new Date(`${String(dateStr).slice(0, 10)}T00:00:00`)
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  return Math.round((today - target) / 86400000)
}

const NEGATIVE_SCORE = 50

/** 用户情绪记忆快照，对应 Java 端 UserStateService.snapshot() */
const buildUserState = (userId) => {
  const moods = []

  emotionDiaries
    .filter((d) => d.userId === userId)
    .forEach((d) => {
      const a = d.aiEmotionAnalysis || {}
      const score = Number(a.emotionScore ?? (Number(d.moodScore) || 5) * 10)
      moods.push({
        date: String(d.diaryDate).slice(0, 10),
        label: a.label || d.dominantEmotion || '平静',
        icon: a.icon || '🐲',
        score,
        riskLevel: Number(a.riskLevel) || 0,
        suggestion: a.suggestion || '',
        keywords: Array.isArray(a.keywords) ? a.keywords : [],
      })
    })

  consultSessions
    .filter((s) => s.userId === userId && s.lastEmotionAnalysis)
    .forEach((s) => {
      const a = s.lastEmotionAnalysis
      const stamp = s.lastEmotionUpdatedAt || s.startedAt
      if (!stamp) return
      moods.push({
        date: String(stamp).slice(0, 10),
        label: a.label || '平静',
        icon: a.icon || '🐲',
        score: Number(a.emotionScore ?? 50),
        riskLevel: Number(a.riskLevel) || 0,
        suggestion: a.suggestion || '',
        keywords: Array.isArray(a.keywords) ? a.keywords : [],
      })
    })

  moods.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))

  const state = {
    hasHistory: moods.length > 0,
    recordCount: moods.length,
    windowDays: 14,
    trend: 'unknown',
    trendText: '还没形成趋势',
    negativeStreak: 0,
    recordCount7d: 0,
    avgScore7d: null,
    topTriggers: [],
    riskLevel: 0,
    timeline: [],
    latest: null,
    daysAgo: null,
    summary: '还没有情绪记录，聊两句奶龙就开始记住你了。',
  }
  if (!moods.length) return state

  const latest = moods[moods.length - 1]
  const daysAgo = daysSince(latest.date)
  state.daysAgo = daysAgo
  state.latest = {
    label: latest.label,
    icon: latest.icon,
    score: latest.score,
    riskLevel: latest.riskLevel,
    date: latest.date,
    daysAgo,
    suggestion: latest.suggestion,
  }

  const last7 = moods.filter((m) => daysSince(m.date) <= 6)
  state.recordCount7d = last7.length
  state.avgScore7d = last7.length
    ? Math.round(last7.reduce((sum, m) => sum + m.score, 0) / last7.length)
    : null

  // 连续低落：从今天（或昨天）往前逐日回溯，遇到空档或非负面的一天就停
  const byDate = new Map()
  moods.forEach((m) => {
    const negative = m.score < NEGATIVE_SCORE || m.riskLevel >= 2
    byDate.set(m.date, (byDate.get(m.date) || false) || negative)
  })
  let cursor = new Date()
  cursor.setHours(0, 0, 0, 0)
  let probe = `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, '0')}-${String(cursor.getDate()).padStart(2, '0')}`
  if (!byDate.has(probe)) {
    cursor.setDate(cursor.getDate() - 1)
    probe = `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, '0')}-${String(cursor.getDate()).padStart(2, '0')}`
  }
  while (byDate.get(probe) === true) {
    state.negativeStreak++
    cursor.setDate(cursor.getDate() - 1)
    probe = `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, '0')}-${String(cursor.getDate()).padStart(2, '0')}`
  }

  const recent = moods.filter((m) => daysSince(m.date) <= 29)
  state.riskLevel = recent.slice(-3).reduce((max, m) => Math.max(max, m.riskLevel), 0)

  const sample = moods.slice(-3)
  if (moods.length >= 2 && daysSince(sample[0].date) <= 30) {
    const delta = sample[sample.length - 1].score - sample[0].score
    state.trend = delta >= 8 ? 'improving' : delta <= -8 ? 'worsening' : 'steady'
    state.trendText =
      state.trend === 'improving' ? '最近在慢慢变好'
        : state.trend === 'worsening' ? '最近有往下走的趋势'
          : '最近比较平稳'
  }

  const freq = new Map()
  moods
    .filter((m) => daysSince(m.date) <= 13 && (m.score < NEGATIVE_SCORE || m.riskLevel >= 2))
    .forEach((m) => m.keywords.forEach((k) => {
      const key = String(k).trim()
      if (key && key.length <= 12) freq.set(key, (freq.get(key) || 0) + 1)
    }))
  state.topTriggers = [...freq.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k]) => k)

  state.timeline = moods.slice(-12).map((m) => ({
    date: m.date, label: m.label, score: m.score, riskLevel: m.riskLevel,
  }))

  let summary
  if (daysAgo <= 0) summary = `今天你记录了「${latest.label}」`
  else if (daysAgo <= 7) summary = `${daysAgo} 天前你记录了「${latest.label}」`
  else if (daysAgo <= 30) summary = `上次记录是 ${latest.date} 的「${latest.label}」`
  else summary = `上次记录还停在 ${latest.date}（${daysAgo} 天前）的「${latest.label}」`
  if (state.recordCount7d > 0) {
    summary += `，最近 7 天记录 ${state.recordCount7d} 次，平均心情 ${state.avgScore7d}/100`
  }
  if (state.negativeStreak >= 2) summary += `，已连续 ${state.negativeStreak} 天情绪偏低`
  if (state.topTriggers.length) summary += `，常提到「${state.topTriggers.join('、')}」`
  state.summary = `${summary}。`
  return state
}

/** 选一条最相关的历史引子，避免一次堆好几条回忆 */
const buildMemory = (state, analysis) => {
  if (!state.hasHistory || analysis.riskLevel >= 3) return { used: false, notes: [], text: '' }
  const latest = state.latest || {}
  const daysAgo = Number(state.daysAgo ?? -1)

  if (daysAgo > 30) {
    return {
      used: true,
      notes: [`距上次记录 ${daysAgo} 天`],
      text: `好久不见。距离你上次和奶龙聊天已经 ${daysAgo} 天了，那次你说的是「${latest.label}」。最近过得怎么样？`,
    }
  }
  if (state.negativeStreak >= 3) {
    return { used: true, notes: [`连续 ${state.negativeStreak} 天情绪偏低`], text: `奶龙翻了翻你最近 ${state.negativeStreak} 天的记录，情绪一直偏低。这不是你矫情，是真的撑了很久了。` }
  }
  if (latest.label && latest.label === analysis.label && daysAgo <= 3) {
    return { used: true, notes: [`上次也是「${analysis.label}」`], text: `上次你也说到「${analysis.label}」，它今天还在吗？` }
  }
  if (state.trend === 'worsening') {
    return { used: true, notes: ['最近 3 次记录呈下降趋势'], text: '比起前几天，这几天你的情绪一直在往下走，奶龙有点担心你。' }
  }
  if (state.trend === 'improving') {
    return { used: true, notes: ['最近 3 次记录有所回升'], text: '比起前几天的记录，你这两天在慢慢变好，这很不容易。' }
  }
  return { used: false, notes: [], text: '' }
}

/** 空会话页开场白 */
const buildWelcome = (state) => {
  if (!state.hasHistory) {
    return '你好呀，我是奶龙的小暖助手。可以聊今天的心情、学习压力、人际关系，或者任何想不通的事。\n现在感觉怎么样？用一个词形容就好。'
  }
  let text = `${Number(state.daysAgo) > 30 ? '好久不见。' : '又见面啦。'}${state.summary}`
  if (state.riskLevel >= 3) {
    text += '\n上次你提到的话，奶龙一直放在心上。如果现在还是很难受，请一定让身边信任的人知道，也可以拨打 12356。'
  } else if (state.negativeStreak >= 2) {
    text += '\n不用急着振作，先说说今天此刻最真实的感觉就好。'
  } else if (state.topTriggers.length) {
    text += `\n你最近常提到「${state.topTriggers.join('」「')}」，今天有变化吗？`
  } else {
    text += '\n今天想从哪儿说起？'
  }
  return text
}

/** 会话列表 / 会话详情的统一输出，和 ConsultService.sessionVO 对齐 */
const toSessionVO = (session, withMessages = false) => {
  const messages = consultMessages
    .filter((m) => m.sessionId === session.id)
    .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt))
  const vo = {
    id: session.id,
    userId: session.userId,
    sessionTitle: session.sessionTitle,
    startedAt: session.startedAt,
    lastEmotionAnalysis: session.lastEmotionAnalysis ?? null,
    lastEmotionUpdatedAt: session.lastEmotionUpdatedAt ?? null,
    messageCount: messages.length,
  }
  if (withMessages) vo.messages = messages
  return vo
}

/* ------------------------------------------------------------------ *
 * 路由
 * ------------------------------------------------------------------ */

const routes = {
  /* ---------------- 用户 ---------------- */

  /** 登录 */
  'POST /user/login': async (req, res) => {
    const { username, password } = await readBody(req)

    if (!username || !password) {
      return fail(res, '用户名和密码不能为空')
    }

    const user = users.find((u) => u.username === username)
    if (!user || user.password !== password) {
      return fail(res, '用户名或密码错误')
    }

    // status: 0 禁用、1 正常、2 申请管理员待审核
    if (user.status === 2) {
      return fail(res, '管理员申请正在审核中，通过后即可登录')
    }
    if (user.status === 0) {
      return fail(res, '账号已被禁用，请联系管理员')
    }

    const token = randomUUID()
    sessions.set(token, user.id)

    // login.vue 读取的是 data.token / data.userinfo.userType
    return ok(res, { token, userinfo: toProfile(user) })
  },

  /** 校验 token 并返回当前用户，可用于刷新页面后恢复登录态 */
  'GET /user/info': (req, res) => {
    const userId = sessions.get(getToken(req))
    const user = users.find((u) => u.id === userId)

    if (!user) {
      return fail(res, '登录已过期，请重新登录')
    }
    return ok(res, toProfile(user))
  },

  /** 注册。username / email / phone 三列在库里都是 UNIQUE，冲突要在写库前拦住 */
  'POST /user/register': async (req, res) => {
    const { username, password, email, phone, nickname, applyAdmin } = await readBody(req)

    if (!username || !password) {
      return fail(res, '用户名和密码不能为空')
    }
    if (users.some((u) => u.username === username)) {
      return fail(res, '用户名已存在')
    }
    if (email && users.some((u) => u.email === email)) {
      return fail(res, '邮箱已被注册')
    }
    if (phone && users.some((u) => u.phone === phone)) {
      return fail(res, '手机号已被注册')
    }

    // user_type 固定 1（普通用户）：申请管理员也只是 status=2 待审核，等管理员审批
    const user = {
      id: Math.max(...users.map((u) => u.id)) + 1,
      username, password,
      nickname: nickname || username,
      email: email || null,
      phone: phone || null,
      avatar: null, gender: 0, birthday: null,
      userType: 1, status: applyAdmin ? 2 : 1,
      createdAt: now(),
    }
    users.push(user)

    // 待审核账号不发 token，避免还没通过就能用功能
    if (user.status !== 1) {
      return ok(res, { userinfo: toProfile(user) })
    }
    const token = randomUUID()
    sessions.set(token, user.id)
    return ok(res, { token, userinfo: toProfile(user) })
  },

  /** 审核管理员申请：通过则升级为管理员，拒绝则禁用为普通用户 */
  'POST /user/audit': async (req, res) => {
    const { id, pass } = await readBody(req)
    const user = users.find((u) => String(u.id) === String(id))
    if (!user) return fail(res, '用户不存在')
    if (user.status !== 2) return fail(res, '该账号不在待审核状态')
    if (pass) {
      user.userType = 2
      user.status = 1
    } else {
      user.userType = 1
      user.status = 0
    }
    user.updatedAt = now()
    return ok(res, toProfile(user))
  },

  /** 用户分页 */
  'POST /user/page': async (req, res) => {
    const params = await readParams(req)
    const list = users
      .filter((u) => isBlank(params.username) || u.username.includes(params.username))
      .filter((u) => isBlank(params.userType) || u.userType === Number(params.userType))
      .filter((u) => isBlank(params.status) || u.status === Number(params.status))
      .map(toProfile)

    return ok(res, paginate(list, params))
  },

  /** 启用 / 禁用用户。管理员账号不允许被禁用 */
  'POST /user/status': async (req, res) => {
    const { id, status } = await readBody(req)
    const user = users.find((u) => String(u.id) === String(id))
    if (!user) return fail(res, '用户不存在')
    if (user.userType === 2) return fail(res, '管理员账号不能被禁用')
    user.status = Number(status) === 1 ? 1 : 0
    user.updatedAt = now()
    return ok(res, toProfile(user))
  },

  /* ---------------- 知识分类 ---------------- */

  /** 分类树。knowledge.vue 已经调这个接口了 */
  'POST /knowledge/category/tree': (req, res) => ok(res, buildCategoryTree()),

  /** 平铺列表，不分页 */
  'POST /knowledge/category/list': (req, res) => ok(res, categories.map(toCategoryVO)),

  'POST /knowledge/category/save': async (req, res) => {
    const body = await readBody(req)
    if (!body.categoryName) {
      return fail(res, '分类名称不能为空')
    }
    // category_code 有 UNIQUE 索引，但 NULL 不受约束，可以重复
    if (body.categoryCode && categories.some((c) => c.categoryCode === body.categoryCode)) {
      return fail(res, '分类代码已存在')
    }

    const category = {
      id: nextCategoryId++,
      parentId: Number(body.parentId) || 0,
      categoryName: body.categoryName,
      categoryCode: body.categoryCode || null,
      description: body.description || null,
      sortOrder: Number(body.sortOrder) || 0,
      status: body.status === undefined ? 1 : Number(body.status),
    }
    categories.push(category)
    return ok(res, toCategoryVO(category))
  },

  'POST /knowledge/category/update': async (req, res) => {
    const body = await readBody(req)
    const category = categories.find((c) => c.id === Number(body.id))
    if (!category) {
      return fail(res, '分类不存在')
    }
    // 把 parentId 指向自己的子孙会让树成环，buildCategoryTree 会无限递归
    if (!isBlank(body.parentId) && isDescendant(Number(body.parentId), category.id)) {
      return fail(res, '不能将分类移动到自己的子分类下')
    }
    if (body.categoryCode && categories.some((c) => c.categoryCode === body.categoryCode && c.id !== category.id)) {
      return fail(res, '分类代码已存在')
    }

    Object.assign(category, {
      parentId: isBlank(body.parentId) ? category.parentId : Number(body.parentId),
      categoryName: body.categoryName ?? category.categoryName,
      categoryCode: body.categoryCode ?? category.categoryCode,
      description: body.description ?? category.description,
      sortOrder: isBlank(body.sortOrder) ? category.sortOrder : Number(body.sortOrder),
      status: isBlank(body.status) ? category.status : Number(body.status),
    })
    return ok(res, toCategoryVO(category))
  },

  'POST /knowledge/category/delete': async (req, res) => {
    const { id } = await readBody(req)
    const categoryId = Number(id)
    const category = categories.find((c) => c.id === categoryId)
    if (!category) {
      return fail(res, '分类不存在')
    }
    // 两种占用都要拦。库里 knowledge_article_ibfk_1 是 ON DELETE RESTRICT，
    // 不拦的话会被外键抛数据库异常，前端弹不出人话
    if (categories.some((c) => c.parentId === categoryId)) {
      return fail(res, '该分类下还有子分类，无法删除')
    }
    if (articles.some((a) => a.categoryId === categoryId)) {
      return fail(res, '该分类下还有文章，无法删除')
    }

    categories.splice(categories.indexOf(category), 1)
    return ok(res, null)
  },

  /* ---------------- 知识文章 ---------------- */

  /** 文章分页。knowledge.vue 已经调这个接口了 */
  'POST /knowledge/article/page': async (req, res) => {
    const params = await readParams(req)
    const list = articles
      .filter((a) => isBlank(params.title) || a.title.includes(params.title))
      .filter((a) => isBlank(params.categoryId) || a.categoryId === Number(params.categoryId))
      .filter((a) => isBlank(params.status) || a.status === Number(params.status))
      // 已发布的按发布时间排，草稿没有 publishedAt，退回创建时间
      .sort((a, b) => new Date(b.publishedAt || b.createdAt) - new Date(a.publishedAt || a.createdAt))
      .map(toArticleVO)

    return ok(res, paginate(list, params))
  },

  /** 文章详情，副作用：read_count + 1 */
  'POST /knowledge/article/detail': async (req, res) => {
    const { id } = await readBody(req)
    const article = articles.find((a) => a.id === id)
    if (!article) {
      return fail(res, '文章不存在')
    }
    article.readCount += 1
    return ok(res, { ...toArticleVO(article), content: article.content })
  },

  'POST /knowledge/article/save': async (req, res) => {
    const body = await readBody(req)
    if (!body.title) {
      return fail(res, '文章标题不能为空')
    }
    if (!body.categoryId) {
      return fail(res, '请选择分类')
    }
    if (!categories.some((c) => c.id === Number(body.categoryId))) {
      return fail(res, '分类不存在')
    }

    const status = body.status === undefined ? 1 : Number(body.status)
    const article = {
      // id 由后端生成，不接受前端传入；authorId 从 token 取，防止伪造作者
      id: randomUUID(),
      categoryId: Number(body.categoryId),
      title: body.title,
      summary: body.summary || null,
      content: body.content || '',
      coverImage: body.coverImage || '',
      tags: body.tags || null,
      authorId: sessions.get(getToken(req)) ?? 1,
      readCount: 0,
      status,
      publishedAt: status === 1 ? now() : null,
      createdAt: now(),
      updatedAt: now(),
    }
    articles.push(article)
    return ok(res, toArticleVO(article))
  },

  'POST /knowledge/article/update': async (req, res) => {
    const body = await readBody(req)
    const article = articles.find((a) => a.id === body.id)
    if (!article) {
      return fail(res, '文章不存在')
    }

    // 状态从非发布 -> 发布时补发布时间；发布 -> 下线时保留 publishedAt，不清空
    const status = isBlank(body.status) ? article.status : Number(body.status)
    if (status === 1 && article.status !== 1 && !article.publishedAt) {
      article.publishedAt = now()
    }

    Object.assign(article, {
      categoryId: isBlank(body.categoryId) ? article.categoryId : Number(body.categoryId),
      title: body.title ?? article.title,
      summary: body.summary ?? article.summary,
      content: body.content ?? article.content,
      coverImage: body.coverImage ?? article.coverImage,
      tags: body.tags ?? article.tags,
      status,
      updatedAt: now(),
    })
    return ok(res, toArticleVO(article))
  },

  'POST /knowledge/article/delete': async (req, res) => {
    const { id } = await readBody(req)
    const article = articles.find((a) => a.id === id)
    if (!article) {
      return fail(res, '文章不存在')
    }
    articles.splice(articles.indexOf(article), 1)
    return ok(res, null)
  },

  /** 上下架，比走全量 update 轻 */
  'POST /knowledge/article/status': async (req, res) => {
    const body = await readBody(req)
    const article = articles.find((a) => a.id === body.id)
    if (!article) {
      return fail(res, '文章不存在')
    }
    const status = Number(body.status)
    if (status === 1 && !article.publishedAt) {
      article.publishedAt = now()
    }
    article.status = status
    article.updatedAt = now()
    return ok(res, toArticleVO(article))
  },

  /* ---------------- 咨询会话 ---------------- */

  /**
   * 会话分页（API.md 7.1）
   * body: { params: { currentPage, size, sessionTitle, startDate, endDate } }
   * 文档说 user_id 从 token 取（C 端只看自己的）；这是管理后台列表，Mock 里返回全部用户的会话。
   */
  'POST /consult/session/page': async (req, res) => {
    const params = await readParams(req)
    const list = consultSessions
      .filter((s) => isBlank(params.sessionTitle) || s.sessionTitle.includes(params.sessionTitle))
      .filter((s) => isBlank(params.startDate) || s.startedAt >= params.startDate)
      .filter((s) => isBlank(params.endDate) || s.startedAt <= `${params.endDate} 23:59:59`)
      .sort((a, b) => new Date(b.startedAt.replace(/\//g, '-')) - new Date(a.startedAt.replace(/\//g, '-')))
      .map((s) => {
        const user = users.find((u) => u.id === s.userId)
        return { ...s, userNickname: user?.nickname ?? null, userAvatar: user?.avatar ?? null }
      })

    return ok(res, paginate(list, params))
  },

  /**
   * 会话详情 + 对话记录（前端 consult.vue 详情弹窗用）
   * body: { id }
   */
  'POST /consult/session/detail': async (req, res) => {
    const { id } = await readParams(req)
    const session = consultSessions.find((s) => String(s.id) === String(id))
    if (!session) return ok(res, null, '会话不存在', 40400)

    const user = users.find((u) => u.id === session.userId)
    // 对话记录：从 consultation_message 表按 sessionId 过滤，按 createdAt 升序
    // senderType 1=用户，2=AI助手
    const messages = consultMessages
      .filter((m) => m.sessionId === session.id)
      .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt))

    return ok(res, {
      ...session,
      userNickname: user?.nickname ?? null,
      userAvatar: user?.avatar ?? null,
      messages,
    })
  },

  /* ---------------- 用户端：AI 问答（带情绪记忆） ---------------- */

  /** 我的会话列表（C 端只看自己的） */
  'POST /consult/session/my': async (req, res) => {
    const userId = sessions.get(getToken(req))
    if (!userId) return fail(res, '登录已过期，请重新登录')
    const params = await readParams(req)
    const list = consultSessions
      .filter((s) => s.userId === userId)
      .sort((a, b) => new Date(b.startedAt) - new Date(a.startedAt))
      .map((s) => toSessionVO(s))
    return ok(res, paginate(list, params))
  },

  /** 某个会话的历史消息 */
  'POST /consult/chat/history': async (req, res) => {
    const userId = sessions.get(getToken(req))
    if (!userId) return fail(res, '登录已过期，请重新登录')
    const { sessionId } = await readBody(req)
    const session = consultSessions.find(
      (s) => String(s.id) === String(sessionId) && s.userId === userId
    )
    if (!session) return fail(res, '会话不存在')
    return ok(res, toSessionVO(session, true))
  },

  /**
   * 当前用户的情绪记忆快照 + 开场白。
   * 聊天页一进来就调它，奶龙先说出「我记得你」。
   */
  'POST /consult/state': async (req, res) => {
    const userId = sessions.get(getToken(req))
    if (!userId) return fail(res, '登录已过期，请重新登录')
    const state = buildUserState(userId)
    return ok(res, { state, welcome: buildWelcome(state) })
  },

  /**
   * 发消息。回复前先取一次历史状态，让引擎能接「上次你…」；
   * 新消息入库后再算一次，随响应回给前端刷新状态条。
   */
  'POST /consult/chat': async (req, res) => {
    const userId = sessions.get(getToken(req))
    if (!userId) return fail(res, '登录已过期，请重新登录')

    const body = await readBody(req)
    const text = String(body.content || '').trim()
    if (!text) return fail(res, '说点什么再发送吧')
    if (text.length > 1000) return fail(res, '一次最多发送 1000 个字')

    let session = consultSessions.find(
      (s) => String(s.id) === String(body.sessionId) && s.userId === userId
    )
    if (!session) {
      session = {
        id: Math.max(0, ...consultSessions.map((s) => s.id)) + 1,
        userId,
        sessionTitle: `小暖助手 - ${now().replace(/-/g, '/')}`,
        startedAt: now(),
        lastEmotionAnalysis: null,
        lastEmotionUpdatedAt: null,
      }
      consultSessions.push(session)
    }

    const history = consultMessages.filter((m) => m.sessionId === session.id).length
    const before = buildUserState(userId)
    const { analysis, reply } = analyzeEmotion(text, history + 1)
    const memory = buildMemory(before, analysis)

    let nextId = Math.max(0, ...consultMessages.map((m) => m.id)) + 1
    const userMessage = {
      id: nextId++,
      sessionId: session.id,
      senderType: 1,
      messageType: 1,
      content: text,
      emotionTag: null,
      aiModel: null,
      createdAt: now(),
    }
    const aiMessage = {
      id: nextId,
      sessionId: session.id,
      senderType: 2,
      messageType: 1,
      content: memory.text ? `${memory.text}\n\n${reply}` : reply,
      emotionTag: analysis.label,
      aiModel: 'nailong-local',
      createdAt: now(),
    }
    consultMessages.push(userMessage, aiMessage)

    session.lastEmotionAnalysis = analysis
    session.lastEmotionUpdatedAt = now()

    return ok(res, {
      sessionId: session.id,
      sessionTitle: session.sessionTitle,
      startedAt: session.startedAt,
      reply: {
        id: aiMessage.id,
        content: aiMessage.content,
        createdAt: aiMessage.createdAt,
        emotionLabel: analysis.label,
        riskLevel: analysis.riskLevel,
      },
      analysis,
      state: buildUserState(userId),
      memory: { used: memory.used, notes: memory.notes },
      messageCount: history + 2,
    })
  },

  /* ---------------- 情绪日记 ---------------- */

  /**
   * 日记分页（API.md 5.1）
   * body: { params: { currentPage, size, startDate, endDate, dominantEmotion, riskLevel } }
   */
  'POST /diary/page': async (req, res) => {
    const params = await readParams(req)
    const list = emotionDiaries
      .filter((d) => isBlank(params.startDate) || d.diaryDate >= params.startDate)
      .filter((d) => isBlank(params.endDate) || d.diaryDate <= params.endDate)
      .filter((d) => isBlank(params.dominantEmotion) || d.dominantEmotion === params.dominantEmotion)
      .filter((d) => isBlank(params.riskLevel) || (d.aiEmotionAnalysis && String(d.aiEmotionAnalysis.riskLevel) === String(params.riskLevel)))
      .sort((a, b) => new Date(b.diaryDate) - new Date(a.diaryDate))
      .map((d) => {
        const user = users.find((u) => u.id === d.userId)
        return { ...d, userNickname: user?.nickname ?? null, userAvatar: user?.avatar ?? null }
      })

    return ok(res, paginate(list, params))
  },

  /**
   * 新增情绪日记（情绪识别页「记录本次情绪」用）。
   * 同一天重复提交时直接覆盖当天记录，方便演示；正式后端可按 API.md 5.3 改为报错。
   */
  'POST /diary/save': async (req, res) => {
    const body = await readBody(req)
    const userId = sessions.get(getToken(req)) ?? 1
    const diaryDate = body.diaryDate || new Date().toISOString().slice(0, 10)
    const moodScore = Math.min(10, Math.max(1, Number(body.moodScore) || 5))

    const analysis = body.aiEmotionAnalysis || null
    const existing = emotionDiaries.find(
      (d) => d.userId === userId && d.diaryDate === diaryDate
    )

    const payload = {
      userId,
      diaryDate,
      moodScore,
      dominantEmotion: body.dominantEmotion || '平静',
      emotionTriggers: body.emotionTriggers || '情绪识别打卡',
      diaryContent: body.diaryContent || '通过摄像头情绪识别记录本次心情。',
      sleepQuality: Number(body.sleepQuality) || 3,
      stressLevel: Number(body.stressLevel) || 2,
      aiEmotionAnalysis: analysis,
      aiAnalysisUpdatedAt: analysis ? now() : null,
      updatedAt: now(),
    }

    if (existing) {
      Object.assign(existing, payload)
      return ok(res, existing)
    }

    const diary = {
      id: Math.max(0, ...emotionDiaries.map((d) => d.id)) + 1,
      ...payload,
      createdAt: now(),
    }
    emotionDiaries.push(diary)
    return ok(res, diary)
  },

  /**
   * 文件上传（multipart/form-data）
   * 字段：file / businessType / businessId / businessField
   * 返回：{ id, filePath, originalName }，filePath 回填到业务表
   */
  'POST /file/upload': async (req, res) => {
    const buffer = await readRawBody(req)
    const { fields, files } = parseMultipart(buffer, req.headers['content-type'])
    const uploaded = files.file

    if (!uploaded || !uploaded.body.length) {
      return fail(res, '请选择要上传的文件')
    }

    // 按业务类型分目录：头像 user_avatar，其余（文章封面）article
    const subDir = fields.businessType === 'USER_AVATAR' ? 'user_avatar' : 'article'
    const ext = path.extname(uploaded.filename) || ''
    const fileName = `${Date.now()}${ext}`

    // 目录名故意沿用 API.md / SQL 里的 "bussiness" 拼写，保持 filePath 一致
    const relDir = path.join('bussiness', subDir)
    const fullDir = path.join(UPLOAD_DIR, relDir)
    fs.mkdirSync(fullDir, { recursive: true })
    fs.writeFileSync(path.join(fullDir, fileName), uploaded.body)

    const filePath = `/files/${relDir.split(path.sep).join('/')}/${fileName}`
    return ok(res, {
      id: ++fileIdSeq,
      filePath,
      originalName: uploaded.filename,
    })
  },

  /** 健康检查，用来确认服务活着 */
  'GET /health': (req, res) =>
    ok(res, {
      status: 'ok',
      users: users.length,
      categories: categories.length,
      articles: articles.length,
    }),

  /* ---------------- 数据看板（dashboard.vue） ---------------- */

  'POST /dashboard/overview': (req, res) => {
    const diaries = [...emotionDiaries].sort((a, b) =>
      a.diaryDate.localeCompare(b.diaryDate)
    )
    // 待审核 / 已禁用账号不算活跃用户
    const usersList = users.filter((u) => u.userType === 1 && u.status === 1)

    // 情绪趋势：按日记日期聚合平均心情分。数据不是连续日期，
    // 所以取「有记录的最近 8 天」，而不是按今天倒推 7 天（那样会全是 0）。
    const trendMap = new Map()
    for (const d of diaries) {
      const item = trendMap.get(d.diaryDate) || { date: d.diaryDate, score: 0, count: 0 }
      item.score += d.moodScore
      item.count += 1
      trendMap.set(d.diaryDate, item)
    }
    const moodTrend = [...trendMap.values()]
      .slice(-8)
      .map((i) => ({ date: i.date, score: Number((i.score / i.count).toFixed(1)), count: i.count }))

    // 情绪分布：按 dominantEmotion 统计出现次数
    const emotionCount = new Map()
    for (const d of diaries) {
      emotionCount.set(d.dominantEmotion, (emotionCount.get(d.dominantEmotion) || 0) + 1)
    }
    const emotionDistribution = [...emotionCount.entries()]
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count)

    // 风险分布：0 稳定 / 1 关注 / 2 需疏导 / 3 高风险
    const riskDistribution = [0, 0, 0, 0]
    let highRiskCount = 0
    for (const d of diaries) {
      const level = d.aiEmotionAnalysis?.riskLevel ?? 0
      const idx = Math.min(3, Math.max(0, Number(level) || 0))
      riskDistribution[idx] += 1
      if (idx >= 2) highRiskCount += 1
    }

    const withUser = (d) => {
      const user = users.find((u) => u.id === d.userId)
      return { ...d, userNickname: user?.nickname ?? null, userAvatar: user?.avatar ?? null }
    }

    const highRiskDiaries = diaries
      .filter((d) => (d.aiEmotionAnalysis?.riskLevel ?? 0) >= 2)
      .sort((a, b) => b.diaryDate.localeCompare(a.diaryDate))
      .slice(0, 5)
      .map(withUser)

    const recentSessions = [...consultSessions]
      .sort((a, b) => new Date(b.startedAt) - new Date(a.startedAt))
      .slice(0, 5)
      .map((s) => {
        const user = users.find((u) => u.id === s.userId)
        return {
          id: s.id,
          sessionTitle: s.sessionTitle,
          startedAt: s.startedAt,
          messageCount: s.messageCount,
          riskLevel: s.lastEmotionAnalysis?.riskLevel ?? 0,
          emotionLabel: s.lastEmotionAnalysis?.label ?? '平静',
          userNickname: user?.nickname ?? null,
          userAvatar: user?.avatar ?? null,
        }
      })

    return ok(res, {
      stats: {
        userCount: usersList.length,
        articleCount: articles.length,
        sessionCount: consultSessions.length,
        diaryCount: diaries.length,
        highRiskCount,
        avgMoodScore: diaries.length
          ? Number((diaries.reduce((s, d) => s + d.moodScore, 0) / diaries.length).toFixed(1))
          : 0,
      },
      moodTrend,
      emotionDistribution,
      riskDistribution,
      highRiskDiaries,
      recentSessions,
    })
  },
}

/* ------------------------------------------------------------------ *
 * 服务
 * ------------------------------------------------------------------ */

const log = (method, url, status, extra = '') => {
  const time = new Date().toTimeString().slice(0, 8)
  console.log(`[${time}] ${method} ${url} -> ${status} ${extra}`.trim())
}

const server = createServer(async (req, res) => {
  const { pathname } = new URL(req.url, `http://localhost:${PORT}`)

  if (req.method === 'OPTIONS') {
    return send(res, 204, {})
  }

  // 静态文件：上传成功后返回的 /files/... 路径直接从 uploads 目录取图
  if (req.method === 'GET' && pathname.startsWith('/files/')) {
    const filePath = path.join(UPLOAD_DIR, pathname.replace(/^\/files\//, ''))
    // 防目录穿越：解析后的真实路径必须还在 UPLOAD_DIR 里
    if (!filePath.startsWith(UPLOAD_DIR)) {
      res.writeHead(403)
      return res.end('Forbidden')
    }
    if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
      const mimeTypes = {
        '.jpg': 'image/jpeg',
        '.jpeg': 'image/jpeg',
        '.png': 'image/png',
        '.gif': 'image/gif',
        '.webp': 'image/webp',
      }
      res.writeHead(200, {
        'Content-Type': mimeTypes[path.extname(filePath).toLowerCase()] || 'application/octet-stream',
      })
      log(req.method, pathname, 200)
      return fs.createReadStream(filePath).pipe(res)
    }
    // 种子里引用了库里上传文件的路径，但 Mock 没有这些实体文件。
    // 返回一张奶龙占位图，避免页面出现一片 404 和破图。
    const placeholder = `<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" viewBox="0 0 120 120">
      <rect width="120" height="120" rx="24" fill="#ffd93b"/>
      <circle cx="42" cy="52" r="12" fill="#9bc98a" stroke="#2b2a26" stroke-width="4"/>
      <circle cx="78" cy="52" r="12" fill="#9bc98a" stroke="#2b2a26" stroke-width="4"/>
      <circle cx="42" cy="56" r="4" fill="#2b2a26"/><circle cx="78" cy="56" r="4" fill="#2b2a26"/>
      <path d="M40 84 Q60 98 80 84" fill="none" stroke="#2b2a26" stroke-width="5" stroke-linecap="round"/>
    </svg>`
    res.writeHead(200, { 'Content-Type': 'image/svg+xml; charset=utf-8' })
    log(req.method, pathname, 200, '(placeholder)')
    return res.end(placeholder)
  }

  // 兼容两种前缀：vite 代理没写 rewrite，浏览器发的是 /api/user/login，
  // 转发到后端后仍是 /api/user/login；这里统一剥掉 /api 再匹配路由，
  // 这样将来后端真的去掉或保留前缀都不会 404。
  const routePath = pathname.replace(/^\/api/, '') || '/'
  const handler = routes[`${req.method} ${routePath}`]

  if (!handler) {
    log(req.method, pathname, 404)
    return send(res, 404, { code: 404, msg: `接口不存在: ${req.method} ${pathname}` })
  }

  try {
    await handler(req, res)
    log(req.method, pathname, res.statusCode)
  } catch (err) {
    log(req.method, pathname, 500, err.message)
    send(res, 500, { code: 500, msg: '服务器内部错误' })
  }
})

server.listen(PORT, () => {
  console.log('')
  console.log('  奶龙心理健康 Mock 后端已启动')
  console.log(`  地址: http://localhost:${PORT}`)
  console.log('')
  console.log('  测试账号:')
  users.forEach((u) => {
    console.log(`    ${u.username} / ${u.password}   (userType=${u.userType})`)
  })
  console.log('')
  console.log('  已实现接口:')
  console.log('    POST /api/user/login               POST /api/user/register')
  console.log('    GET  /api/user/info                POST /api/user/page')
  console.log('    POST /api/knowledge/category/tree  POST /api/knowledge/category/list')
  console.log('    POST /api/knowledge/category/save  POST /api/knowledge/category/update')
  console.log('    POST /api/knowledge/category/delete')
  console.log('    POST /api/knowledge/article/page   POST /api/knowledge/article/detail')
  console.log('    POST /api/knowledge/article/save   POST /api/knowledge/article/update')
  console.log('    POST /api/knowledge/article/delete POST /api/knowledge/article/status')
  console.log('    GET  /api/health')
  console.log('')
  console.log('  完整接口清单见 mock-server/API.md')
  console.log('')
  console.log('  Mock server updated with SQL data')
})
