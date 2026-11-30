<template>
  <div class="u-page diary-page">
    <header class="page-head">
      <div>
        <h1 class="u-title">情绪日记</h1>
        <p class="u-sub">每天花一分钟，把今天的心情记下来。同一天重复保存会覆盖，方便随时补记。</p>
      </div>
      <div class="head-mood" :style="{ background: moodBg(form.moodScore) }">
        <span>{{ moodEmoji(form.moodScore) }}</span>
        <b>{{ form.moodScore }}/10</b>
      </div>
    </header>

    <div class="diary-cols">
      <section class="u-card form-card">
        <h2 class="card-title">今天的心情</h2>

        <el-form label-position="top" @submit.prevent>
          <el-form-item label="日期">
            <el-date-picker
              v-model="form.diaryDate"
              type="date"
              value-format="YYYY-MM-DD"
              :clearable="false"
              style="width: 100%"
              @change="loadHistory"
            />
          </el-form-item>

          <el-form-item :label="`心情分数 · ${moodLabel(form.moodScore)}`">
            <div class="mood-slider">
              <el-slider v-model="form.moodScore" :min="1" :max="10" :step="1" show-stops />
              <div class="mood-scale">
                <span>😢 很低落</span>
                <span>😐 一般</span>
                <span>😄 很好</span>
              </div>
            </div>
          </el-form-item>

          <el-form-item label="主要情绪">
            <div class="emotion-pick">
              <button
                v-for="e in emotions"
                :key="e"
                type="button"
                class="emotion-opt"
                :class="{ on: form.dominantEmotion === e }"
                @click="form.dominantEmotion = e"
              >
                {{ emojiOf(e) }} {{ e }}
              </button>
            </div>
          </el-form-item>

          <el-form-item label="触发事件 / 关键词">
            <el-input v-model="form.emotionTriggers" maxlength="200" placeholder="例如：考试、和朋友聊天、睡得很好" />
          </el-form-item>

          <el-form-item label="今天发生了什么">
            <el-input
              v-model="form.diaryContent"
              type="textarea"
              :autosize="{ minRows: 4, maxRows: 8 }"
              maxlength="1000"
              show-word-limit
              placeholder="不用组织语言，想到什么写什么就好。"
            />
          </el-form-item>

          <div class="two-col">
            <el-form-item :label="`睡眠质量 · ${sleepLabel(form.sleepQuality)}`">
              <el-rate v-model="form.sleepQuality" :max="5" :low-threshold="2" :high-threshold="4" />
            </el-form-item>
            <el-form-item :label="`压力水平 · ${stressLabel(form.stressLevel)}`">
              <el-rate
                v-model="form.stressLevel"
                :max="5"
                :colors="['#67c23a', '#e5a100', '#d03b3b']"
                :low-threshold="1"
                :high-threshold="3"
              />
            </el-form-item>
          </div>

          <div class="form-actions">
            <el-button type="primary" round :loading="saving" @click="submit">保存这一天</el-button>
            <span class="u-muted">只保存在本地系统里，仅你自己可见。</span>
          </div>
        </el-form>
      </section>

      <section class="u-card history-card">
        <header class="block-head">
          <h2 class="card-title">我的记录</h2>
          <span class="u-muted">共 {{ total }} 天</span>
        </header>

        <div v-loading="loading" class="history-list">
          <div v-if="!loading && !list.length" class="empty">
            <span>🌱</span>
            <p>还没有记录，从今天开始吧。</p>
          </div>

          <article v-for="d in list" :key="d.id" class="history-item">
            <div class="history-side">
              <span class="history-emoji">{{ emojiOf(d.dominantEmotion) }}</span>
              <span class="history-date">{{ shortDate(d.diaryDate) }}</span>
            </div>
            <div class="history-body">
              <div class="history-top">
                <b>{{ d.dominantEmotion || '平静' }}</b>
                <span class="mood-pill" :style="{ color: moodColor(d.moodScore), borderColor: moodColor(d.moodScore) }">
                  {{ d.moodScore }}/10
                </span>
              </div>
              <p class="history-content">{{ d.diaryContent || '（未填写正文）' }}</p>
              <div class="history-meta">
                <span v-if="d.emotionTriggers"># {{ d.emotionTriggers }}</span>
                <span>睡眠 {{ d.sleepQuality }}/5 · 压力 {{ d.stressLevel }}/5</span>
              </div>
            </div>
          </article>
        </div>

        <el-pagination
          v-if="total > pageSize"
          v-model:current-page="currentPage"
          class="pager"
          layout="prev, pager, next"
          :page-size="pageSize"
          :total="total"
          background
          small
          @current-change="loadHistory"
        />
      </section>
    </div>
  </div>
</template>

<script setup>
import { onMounted, reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { getMyDiaries, saveMyDiary } from '@/api/user'

const emotions = ['开心', '平静', '焦虑', '悲伤', '生气', '疲惫', '紧张', '兴奋']

const today = () => {
  const d = new Date()
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

const form = reactive({
  diaryDate: today(),
  moodScore: 6,
  dominantEmotion: '平静',
  emotionTriggers: '',
  diaryContent: '',
  sleepQuality: 3,
  stressLevel: 2,
})

const saving = ref(false)
const loading = ref(false)
const list = ref([])
const total = ref(0)
const currentPage = ref(1)
const pageSize = 6

onMounted(() => {
  loadHistory()
})

async function loadHistory() {
  loading.value = true
  try {
    const data = await getMyDiaries({ currentPage: currentPage.value, size: pageSize })
    list.value = data?.records || []
    total.value = data?.total || 0
  } catch {
    list.value = []
    total.value = 0
  } finally {
    loading.value = false
  }
}

const submit = async () => {
  if (!form.diaryDate) {
    ElMessage.warning('请选择日期')
    return
  }
  saving.value = true
  try {
    await saveMyDiary({ ...form })
    ElMessage.success('已保存，今天的情绪被好好收下了')
    currentPage.value = 1
    await loadHistory()
  } catch {
    // request.js 已提示
  } finally {
    saving.value = false
  }
}

const EMOJI = {
  开心: '😊',
  兴奋: '🤩',
  平静: '😐',
  焦虑: '😟',
  悲伤: '😢',
  生气: '😠',
  疲惫: '😴',
  紧张: '😰',
}
const emojiOf = (name) => EMOJI[name] || '🐲'

const moodEmoji = (score) => {
  const n = Number(score) || 0
  if (n >= 9) return '🤩'
  if (n >= 7) return '😄'
  if (n >= 5) return '🙂'
  if (n >= 3) return '😔'
  return '😢'
}

const moodLabel = (score) => {
  const n = Number(score) || 0
  if (n >= 9) return '非常好'
  if (n >= 7) return '不错'
  if (n >= 5) return '一般'
  if (n >= 3) return '有点低落'
  return '很低落'
}

const moodColor = (score) => {
  const n = Number(score) || 0
  if (n >= 8) return '#0ca30c'
  if (n >= 6) return '#b8860b'
  if (n >= 4) return '#ec835a'
  return '#d03b3b'
}

const moodBg = (score) => {
  const n = Number(score) || 0
  if (n >= 8) return '#eafbe7'
  if (n >= 6) return '#fff6cf'
  if (n >= 4) return '#fff0e8'
  return '#ffecec'
}

const sleepLabel = (v) => ['', '几乎没睡', '睡得不好', '一般', '还不错', '睡得很好'][v] || ''
const stressLabel = (v) => ['', '轻松', '有一点', '中等', '较大', '很大'][v] || ''

const shortDate = (date) => {
  if (!date) return ''
  const [y, m, d] = String(date).split('-')
  return `${Number(m)}/${Number(d)}\n${y}`
}
</script>

<style lang="scss" scoped>
@use '@/styles/user.scss';

.diary-page {
  max-width: 1000px;
}

.page-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 20px;
}

.head-mood {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  min-width: 76px;
  padding: 10px 14px;
  border-radius: 18px;
  border: 1px solid #ece5d2;

  span {
    font-size: 26px;
    line-height: 1;
  }

  b {
    font-size: 12px;
    color: #2b2a26;
  }
}

.diary-cols {
  display: grid;
  grid-template-columns: 1.08fr 1fr;
  gap: 18px;
  align-items: start;
}

.card-title {
  margin: 0 0 14px;
  font-size: 16px;
  font-weight: 800;
  color: #2b2a26;
}

.mood-slider {
  width: 100%;
  padding: 0 4px;

  :deep(.el-slider__bar) {
    background: linear-gradient(90deg, #f3a683, #ffd93b, #7bd88f);
  }

  :deep(.el-slider__runway) {
    background: #f3efe2;
  }
}

.mood-scale {
  display: flex;
  justify-content: space-between;
  margin-top: 2px;
  font-size: 11px;
  color: #a19a88;
}

.emotion-pick {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.emotion-opt {
  padding: 6px 12px;
  border: 1px solid #ece5d2;
  border-radius: 999px;
  background: #fff;
  color: #5c5749;
  font-size: 13px;
  font-family: inherit;
  cursor: pointer;
  transition: all 0.15s ease;

  &:hover {
    border-color: #e6cf6d;
    background: #fffbea;
  }

  &.on {
    background: #ffd93b;
    border-color: #2b2a26;
    color: #2b2a26;
    font-weight: 700;
    box-shadow: 0 2px 0 rgba(43, 42, 38, 0.85);
  }
}

.two-col {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0 18px;
}

.form-actions {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
  margin-top: 4px;

  :deep(.el-button--primary) {
    --el-button-bg-color: #2b2a26;
    --el-button-border-color: #2b2a26;
    --el-button-hover-bg-color: #45443d;
    --el-button-hover-border-color: #45443d;
  }
}

.block-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 10px;
}

.history-list {
  min-height: 160px;
}

.empty {
  padding: 36px 8px;
  text-align: center;
  color: #8a8577;
  font-size: 13px;

  span {
    font-size: 28px;
  }

  p {
    margin: 8px 0 0;
  }
}

.history-item {
  display: flex;
  gap: 12px;
  padding: 14px 0;
  border-bottom: 1px dashed #efe8d6;

  &:last-child {
    border-bottom: none;
  }
}

.history-side {
  flex-shrink: 0;
  width: 52px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
}

.history-emoji {
  font-size: 24px;
  line-height: 1.1;
}

.history-date {
  font-size: 10px;
  line-height: 1.3;
  color: #a19a88;
  text-align: center;
  white-space: pre-line;
}

.history-body {
  min-width: 0;
  flex: 1;
}

.history-top {
  display: flex;
  align-items: center;
  gap: 8px;

  b {
    font-size: 14px;
    color: #2b2a26;
  }
}

.mood-pill {
  padding: 0 8px;
  border: 1px solid;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 700;
}

.history-content {
  margin: 5px 0 6px;
  font-size: 13px;
  color: #6f6a5c;
  line-height: 1.7;
  overflow: hidden;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}

.history-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 12px;
  font-size: 11px;
  color: #a19a88;
}

.pager {
  margin-top: 14px;
  justify-content: center;
}

@media (max-width: 860px) {
  .diary-cols {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 640px) {
  .page-head {
    flex-direction: column;
  }

  .two-col {
    grid-template-columns: 1fr;
  }
}
</style>
