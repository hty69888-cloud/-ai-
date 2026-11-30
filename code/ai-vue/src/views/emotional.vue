<template>
  <div class="emotional">
    <PageHead title="情绪分析">
      <template #buttons>
        <el-tag effect="plain" round>共 {{ pagination.total }} 条情绪日记</el-tag>
      </template>
    </PageHead>

    <TableSearch :form-item="formItem" @search="handleSearch" />

    <el-table v-loading="loading" :data="tableData" style="width: 100%; margin-top: 18px">
      <el-table-column label="用户" width="150" fixed="left">
        <template #default="{ row }">
          <div class="user-cell">
            <el-avatar :src="row.userAvatar || ''" :size="32">
              {{ (row.userNickname || '用').slice(0, 1) }}
            </el-avatar>
            <span>{{ row.userNickname || `用户 ${row.userId}` }}</span>
          </div>
        </template>
      </el-table-column>

      <el-table-column label="日期" prop="diaryDate" width="110" />

      <el-table-column label="心情分" width="150">
        <template #default="{ row }">
          <div class="mood-cell">
            <el-progress
              :percentage="Math.round((row.moodScore / 10) * 100)"
              :stroke-width="8"
              :show-text="false"
              :color="moodColor(row.moodScore)"
            />
            <b :style="{ color: moodColor(row.moodScore) }">{{ row.moodScore }}</b>
          </div>
        </template>
      </el-table-column>

      <el-table-column label="主导情绪" width="96">
        <template #default="{ row }">
          <el-tag effect="plain" size="small">{{ row.dominantEmotion || '—' }}</el-tag>
        </template>
      </el-table-column>

      <el-table-column label="睡眠 / 压力" width="110">
        <template #default="{ row }">
          <span class="mono">{{ row.sleepQuality ?? '—' }} / {{ row.stressLevel ?? '—' }}</span>
        </template>
      </el-table-column>

      <el-table-column label="AI 风险" width="110">
        <template #default="{ row }">
          <el-tag
            v-if="row.aiEmotionAnalysis"
            :type="riskType(row.aiEmotionAnalysis.riskLevel)"
            effect="light"
            size="small"
          >
            {{ riskText(row.aiEmotionAnalysis.riskLevel) }}
          </el-tag>
          <el-tag v-else size="small" type="info" effect="plain">未分析</el-tag>
        </template>
      </el-table-column>

      <el-table-column label="日记内容" min-width="180" show-overflow-tooltip>
        <template #default="{ row }">
          <span class="diary-text">{{ row.diaryContent }}</span>
        </template>
      </el-table-column>

      <el-table-column label="操作" width="90" fixed="right">
        <template #default="{ row }">
          <el-button type="primary" text size="small" @click="openDetail(row)">详情</el-button>
        </template>
      </el-table-column>
    </el-table>

    <el-pagination
      class="pager"
      layout="total, sizes, prev, pager, next"
      :current-page="pagination.currentPage"
      :page-size="pagination.size"
      :page-sizes="[10, 20, 50]"
      :total="pagination.total"
      @current-change="handleChange"
      @size-change="handleSizeChange"
    />

    <el-dialog v-model="dialogVisible" title="情绪日记详情" width="680px" :close-on-click-modal="false">
      <div v-if="current" class="detail">
        <div class="detail-top">
          <div class="user-cell">
            <el-avatar :src="current.userAvatar || ''" :size="40">
              {{ (current.userNickname || '用').slice(0, 1) }}
            </el-avatar>
            <div>
              <b>{{ current.userNickname || `用户 ${current.userId}` }}</b>
              <p>{{ current.diaryDate }} · 心情 {{ current.moodScore }}/10</p>
            </div>
          </div>
          <el-tag v-if="current.aiEmotionAnalysis" :type="riskType(current.aiEmotionAnalysis.riskLevel)">
            {{ riskText(current.aiEmotionAnalysis.riskLevel) }}
          </el-tag>
        </div>

        <div class="block">
          <h4>日记内容</h4>
          <p class="paragraph">{{ current.diaryContent || '（无内容）' }}</p>
          <p class="meta-line">
            触发事件：{{ current.emotionTriggers || '—' }}<br />
            睡眠质量 {{ current.sleepQuality ?? '—' }}/5 · 压力水平 {{ current.stressLevel ?? '—' }}/5
          </p>
        </div>

        <div v-if="current.aiEmotionAnalysis" class="block ai-block">
          <h4>AI 情绪分析</h4>
          <div class="ai-emotion">
            <span class="ai-icon">{{ current.aiEmotionAnalysis.icon }}</span>
            <div>
              <b>{{ current.aiEmotionAnalysis.label || current.aiEmotionAnalysis.primaryEmotion }}</b>
              <p>情绪评分 {{ current.aiEmotionAnalysis.emotionScore }} · {{ current.aiEmotionAnalysis.riskDescription }}</p>
            </div>
          </div>
          <p class="paragraph">{{ current.aiEmotionAnalysis.suggestion }}</p>
          <div v-if="current.aiEmotionAnalysis.keywords?.length" class="keyword-row">
            <el-tag v-for="k in current.aiEmotionAnalysis.keywords" :key="k" size="small" effect="plain">
              {{ k }}
            </el-tag>
          </div>
          <h5 v-if="current.aiEmotionAnalysis.improvementSuggestions?.length">改善建议</h5>
          <ul v-if="current.aiEmotionAnalysis.improvementSuggestions?.length" class="suggest-list">
            <li v-for="(s, i) in current.aiEmotionAnalysis.improvementSuggestions" :key="i">{{ s }}</li>
          </ul>
          <p class="meta-line">分析时间：{{ current.aiAnalysisUpdatedAt || '—' }}</p>
        </div>
        <el-empty v-else description="该日记尚未生成 AI 分析" :image-size="80" />
      </div>
      <template #footer>
        <el-button type="primary" @click="dialogVisible = false">关闭</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import PageHead from '@/component/PageHead.vue'
import TableSearch from '@/component/TableSearch.vue'
import { getEmotionalPage } from '@/api/admin'
import { onMounted, reactive, ref } from 'vue'

const formItem = reactive([
  { comp: 'input', prop: 'userId', label: '用户ID', placeholder: '请输入用户ID' },
  { comp: 'date', prop: 'diaryDate', label: '日期范围' },
  {
    comp: 'select',
    prop: 'dominantEmotion',
    label: '主导情绪',
    placeholder: '请选择主导情绪',
    options: [
      '开心', '愉快', '平静', '轻松', '兴奋', '好奇', '充实', '坚定',
      '焦虑', '紧张', '疲惫', '孤独', '挫折', '难过',
    ].map((v) => ({ label: v, value: v })),
  },
  {
    comp: 'select',
    prop: 'riskLevel',
    label: '风险等级',
    placeholder: '请选择风险等级',
    options: [
      { label: '情绪稳定', value: '0' },
      { label: '需要关注', value: '1' },
      { label: '需要疏导', value: '2' },
      { label: '高风险', value: '3' },
    ],
  },
])

const pagination = reactive({
  currentPage: 1,
  size: 10,
  total: 0,
})

const tableData = ref([])
const loading = ref(false)
const dialogVisible = ref(false)
const current = ref(null)

const handleSearch = async (formData = {}) => {
  const params = {
    currentPage: pagination.currentPage,
    size: pagination.size,
    ...formData,
  }
  // 日期范围是 [start, end]，后端要拆成两个字段
  if (Array.isArray(params.diaryDate)) {
    params.startDate = params.diaryDate[0] || ''
    params.endDate = params.diaryDate[1] || ''
  }
  delete params.diaryDate

  loading.value = true
  try {
    const res = await getEmotionalPage(params)
    tableData.value = res.records || []
    pagination.total = res.total || 0
  } catch {
    tableData.value = []
  } finally {
    loading.value = false
  }
}

const handleChange = (page) => {
  pagination.currentPage = page
  handleSearch()
}

const handleSizeChange = (size) => {
  pagination.size = size
  pagination.currentPage = 1
  handleSearch()
}

const openDetail = (row) => {
  current.value = row
  dialogVisible.value = true
}

const moodColor = (score) => {
  if (score >= 7) return '#0ca30c'
  if (score >= 4) return '#eda100'
  return '#d03b3b'
}

const riskType = (level) => {
  return { 0: 'success', 1: 'warning', 2: 'danger', 3: 'danger' }[level] || 'info'
}

const riskText = (level) => {
  return ['情绪稳定', '需要关注', '需要疏导', '高风险'][level] ?? '未知'
}

onMounted(() => handleSearch())
</script>

<style scoped lang="scss">
.emotional {
  .user-cell {
    display: flex;
    align-items: center;
    gap: 8px;
    span {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
  }

  .mood-cell {
    display: flex;
    align-items: center;
    gap: 10px;
    :deep(.el-progress) {
      flex: 1;
    }
    b {
      width: 26px;
      text-align: right;
      font-variant-numeric: tabular-nums;
    }
  }

  .mono {
    color: #6b6759;
    font-variant-numeric: tabular-nums;
  }

  .diary-text {
    color: #6b6759;
  }

  .pager {
    margin-top: 18px;
    justify-content: flex-end;
  }

  .detail {
    max-height: 66vh;
    overflow-y: auto;
    padding-right: 4px;
  }

  .detail-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 14px 16px;
    background: #fffaf0;
    border: 1px solid #ffe9b8;
    border-radius: 12px;

    b {
      color: #2b2a26;
    }
    p {
      margin: 4px 0 0;
      font-size: 12px;
      color: #8a6f2e;
    }
  }

  .block {
    margin-top: 16px;

    h4 {
      margin: 0 0 10px;
      font-size: 15px;
      color: #2b2a26;
    }
    h5 {
      margin: 14px 0 8px;
      font-size: 13px;
      color: #2b2a26;
    }
  }

  .paragraph {
    margin: 0;
    padding: 12px 14px;
    background: #faf9f6;
    border-radius: 10px;
    line-height: 1.7;
    color: #2b2a26;
    white-space: pre-wrap;
  }

  .meta-line {
    margin: 10px 0 0;
    font-size: 12px;
    color: #8a8577;
    line-height: 1.8;
  }

  .ai-block {
    padding: 14px;
    background: #fffdf4;
    border: 1px solid #f5e6bd;
    border-radius: 12px;
  }

  .ai-emotion {
    display: flex;
    align-items: center;
    gap: 10px;
    margin-bottom: 10px;

    .ai-icon {
      font-size: 26px;
    }
    b {
      color: #2b2a26;
    }
    p {
      margin: 2px 0 0;
      font-size: 12px;
      color: #8a6f2e;
    }
  }

  .keyword-row {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    margin-top: 12px;
  }

  .suggest-list {
    margin: 0;
    padding-left: 18px;
    color: #2b2a26;
    line-height: 1.9;
    font-size: 13px;
  }
}
</style>
