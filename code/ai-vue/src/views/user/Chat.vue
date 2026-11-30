<template>
  <div class="u-page chat-page">
    <div class="chat-card">
      <header class="chat-head">
        <div class="chat-title">
          <span class="chat-avatar">🐲</span>
          <div>
            <b>小暖助手</b>
            <span>奶龙心理健康 · 随时陪你说说话</span>
          </div>
        </div>

        <div class="chat-tools">
          <el-select
            v-model="sessionId"
            class="session-select"
            placeholder="选择对话"
            size="small"
            :teleported="true"
            @change="openSession"
          >
            <el-option
              v-for="s in sessions"
              :key="s.id"
              :label="s.sessionTitle"
              :value="s.id"
            />
          </el-select>
          <el-button size="small" round @click="newChat">新对话</el-button>
        </div>
      </header>

      <!-- 情绪记忆条：把服务端算好的状态直接摆出来，让「奶龙记得你」可见 -->
      <div v-if="state.hasHistory" class="memory-bar">
        <span class="memory-badge">🧠 奶龙记得</span>
        <div class="memory-body">
          <p class="memory-summary">{{ state.summary }}</p>
          <div class="memory-tags">
            <span v-if="state.latest" class="m-tag">
              {{ state.latest.icon }} 最近：{{ state.latest.label }}
            </span>
            <span v-if="state.negativeStreak >= 2" class="m-tag warn">
              连续 {{ state.negativeStreak }} 天情绪偏低
            </span>
            <span class="m-tag" :class="`trend-${state.trend}`">{{ state.trendText }}</span>
          </div>
        </div>
        <div class="mood-bars" :title="`最近 ${state.timeline.length} 次记录的心情`">
          <i
            v-for="(point, i) in state.timeline"
            :key="i"
            :style="{ height: barHeight(point.score), background: barColor(point.score) }"
            :title="`${point.date} · ${point.label} · ${point.score}/100`"
          ></i>
        </div>
      </div>

      <div ref="listEl" v-loading="loadingHistory" class="chat-list">
        <div v-if="!messages.length" class="chat-welcome">
          <span class="welcome-emoji">{{ state.hasHistory ? '🐲' : '👋' }}</span>
          <h2>{{ welcomeTitle }}</h2>
          <p class="welcome-text">{{ welcome }}</p>
          <div class="prompts">
            <button v-for="p in prompts" :key="p" class="prompt" @click="usePrompt(p)">
              {{ p }}
            </button>
          </div>
        </div>

        <div
          v-for="(m, i) in messages"
          :key="m.id || i"
          class="msg"
          :class="m.role === 'user' ? 'msg-user' : 'msg-ai'"
        >
          <span v-if="m.role === 'ai'" class="msg-avatar">🐲</span>
          <div class="bubble-wrap">
            <div
              class="bubble"
              :class="{ 'bubble-crisis': m.role === 'ai' && m.riskLevel >= 3 }"
              v-html="format(m.content)"
            ></div>
            <div v-if="m.role === 'ai' && m.emotionLabel" class="msg-meta">
              <span class="emotion-chip">{{ m.emotionLabel }}</span>
              <span>{{ m.createdAt }}</span>
            </div>
            <div v-if="m.role === 'ai' && m.memoryNote" class="memory-note">
              🧠 这条回复参考了：{{ m.memoryNote }}
            </div>
            <div v-if="m.role === 'ai' && m.riskLevel >= 2" class="crisis-tip">
              {{ m.riskLevel >= 3
                ? '检测到高风险表达：请立即联系身边信任的人，并拨打 12356 心理援助热线（24 小时）。'
                : '奶龙建议：如果这种状态持续两周以上，可以找学校心理中心的老师聊聊。' }}
            </div>
          </div>
        </div>

        <div v-if="sending" class="msg msg-ai">
          <span class="msg-avatar">🐲</span>
          <div class="bubble typing"><i></i><i></i><i></i></div>
        </div>
      </div>

      <footer class="chat-input">
        <el-input
          v-model="draft"
          type="textarea"
          :autosize="{ minRows: 2, maxRows: 5 }"
          maxlength="1000"
          placeholder="说说你现在的心情…（Enter 发送，Shift + Enter 换行）"
          @keydown.enter.exact.prevent="send"
        />
        <div class="input-side">
          <span class="input-tip">内容仅用于本地情绪陪伴，不做诊断</span>
          <el-button type="primary" round :loading="sending" :disabled="!draft.trim()" @click="send">
            发送
          </el-button>
        </div>
      </footer>
    </div>
  </div>
</template>

<script setup>
import { computed, nextTick, onMounted, ref } from 'vue'
import { getChatHistory, getMySessions, getMyState, sendChat } from '@/api/user'

const sessions = ref([])
const sessionId = ref(null)
const messages = ref([])
const draft = ref('')
const sending = ref(false)
const loadingHistory = ref(false)
const listEl = ref(null)

const DEFAULT_WELCOME =
  '可以和我聊今天的心情、学习压力、人际关系，或者任何想不通的事。\n我不是医生，但我会认真听你说。'

/** 服务端算好的情绪记忆快照，页面一进来就拉一次，发完消息再刷新 */
const state = ref(emptyState())
const welcome = ref(DEFAULT_WELCOME)

function emptyState() {
  return {
    hasHistory: false,
    trend: 'unknown',
    trendText: '',
    negativeStreak: 0,
    topTriggers: [],
    timeline: [],
    latest: null,
    summary: '',
  }
}

/** 引导语跟着最近的情绪走，比固定四条更贴状态 */
const PROMPTS_BY_EMOTION = {
  焦虑: ['还是有点焦虑，睡不着', '一安静下来就胡思乱想', '能教我放松一下吗'],
  悲伤: ['还是有点难过', '想说说发生了什么', '一个人待着很难受'],
  低落: ['还是有点难过', '想说说发生了什么', '一个人待着很难受'],
  愤怒: ['刚吵完架，还在气', '想吐槽一件憋屈的事'],
  疲惫: ['最近好累，有点撑不住', '总是睡不够'],
  开心: ['有件开心的事想分享', '想把这份好心情记下来'],
}

const prompts = computed(() => {
  const label = state.value.latest?.label
  if (state.value.hasHistory && PROMPTS_BY_EMOTION[label]) {
    return PROMPTS_BY_EMOTION[label]
  }
  return ['我今天有点累', '最近压力好大，睡不好', '和室友闹矛盾了', '有一件开心的事想分享']
})

// 标题和正文口径要一致：正文说「好久不见」，标题就别再说「又见面啦」
const welcomeTitle = computed(() => {
  if (!state.value.hasHistory) return '你好，我是奶龙的小暖助手'
  return Number(state.value.daysAgo) > 30 ? '好久不见，我还记得' : '又见面啦，我还记得'
})

onMounted(async () => {
  await loadState()
  await loadSessions()
  if (sessions.value.length) {
    sessionId.value = sessions.value[0].id
    await openSession()
  }
})

const loadState = async () => {
  try {
    const data = await getMyState()
    if (data?.state) state.value = data.state
    welcome.value = data?.welcome || DEFAULT_WELCOME
  } catch {
    // 老后端没有 /consult/state 时退回默认开场白，页面不能因此空掉
    welcome.value = DEFAULT_WELCOME
  }
}

const loadSessions = async () => {
  try {
    const data = await getMySessions({ currentPage: 1, size: 50 })
    sessions.value = data?.records || []
  } catch {
    sessions.value = []
  }
}

const openSession = async () => {
  if (!sessionId.value) return
  loadingHistory.value = true
  try {
    const data = await getChatHistory(sessionId.value)
    messages.value = (data?.messages || []).map(toMessage)
    scrollToBottom()
  } finally {
    loadingHistory.value = false
  }
}

const toMessage = (m) => ({
  id: m.id,
  role: m.senderType === 1 ? 'user' : 'ai',
  content: m.content,
  createdAt: m.createdAt,
  emotionLabel: m.senderType === 1 ? '' : m.emotionTag || '',
  // 历史消息没有回放记忆依据，只有本次新回复会带
  memoryNote: '',
})

const newChat = () => {
  sessionId.value = null
  messages.value = []
  draft.value = ''
}

const usePrompt = (text) => {
  draft.value = text
  send()
}

const send = async () => {
  const content = draft.value.trim()
  if (!content || sending.value) return

  messages.value.push({ role: 'user', content, createdAt: nowText() })
  draft.value = ''
  sending.value = true
  scrollToBottom()

  try {
    const data = await sendChat({ sessionId: sessionId.value, content })
    sessionId.value = data.sessionId
    const reply = data.reply || {}
    messages.value.push({
      id: reply.id,
      role: 'ai',
      content: reply.content || '我在。',
      createdAt: reply.createdAt || nowText(),
      emotionLabel: reply.emotionLabel || data.analysis?.label || '',
      riskLevel: Number(reply.riskLevel ?? data.analysis?.riskLevel ?? 0),
      // 后端说这条回复引用了历史，就把依据摆出来，让「记忆」不是空口宣传
      memoryNote: data.memory?.used ? data.memory.notes?.[0] || '最近的情绪记录' : '',
    })
    // 用回复里带的最新快照刷新顶部状态条，不用再发一次请求
    if (data.state) state.value = data.state
    loadSessions()
  } catch {
    // request.js 已提示具体错误，这里保留用户输入的内容在气泡里
  } finally {
    sending.value = false
    scrollToBottom()
  }
}

const scrollToBottom = async () => {
  await nextTick()
  const el = listEl.value
  if (el) el.scrollTop = el.scrollHeight
}

const nowText = () => {
  const d = new Date()
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`
}

/** 迷你情绪条：分数越高柱子越高，颜色按心情分段 */
const barHeight = (score) => `${Math.max(16, Math.min(100, Number(score) || 0))}%`
const barColor = (score) => {
  const value = Number(score) || 0
  if (value >= 60) return '#8fbf7a'
  if (value >= 45) return '#f2c94c'
  return '#e08a6f'
}

/** 内容来自后端模板，只把换行和 **加粗** 转成基础 HTML，其余全部转义 */
const format = (text) => {
  const escaped = String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
  return escaped
    .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
    .replace(/\n/g, '<br />')
}
</script>

<style lang="scss" scoped>
@use '@/styles/user.scss';

.chat-page {
  max-width: 900px;
}

.chat-card {
  display: flex;
  flex-direction: column;
  height: calc(100vh - 150px);
  min-height: 520px;
  background: #fff;
  border: 1px solid #ece5d2;
  border-radius: 22px;
  overflow: hidden;
  box-shadow: 0 10px 26px rgba(74, 60, 20, 0.07);
}

.chat-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 14px 18px;
  background: linear-gradient(100deg, #fff6cc, #ffd93b);
  border-bottom: 1px solid #ecd67f;
}

.chat-title {
  display: flex;
  align-items: center;
  gap: 10px;

  div {
    display: flex;
    flex-direction: column;
    line-height: 1.35;
  }

  b {
    font-size: 15px;
    color: #2b2a26;
  }

  span {
    font-size: 11px;
    color: #7a6414;
  }
}

.chat-avatar {
  width: 38px;
  height: 38px;
  display: grid;
  place-items: center;
  font-size: 22px;
  background: #fffdf4;
  border: 2px solid #2b2a26;
  border-radius: 50%;
}

.chat-tools {
  display: flex;
  align-items: center;
  gap: 8px;
}

.session-select {
  width: 190px;

  :deep(.el-select__wrapper) {
    background: rgba(255, 255, 255, 0.75);
  }
}

.chat-list {
  flex: 1;
  overflow-y: auto;
  padding: 20px 18px;
  background:
    radial-gradient(circle at 8% 8%, rgba(255, 217, 59, 0.1), transparent 32%),
    #fffdf8;
}

/* ---------------- 情绪记忆条 ---------------- */
.memory-bar {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 18px;
  background: linear-gradient(100deg, #fffaf0, #fff5df);
  border-bottom: 1px solid #f0e5c8;
}

.memory-badge {
  flex-shrink: 0;
  padding: 3px 10px;
  font-size: 11px;
  font-weight: 700;
  color: #7a6414;
  white-space: nowrap;
  background: #fff0b8;
  border: 1px solid #ecd67f;
  border-radius: 999px;
}

.memory-body {
  flex: 1;
  min-width: 0;
}

.memory-summary {
  margin: 0;
  overflow: hidden;
  font-size: 12px;
  line-height: 1.6;
  color: #6f6329;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.memory-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 4px;
}

.m-tag {
  padding: 1px 8px;
  font-size: 11px;
  color: #7a6414;
  background: rgba(255, 255, 255, 0.85);
  border: 1px solid #efe0b4;
  border-radius: 999px;

  &.warn,
  &.trend-worsening {
    color: #a8551f;
    background: #fff3ec;
    border-color: #f3c9b4;
  }

  &.trend-improving {
    color: #3f7a3a;
    background: #f0f8ec;
    border-color: #cbe3c0;
  }
}

.mood-bars {
  flex-shrink: 0;
  display: flex;
  align-items: flex-end;
  gap: 3px;
  width: 96px;
  height: 30px;

  i {
    flex: 1;
    min-height: 4px;
    border-radius: 2px 2px 1px 1px;
    transition: height 0.25s ease;
  }
}

.chat-welcome {
  max-width: 520px;
  margin: 40px auto;
  text-align: center;

  h2 {
    margin: 8px 0;
    font-size: 20px;
    color: #2b2a26;
  }

  p {
    margin: 0 0 18px;
    color: #8a8577;
    font-size: 13px;
    line-height: 1.9;
  }
}

.welcome-emoji {
  font-size: 42px;
}

.welcome-text {
  white-space: pre-line;
}

.prompts {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 8px;
}

.prompt {
  padding: 7px 14px;
  border: 1px solid #e6dbb8;
  border-radius: 999px;
  background: #fff;
  color: #6f6329;
  font-size: 12px;
  cursor: pointer;
  font-family: inherit;

  &:hover {
    background: #fff6cf;
    border-color: #e6cf6d;
  }
}

.msg {
  display: flex;
  gap: 8px;
  margin-bottom: 16px;
}

.msg-user {
  justify-content: flex-end;

  .bubble {
    background: #ffd93b;
    border: 1px solid #ecd67f;
    border-bottom-right-radius: 6px;
  }
}

.msg-ai {
  .bubble {
    background: #fff;
    border: 1px solid #ece5d2;
    border-bottom-left-radius: 6px;
  }
}

.msg-avatar {
  flex-shrink: 0;
  width: 30px;
  height: 30px;
  display: grid;
  place-items: center;
  font-size: 17px;
  border-radius: 50%;
  background: #fff6cf;
  border: 1px solid #ecd67f;
}

.bubble-wrap {
  max-width: 78%;
  min-width: 0;
}

.bubble {
  padding: 11px 14px;
  border-radius: 16px;
  font-size: 14px;
  line-height: 1.8;
  color: #2b2a26;
  word-break: break-word;

  :deep(b) {
    color: #9a3b1f;
  }
}

.bubble-crisis {
  border-color: #f0b4a8 !important;
  background: #fff3f0 !important;
}

.msg-meta {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 5px;
  font-size: 11px;
  color: #a19a88;
}

.emotion-chip {
  padding: 1px 8px;
  border-radius: 999px;
  background: #fff6cf;
  color: #7a6414;
}

/* 这条回复引用了哪段历史 */
.memory-note {
  display: inline-block;
  margin-top: 6px;
  padding: 3px 8px;
  font-size: 11px;
  color: #9a8a5a;
  background: #fffaf0;
  border: 1px dashed #ecd67f;
  border-radius: 8px;
}

.crisis-tip {
  margin-top: 8px;
  padding: 9px 12px;
  border-left: 3px solid #d03b3b;
  border-radius: 8px;
  background: #fff3f0;
  color: #a02c2c;
  font-size: 12px;
  line-height: 1.7;
}

.typing {
  display: flex;
  gap: 4px;
  padding: 14px 16px;

  i {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: #b8ae8c;
    animation: blink 1.2s infinite ease-in-out;

    &:nth-child(2) {
      animation-delay: 0.15s;
    }

    &:nth-child(3) {
      animation-delay: 0.3s;
    }
  }
}

@keyframes blink {
  0%,
  80%,
  100% {
    opacity: 0.25;
    transform: translateY(0);
  }

  40% {
    opacity: 1;
    transform: translateY(-2px);
  }
}

.chat-input {
  padding: 12px 16px 14px;
  border-top: 1px solid #f0e9d8;
  background: #fff;

  :deep(.el-textarea__inner) {
    resize: none;
    border-radius: 14px;
    padding: 10px 12px;
    font-family: inherit;
  }
}

.input-side {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-top: 8px;
}

.input-tip {
  font-size: 11px;
  color: #a19a88;
}

@media (max-width: 640px) {
  .chat-card {
    height: calc(100vh - 132px);
    border-radius: 16px;
  }

  .chat-head {
    flex-wrap: wrap;
  }

  .session-select {
    width: 140px;
  }

  .bubble-wrap {
    max-width: 84%;
  }

  .memory-bar {
    flex-wrap: wrap;
    padding: 10px 14px;
  }

  .mood-bars {
    display: none;
  }
}
</style>
