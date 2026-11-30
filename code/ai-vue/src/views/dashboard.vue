<script setup>
defineOptions({ name: 'DashboardPage' })

import { computed, onMounted, ref } from 'vue'
import { getDashboardOverview } from '@/api/admin'

const loading = ref(true)
const data = ref({
  stats: {},
  moodTrend: [],
  emotionDistribution: [],
  riskDistribution: [0, 0, 0, 0],
  highRiskDiaries: [],
  recentSessions: [],
})

const statCards = computed(() => {
  const s = data.value.stats || {}
  return [
    { label: '注册用户', value: s.userCount ?? 0, unit: '人', icon: '👥', tone: 'yellow' },
    { label: '知识文章', value: s.articleCount ?? 0, unit: '篇', icon: '📚', tone: 'orange' },
    { label: 'AI 问答会话', value: s.sessionCount ?? 0, unit: '次', icon: '💬', tone: 'aqua' },
    { label: '情绪日记', value: s.diaryCount ?? 0, unit: '条', icon: '📝', tone: 'blue' },
    { label: '需关注记录', value: s.highRiskCount ?? 0, unit: '条', icon: '⚠️', tone: 'red' },
  ]
})

const avgMood = computed(() => data.value.stats?.avgMoodScore ?? 0)

/* ---------------- 情绪趋势（单序列折线） ---------------- */
const CHART = { w: 640, h: 220, padL: 34, padR: 16, padT: 18, padB: 28 }
const trend = computed(() => data.value.moodTrend || [])

const points = computed(() => {
  const list = trend.value
  if (!list.length) return []
  const innerW = CHART.w - CHART.padL - CHART.padR
  const innerH = CHART.h - CHART.padT - CHART.padB
  const step = list.length > 1 ? innerW / (list.length - 1) : 0
  return list.map((d, i) => ({
    ...d,
    x: CHART.padL + step * i,
    y: CHART.padT + innerH * (1 - Math.min(10, Math.max(0, d.score)) / 10),
  }))
})

const linePath = computed(() =>
  points.value.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x},${p.y}`).join(' ')
)

const areaPath = computed(() => {
  if (!points.value.length) return ''
  const base = CHART.h - CHART.padB
  const first = points.value[0]
  const last = points.value[points.value.length - 1]
  return `${linePath.value} L${last.x},${base} L${first.x},${base} Z`
})

const hoverIndex = ref(-1)
const hoverPoint = computed(() => points.value[hoverIndex.value] || null)

const handleMove = (event) => {
  if (!points.value.length) return
  const rect = event.currentTarget.getBoundingClientRect()
  const x = ((event.clientX - rect.left) / rect.width) * CHART.w
  let best = 0
  let bestD = Infinity
  points.value.forEach((p, i) => {
    const d = Math.abs(p.x - x)
    if (d < bestD) {
      bestD = d
      best = i
    }
  })
  hoverIndex.value = best
}

/* ---------------- 情绪分布（单色横向条，按数量降序） ---------------- */
const emotionRows = computed(() => {
  const list = data.value.emotionDistribution || []
  const total = list.reduce((s, i) => s + i.count, 0) || 1
  return list.map((i, idx) => ({
    ...i,
    percent: Math.round((i.count / total) * 100),
    highlight: idx === 0,
  }))
})

/* ---------------- 风险 ---------------- */
const riskMeta = [
  { label: '情绪稳定', icon: '🟢', cls: 'good' },
  { label: '需要关注', icon: '🟡', cls: 'warning' },
  { label: '需要疏导', icon: '🟠', cls: 'serious' },
  { label: '高风险', icon: '🔴', cls: 'critical' },
]
const riskRows = computed(() =>
  (data.value.riskDistribution || [0, 0, 0, 0]).map((count, i) => ({
    ...riskMeta[i],
    count,
  }))
)

const fmtDate = (d) => {
  if (!d) return '—'
  const [, m, day] = d.split('-')
  return `${Number(m)}/${Number(day)}`
}

const load = async () => {
  loading.value = true
  try {
    data.value = await getDashboardOverview()
  } catch {
    // request.js 已提示
  } finally {
    loading.value = false
  }
}

onMounted(load)
</script>

<template>
  <div class="dashboard" v-loading="loading">
    <div class="welcome">
      <div>
        <h2>奶龙心理 · 数据总览</h2>
        <p>看见每一份情绪，及时接住需要帮助的人。</p>
      </div>
      <div class="mood-badge">
        <span class="mood-num">{{ avgMood }}</span>
        <span class="mood-label">平均心情分 / 10</span>
      </div>
    </div>

    <!-- KPI：不是图表，是数字本身 -->
    <div class="stat-row">
      <div v-for="card in statCards" :key="card.label" class="stat-tile" :class="`tone-${card.tone}`">
        <div class="stat-top">
          <span class="stat-icon">{{ card.icon }}</span>
          <span class="stat-label">{{ card.label }}</span>
        </div>
        <div class="stat-value">
          {{ card.value }}<small>{{ card.unit }}</small>
        </div>
      </div>
    </div>

    <div class="grid">
      <!-- 趋势 -->
      <section class="panel panel-trend">
        <header class="panel-head">
          <div>
            <h3>情绪趋势</h3>
            <p>按有记录的日期聚合，平均心情分（满分 10）</p>
          </div>
          <span class="legend-inline"><i class="line-dot"></i>平均心情分</span>
        </header>

        <div v-if="!trend.length" class="empty">暂无情绪日记数据</div>
        <div v-else class="chart-wrap">
          <svg :viewBox="`0 0 ${CHART.w} ${CHART.h}`" class="line-chart" role="img" aria-label="情绪趋势折线图">
            <defs>
              <linearGradient id="moodFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stop-color="#eb6834" stop-opacity="0.20" />
                <stop offset="100%" stop-color="#eb6834" stop-opacity="0.01" />
              </linearGradient>
            </defs>
            <g class="grid">
              <line v-for="v in [0, 5, 10]" :key="v"
                :x1="CHART.padL" :x2="CHART.w - CHART.padR"
                :y1="CHART.padT + (CHART.h - CHART.padT - CHART.padB) * (1 - v / 10)"
                :y2="CHART.padT + (CHART.h - CHART.padT - CHART.padB) * (1 - v / 10)" />
              <text v-for="v in [0, 5, 10]" :key="`t${v}`"
                :x="CHART.padL - 8" :y="CHART.padT + (CHART.h - CHART.padT - CHART.padB) * (1 - v / 10) + 4"
                text-anchor="end">{{ v }}</text>
            </g>
            <path :d="areaPath" fill="url(#moodFill)" />
            <path :d="linePath" class="line" />
            <circle v-for="(p, i) in points" :key="p.date" :cx="p.x" :cy="p.y" r="4"
              class="dot" :class="{ active: i === hoverIndex }" />
            <g v-if="hoverPoint" class="crosshair">
              <line :x1="hoverPoint.x" :x2="hoverPoint.x" :y1="CHART.padT" :y2="CHART.h - CHART.padB" />
              <circle :cx="hoverPoint.x" :cy="hoverPoint.y" r="5" />
            </g>
            <text v-if="points.length" :x="points[0].x" :y="CHART.h - 8" text-anchor="start" class="axis-label">
              {{ fmtDate(points[0].date) }}
            </text>
            <text v-if="points.length > 1" :x="points[points.length - 1].x" :y="CHART.h - 8" text-anchor="end" class="axis-label">
              {{ fmtDate(points[points.length - 1].date) }}
            </text>
            <rect :x="0" :y="0" :width="CHART.w" :height="CHART.h" fill="transparent"
              @mousemove="handleMove" @mouseleave="hoverIndex = -1" />
          </svg>
          <div v-if="hoverPoint" class="tooltip" :style="{ left: `${(hoverPoint.x / CHART.w) * 100}%` }">
            <b>{{ hoverPoint.date }}</b>
            <span>平均 {{ hoverPoint.score }} 分 · {{ hoverPoint.count }} 条记录</span>
          </div>
        </div>
      </section>

      <!-- 风险 -->
      <section class="panel">
        <header class="panel-head">
          <h3>风险关注</h3>
          <p>来自 AI 情绪分析的风险等级</p>
        </header>
        <div class="risk-list">
          <div v-for="r in riskRows" :key="r.label" class="risk-item" :class="r.cls">
            <span class="risk-icon">{{ r.icon }}</span>
            <span class="risk-label">{{ r.label }}</span>
            <span class="risk-count">{{ r.count }}</span>
          </div>
        </div>
        <div class="risk-note">
          <b>{{ data.stats.highRiskCount || 0 }}</b> 条记录达到「需要疏导」及以上，建议优先跟进。
        </div>
      </section>

      <!-- 情绪分布 -->
      <section class="panel">
        <header class="panel-head">
          <h3>情绪分布</h3>
          <p>日记中主导情绪出现次数</p>
        </header>
        <div v-if="!emotionRows.length" class="empty">暂无数据</div>
        <ul v-else class="bar-list">
          <li v-for="row in emotionRows" :key="row.name" class="bar-row">
            <span class="bar-name">{{ row.name }}</span>
            <span class="bar-track">
              <i :style="{ width: `${Math.max(row.percent, 2)}%` }" :class="{ top: row.highlight }"></i>
            </span>
            <span class="bar-value">{{ row.count }} · {{ row.percent }}%</span>
          </li>
        </ul>
      </section>

      <!-- 高风险日记 -->
      <section class="panel">
        <header class="panel-head">
          <h3>近期需关注日记</h3>
          <p>风险等级 ≥ 2 的最新记录</p>
        </header>
        <div v-if="!data.highRiskDiaries.length" class="empty">暂无需要关注的记录</div>
        <ul v-else class="alert-list">
          <li v-for="d in data.highRiskDiaries" :key="d.id" class="alert-item">
            <el-avatar :src="d.userAvatar || ''" :size="34">{{ (d.userNickname || '用').slice(0, 1) }}</el-avatar>
            <div class="alert-body">
              <div class="alert-title">
                <b>{{ d.userNickname || `用户 ${d.userId}` }}</b>
                <span class="alert-date">{{ d.diaryDate }}</span>
              </div>
              <p>{{ d.diaryContent }}</p>
              <span class="alert-tag">
                {{ d.aiEmotionAnalysis?.icon }} {{ d.aiEmotionAnalysis?.label }} · 风险 {{ d.aiEmotionAnalysis?.riskLevel }}
              </span>
            </div>
          </li>
        </ul>
      </section>

      <!-- 最近 AI 会话 -->
      <section class="panel panel-wide">
        <header class="panel-head">
          <h3>最近 AI 问答</h3>
          <router-link class="more" to="/back/consult">查看全部 →</router-link>
        </header>
        <el-table :data="data.recentSessions" size="small" style="width: 100%">
          <el-table-column label="用户" min-width="140">
            <template #default="scope">
              <div class="user-cell">
                <el-avatar :src="scope.row.userAvatar || ''" :size="28">
                  {{ (scope.row.userNickname || '用').slice(0, 1) }}
                </el-avatar>
                <span>{{ scope.row.userNickname || `用户 ${scope.row.userId}` }}</span>
              </div>
            </template>
          </el-table-column>
          <el-table-column label="会话" prop="sessionTitle" min-width="220" show-overflow-tooltip />
          <el-table-column label="情绪" width="110">
            <template #default="scope">
              <el-tag size="small" effect="plain">{{ scope.row.emotionLabel }}</el-tag>
            </template>
          </el-table-column>
          <el-table-column label="消息" prop="messageCount" width="80" />
          <el-table-column label="时间" prop="startedAt" width="170" />
        </el-table>
      </section>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.dashboard {
  --surface: #fffdf4;
  --ink: #2b2a26;
  --ink-2: #6b6759;
  --muted: #9a9484;
  --grid: #e9e4d2;
  --brand: #ffd93b;
  --series: #eb6834;
  padding: 4px 4px 24px;

  .welcome {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 18px 22px;
    background: linear-gradient(120deg, #fff7d1, #fffdf4 55%, #ffe9c9);
    border: 2px solid var(--ink);
    border-radius: 16px;
    box-shadow: 5px 5px 0 rgba(43, 42, 38, 0.9);

    h2 {
      margin: 0;
      font-size: 22px;
      color: var(--ink);
    }
    p {
      margin: 6px 0 0;
      color: #8a6f2e;
      font-size: 13px;
    }
  }

  .mood-badge {
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    .mood-num {
      font-size: 34px;
      font-weight: 800;
      line-height: 1;
      color: var(--ink);
    }
    .mood-label {
      margin-top: 4px;
      font-size: 12px;
      color: var(--ink-2);
    }
  }

  .stat-row {
    display: grid;
    grid-template-columns: repeat(5, minmax(0, 1fr));
    gap: 14px;
    margin: 20px 0;
  }

  .stat-tile {
    position: relative;
    padding: 16px;
    background: #fff;
    border: 1px solid #ece6d6;
    border-radius: 14px;
    overflow: hidden;

    &::before {
      content: '';
      position: absolute;
      inset: 0 auto 0 0;
      width: 5px;
      background: var(--accent);
    }

    .stat-top {
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .stat-icon {
      font-size: 16px;
    }
    .stat-label {
      font-size: 13px;
      color: var(--ink-2);
    }
    .stat-value {
      margin-top: 10px;
      font-size: 28px;
      font-weight: 800;
      color: var(--ink);
      line-height: 1;
      small {
        margin-left: 4px;
        font-size: 12px;
        font-weight: 500;
        color: var(--muted);
      }
    }

    &.tone-yellow { --accent: #eda100; }
    &.tone-orange { --accent: #eb6834; }
    &.tone-aqua { --accent: #7fae6b; }
    &.tone-blue { --accent: #c08f5a; }
    &.tone-red { --accent: #d03b3b; }
  }

  .grid {
    display: grid;
    grid-template-columns: minmax(0, 2fr) minmax(280px, 1fr);
    gap: 16px;
  }

  .panel {
    padding: 18px 20px;
    background: #fff;
    border: 1px solid #ece6d6;
    border-radius: 14px;
    min-width: 0;

    &.panel-wide {
      grid-column: 1 / -1;
    }
  }

  .panel-head {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 12px;
    margin-bottom: 14px;

    h3 {
      margin: 0;
      font-size: 16px;
      color: var(--ink);
    }
    p {
      margin: 4px 0 0;
      font-size: 12px;
      color: var(--muted);
    }
  }

  .legend-inline {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 12px;
    color: var(--ink-2);
    white-space: nowrap;
  }
  .line-dot {
    width: 10px;
    height: 10px;
    border-radius: 50%;
    background: var(--series);
  }

  .chart-wrap {
    position: relative;
  }

  .line-chart {
    width: 100%;
    height: auto;
    display: block;
    overflow: visible;

    .grid line {
      stroke: var(--grid);
      stroke-width: 1;
    }
    .grid text,
    .axis-label {
      fill: var(--muted);
      font-size: 11px;
    }
    .line {
      fill: none;
      stroke: var(--series);
      stroke-width: 2;
      stroke-linecap: round;
      stroke-linejoin: round;
    }
    .dot {
      fill: #fff;
      stroke: var(--series);
      stroke-width: 2;
    }
    .dot.active {
      fill: var(--series);
    }
    .crosshair line {
      stroke: #c3c2b7;
      stroke-width: 1;
      stroke-dasharray: 3 4;
    }
    .crosshair circle {
      fill: var(--series);
      stroke: #fff;
      stroke-width: 2;
    }
  }

  .tooltip {
    position: absolute;
    top: 4px;
    transform: translateX(-50%);
    display: flex;
    flex-direction: column;
    gap: 2px;
    padding: 8px 10px;
    background: #2b2a26;
    color: #fff;
    border-radius: 8px;
    font-size: 12px;
    pointer-events: none;
    white-space: nowrap;
    b {
      font-weight: 600;
    }
    span {
      color: #e9e4d2;
    }
  }

  .risk-list {
    display: grid;
    gap: 8px;
  }
  .risk-item {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 10px 12px;
    border-radius: 10px;
    background: #fbfaf5;
    border-left: 4px solid var(--risk-color);

    .risk-icon {
      font-size: 13px;
    }
    .risk-label {
      flex: 1;
      font-size: 13px;
      color: var(--ink);
    }
    .risk-count {
      font-weight: 800;
      font-size: 18px;
      color: var(--ink);
      font-variant-numeric: tabular-nums;
    }

    &.good { --risk-color: #0ca30c; }
    &.warning { --risk-color: #fab219; }
    &.serious { --risk-color: #ec835a; }
    &.critical { --risk-color: #d03b3b; }
  }

  .risk-note {
    margin-top: 12px;
    padding: 10px 12px;
    font-size: 12px;
    line-height: 1.6;
    color: #8a4b2a;
    background: #fff4ec;
    border-radius: 10px;
    b {
      color: #d03b3b;
      font-size: 15px;
    }
  }

  .bar-list {
    display: grid;
    gap: 10px;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .bar-row {
    display: grid;
    grid-template-columns: 54px minmax(0, 1fr) 74px;
    align-items: center;
    gap: 10px;

    .bar-name {
      font-size: 13px;
      color: var(--ink);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .bar-track {
      height: 10px;
      background: #f3efe2;
      border-radius: 5px;
      overflow: hidden;
      i {
        display: block;
        height: 100%;
        background: #f0b429;
        border-radius: 5px;
        transition: width 0.4s ease;
      }
      i.top {
        background: var(--series);
      }
    }
    .bar-value {
      font-size: 12px;
      color: var(--ink-2);
      text-align: right;
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
    }
  }

  .alert-list {
    display: grid;
    gap: 10px;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .alert-item {
    display: flex;
    gap: 10px;
    padding: 10px;
    background: #fff8f2;
    border: 1px solid #ffe0cc;
    border-radius: 10px;

    .alert-body {
      min-width: 0;
      flex: 1;
    }
    .alert-title {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      font-size: 13px;
      color: var(--ink);
    }
    .alert-date {
      font-size: 11px;
      color: var(--muted);
    }
    p {
      margin: 4px 0 6px;
      font-size: 12px;
      color: var(--ink-2);
      line-height: 1.5;
      display: -webkit-box;
      -webkit-line-clamp: 2;
      line-clamp: 2;
      -webkit-box-orient: vertical;
      overflow: hidden;
    }
    .alert-tag {
      font-size: 11px;
      color: #8a4b2a;
    }
  }

  .user-cell {
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .more {
    font-size: 12px;
    color: #8a6f2e;
    text-decoration: none;
    &:hover {
      text-decoration: underline;
    }
  }

  .empty {
    padding: 28px 0;
    text-align: center;
    font-size: 13px;
    color: var(--muted);
  }

  @media (max-width: 1200px) {
    .stat-row {
      grid-template-columns: repeat(3, minmax(0, 1fr));
    }
    .grid {
      grid-template-columns: 1fr;
    }
  }
  @media (max-width: 720px) {
    .stat-row {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
    .welcome {
      flex-direction: column;
      align-items: flex-start;
      gap: 14px;
    }
  }
}
</style>
