<template>
  <div class="u-page">
    <section class="hero">
      <div class="hero-main">
        <p class="hero-eyebrow">🐲 奶龙陪着你</p>
        <h1 class="hero-title">{{ greeting }}，{{ nickname }}</h1>
        <p class="hero-desc">
          今天也不用着急，慢慢来就好。记录一下心情，或者和奶龙聊两句，都是很好的开始。
        </p>
        <div class="hero-actions">
          <el-button type="primary" size="large" round @click="go('/user/chat')">
            和奶龙聊聊
          </el-button>
          <el-button size="large" round @click="go('/user/diary')">记录今天的心情</el-button>
        </div>
      </div>
      <div class="hero-mood">
        <span class="hero-mood-emoji">{{ moodEmoji }}</span>
        <b>{{ latestMoodText }}</b>
        <span class="hero-mood-sub">最近一次记录</span>
      </div>
    </section>

    <section class="quick">
      <button v-for="item in quickEntries" :key="item.path" class="quick-card" @click="go(item.path)">
        <span class="quick-icon">{{ item.icon }}</span>
        <div>
          <b>{{ item.title }}</b>
          <p>{{ item.desc }}</p>
        </div>
      </button>
    </section>

    <div class="columns">
      <section class="u-card">
        <header class="block-head">
          <h2 class="u-title">最近的心情</h2>
          <router-link class="more" to="/user/diary">全部 {{ diaryTotal }} 条 →</router-link>
        </header>

        <div v-if="!diaries.length" class="empty">
          <span>🌱</span>
          <p>还没有情绪记录，今天写第一条吧。</p>
          <el-button round size="small" @click="go('/user/diary')">去记录</el-button>
        </div>

        <ul v-else class="diary-list">
          <li v-for="d in diaries" :key="d.id" class="diary-item">
            <span class="diary-emoji">{{ emojiOf(d.dominantEmotion) }}</span>
            <div class="diary-body">
              <div class="diary-top">
                <b>{{ d.diaryDate }}</b>
                <span class="diary-tag">{{ d.dominantEmotion || '平静' }}</span>
                <span class="diary-score" :style="{ color: moodColor(d.moodScore) }">
                  {{ d.moodScore }}/10
                </span>
              </div>
              <p class="diary-text">{{ d.diaryContent || '今天没有写正文，只记录了心情。' }}</p>
            </div>
          </li>
        </ul>
      </section>

      <section class="u-card">
        <header class="block-head">
          <h2 class="u-title">读一点</h2>
          <router-link class="more" to="/user/articles">更多文章 →</router-link>
        </header>

        <div v-if="!articles.length" class="empty">
          <span>📚</span>
          <p>文章还在整理中，晚点来看看。</p>
        </div>

        <ul v-else class="article-list">
          <li
            v-for="a in articles"
            :key="a.id"
            class="article-item"
            @click="go(`/user/articles/${a.id}`)"
          >
            <span class="article-cover">{{ coverEmoji(a.categoryName) }}</span>
            <div>
              <b>{{ a.title }}</b>
              <p>{{ a.summary || '点击阅读全文' }}</p>
              <span class="article-meta">{{ a.categoryName || '心理健康' }} · {{ a.readCount || 0 }} 次阅读</span>
            </div>
          </li>
        </ul>
      </section>
    </div>
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { getMyDiaries } from '@/api/user'
import { getArticlePage } from '@/api/user'

const router = useRouter()

let user = {}
try {
  user = JSON.parse(localStorage.getItem('userInfo') || '{}') || {}
} catch {
  user = {}
}
const nickname = computed(() => user.nickname || user.username || '同学')

const hour = new Date().getHours()
const greeting = hour < 6 ? '夜深了' : hour < 11 ? '早上好' : hour < 14 ? '中午好' : hour < 18 ? '下午好' : '晚上好'

const quickEntries = [
  { path: '/user/chat', icon: '💬', title: 'AI 问答', desc: '小暖助手随时听你说' },
  { path: '/user/recognition', icon: '📷', title: '情绪识别', desc: '摄像头看看今天的心情' },
  { path: '/user/diary', icon: '📔', title: '情绪日记', desc: '记录心情、睡眠和压力' },
  { path: '/user/articles', icon: '📚', title: '知识文章', desc: '读懂情绪，也读懂自己' },
]

const diaries = ref([])
const diaryTotal = ref(0)
const articles = ref([])

const latestMoodText = computed(() => {
  const d = diaries.value[0]
  if (!d) return '还没有记录'
  return `${d.dominantEmotion || '平静'} · ${d.moodScore}/10`
})

const moodEmoji = computed(() => emojiOf(diaries.value[0]?.dominantEmotion))

onMounted(async () => {
  try {
    const [diaryPage, articlePage] = await Promise.all([
      getMyDiaries({ currentPage: 1, size: 3 }),
      getArticlePage({ currentPage: 1, size: 3, status: 1 }),
    ])
    diaries.value = diaryPage?.records || []
    diaryTotal.value = diaryPage?.total || 0
    articles.value = articlePage?.records || []
  } catch {
    // request.js 已提示
  }
})

const go = (path) => router.push(path)

const EMOJI = {
  开心: '😊',
  愉快: '😄',
  兴奋: '🤩',
  平静: '😐',
  焦虑: '😟',
  悲伤: '😢',
  难过: '😢',
  生气: '😠',
  疲惫: '😴',
  紧张: '😰',
  害怕: '😨',
}
const emojiOf = (name) => EMOJI[name] || '🐲'

const moodColor = (score) => {
  const n = Number(score) || 0
  if (n >= 8) return '#0ca30c'
  if (n >= 6) return '#e5a100'
  if (n >= 4) return '#ec835a'
  return '#d03b3b'
}

const coverEmoji = (category) => {
  if (!category) return '📖'
  if (category.includes('情绪')) return '🌤️'
  if (category.includes('压力')) return '🫧'
  if (category.includes('人际')) return '🫂'
  return '🌱'
}
</script>

<style lang="scss" scoped>
@use '@/styles/user.scss';

.hero {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 24px;
  padding: 30px 32px;
  border: 2px solid #2b2a26;
  border-radius: 26px;
  background:
    radial-gradient(circle at 88% 12%, rgba(255, 255, 255, 0.9), transparent 40%),
    linear-gradient(120deg, #fff0a8 0%, #ffd93b 58%, #ffc93b 100%);
  box-shadow: 8px 8px 0 rgba(43, 42, 38, 0.14);
}

.hero-eyebrow {
  margin: 0 0 8px;
  font-size: 13px;
  color: #6b5a13;
  font-weight: 700;
}

.hero-title {
  margin: 0;
  font-size: 30px;
  line-height: 1.3;
  color: #2b2a26;
  letter-spacing: 0.3px;
}

.hero-desc {
  margin: 10px 0 20px;
  max-width: 520px;
  color: #5f5116;
  font-size: 14px;
  line-height: 1.8;
}

.hero-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;

  /* 黄色 hero 上必须保持墨黑按钮：全局主题的主按钮是亮黄，
     在这里显式压回去，否则黄底黄按钮会糊成一片。 */
  :deep(.el-button--primary) {
    --el-button-bg-color: #2b2a26;
    --el-button-border-color: #2b2a26;
    --el-button-text-color: #fff;
    --el-button-hover-bg-color: #45443d;
    --el-button-hover-border-color: #45443d;
    --el-button-hover-text-color: #fff;
    --el-button-active-bg-color: #2b2a26;
    --el-button-active-text-color: #fff;
    --el-button-active-border-color: #2b2a26;
    border-width: 1px;
    box-shadow: none;

    &:hover,
    &:active {
      box-shadow: none;
      transform: none;
    }
  }
}

.hero-mood {
  flex-shrink: 0;
  width: 148px;
  padding: 18px 16px;
  border-radius: 20px;
  background: rgba(255, 253, 244, 0.86);
  border: 2px dashed rgba(43, 42, 38, 0.28);
  text-align: center;

  b {
    display: block;
    margin-top: 6px;
    font-size: 15px;
    color: #2b2a26;
  }
}

.hero-mood-emoji {
  font-size: 42px;
  line-height: 1;
}

.hero-mood-sub {
  font-size: 11px;
  color: #8a7c3f;
}

.quick {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 14px;
  margin-top: 20px;
}

.quick-card {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 18px;
  text-align: left;
  border: 1px solid #ece5d2;
  border-radius: 18px;
  background: #fff;
  cursor: pointer;
  font-family: inherit;
  transition: transform 0.16s ease, box-shadow 0.16s ease, border-color 0.16s ease;

  b {
    font-size: 15px;
    color: #2b2a26;
  }

  p {
    margin: 4px 0 0;
    font-size: 12px;
    color: #8a8577;
    line-height: 1.6;
  }

  &:hover {
    transform: translateY(-3px);
    border-color: #e6cf6d;
    box-shadow: 0 10px 20px rgba(74, 60, 20, 0.08);
  }
}

.quick-icon {
  font-size: 24px;
  line-height: 1.2;
}

.columns {
  display: grid;
  grid-template-columns: 1.15fr 1fr;
  gap: 18px;
  margin-top: 20px;
}

.block-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 14px;
}

.more {
  font-size: 12px;
  color: #9a7a12;
  text-decoration: none;

  &:hover {
    text-decoration: underline;
  }
}

.empty {
  padding: 18px 8px;
  text-align: center;
  color: #8a8577;
  font-size: 13px;

  span {
    font-size: 26px;
  }

  p {
    margin: 8px 0 12px;
  }
}

.diary-list,
.article-list {
  list-style: none;
  margin: 0;
  padding: 0;
}

.diary-item {
  display: flex;
  gap: 12px;
  padding: 12px 0;
  border-bottom: 1px dashed #efe8d6;

  &:last-child {
    border-bottom: none;
  }
}

.diary-emoji {
  font-size: 24px;
}

.diary-body {
  min-width: 0;
  flex: 1;
}

.diary-top {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;

  b {
    color: #2b2a26;
  }
}

.diary-tag {
  padding: 1px 8px;
  border-radius: 999px;
  background: #fff6cf;
  color: #7a6414;
  font-size: 11px;
}

.diary-score {
  margin-left: auto;
  font-weight: 700;
  font-size: 13px;
}

.diary-text {
  margin: 5px 0 0;
  font-size: 13px;
  color: #6f6a5c;
  line-height: 1.7;
  overflow: hidden;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}

.article-item {
  display: flex;
  gap: 12px;
  padding: 12px 0;
  border-bottom: 1px dashed #efe8d6;
  cursor: pointer;

  &:last-child {
    border-bottom: none;
  }

  b {
    font-size: 14px;
    color: #2b2a26;
    line-height: 1.5;
  }

  p {
    margin: 4px 0;
    font-size: 12px;
    color: #8a8577;
    line-height: 1.6;
    overflow: hidden;
    display: -webkit-box;
    -webkit-line-clamp: 1;
    -webkit-box-orient: vertical;
  }

  &:hover b {
    color: #9a7a12;
  }
}

.article-cover {
  flex-shrink: 0;
  width: 44px;
  height: 44px;
  display: grid;
  place-items: center;
  font-size: 22px;
  border-radius: 12px;
  background: #fff8d9;
  border: 1px solid #f2e4ae;
}

.article-meta {
  font-size: 11px;
  color: #a19a88;
}

@media (max-width: 900px) {
  .quick {
    grid-template-columns: repeat(2, 1fr);
  }

  .columns {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 640px) {
  .hero {
    flex-direction: column;
    align-items: flex-start;
    padding: 22px 20px;
  }

  .hero-title {
    font-size: 24px;
  }

  .hero-mood {
    width: 100%;
    display: flex;
    align-items: center;
    gap: 12px;
    text-align: left;
  }

  .hero-mood b {
    margin-top: 0;
  }
}
</style>
