
<template>
  <div class="consult">
    <PageHead title="AI 问答记录">
      <template #buttons>
        <el-tag effect="plain" round>共 {{ pagination.total }} 次会话</el-tag>
      </template>
    </PageHead>

    <TableSearch :form-item="formItem" @search="handleSearch" />

    <el-table v-loading="loading" :data="tableData" style="width: 100%; margin-top: 18px">
      <el-table-column label="用户" width="170" fixed="left">
        <template #default="scope">
          <div class="user-cell">
            <el-avatar :src="scope.row.userAvatar || ''" :size="36">
              {{ (scope.row.userNickname || '用').slice(0, 1) }}
            </el-avatar>
            <span>{{ scope.row.userNickname || `用户 ${scope.row.userId}` }}</span>
          </div>
        </template>
      </el-table-column>

      <el-table-column label="会话" min-width="260">
        <template #default="scope">
          <div class="session-title">{{ scope.row.sessionTitle }}</div>
          <div class="session-preview">{{ scope.row.messageCount }} 条消息</div>
        </template>
      </el-table-column>

      <el-table-column label="最新情绪" width="120">
        <template #default="scope">
          <el-tag v-if="scope.row.lastEmotionAnalysis" size="small" effect="plain">
            {{ scope.row.lastEmotionAnalysis.icon }} {{ scope.row.lastEmotionAnalysis.label }}
          </el-tag>
          <span v-else class="muted">—</span>
        </template>
      </el-table-column>

      <el-table-column label="风险" width="120">
        <template #default="scope">
          <el-tag
            :type="riskType(scope.row.lastEmotionAnalysis?.riskLevel)"
            size="small"
            effect="light"
          >
            {{ riskText(scope.row.lastEmotionAnalysis?.riskLevel) }}
          </el-tag>
        </template>
      </el-table-column>

      <el-table-column label="消息数" prop="messageCount" width="90" />
      <el-table-column label="开始时间" prop="startedAt" width="180" />

      <el-table-column label="操作" width="90" fixed="right">
        <template #default="scope">
          <el-button type="primary" text size="small" @click="viewSessionDetail(scope.row)">详情</el-button>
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

    <!-- 会话详情 -->
    <el-dialog
      v-model="dialogVisible"
      title="AI 问答详情"
      width="760px"
      :close-on-click-modal="false"
    >
      <div v-loading="loadingMessages" class="session-detail">
        <div class="detail-header">
          <div class="detail-row">
            <span class="detail-label">用户</span>
            <span class="detail-value">{{ sessionDetail.userNickname || `用户 ${sessionDetail.userId}` }}</span>
          </div>
          <div class="detail-row">
            <span class="detail-label">开始时间</span>
            <span class="detail-value">{{ sessionDetail.startedAt }}</span>
          </div>
          <div class="detail-row">
            <span class="detail-label">消息数</span>
            <span class="detail-value">{{ sessionDetail.messageCount }}</span>
          </div>
          <div v-if="analysis" class="detail-row">
            <span class="detail-label">情绪研判</span>
            <span class="detail-value">
              {{ analysis.icon }} {{ analysis.label }} ·
              <el-tag :type="riskType(analysis.riskLevel)" size="small" effect="light">
                {{ riskText(analysis.riskLevel) }}
              </el-tag>
            </span>
          </div>
        </div>

        <div v-if="analysis" class="analysis-box">
          <p class="analysis-suggestion">{{ analysis.suggestion }}</p>
          <div v-if="analysis.keywords?.length" class="keyword-row">
            <el-tag v-for="k in analysis.keywords" :key="k" size="small" effect="plain">{{ k }}</el-tag>
          </div>
          <div v-if="analysis.improvementSuggestions?.length" class="suggest-row">
            <span class="suggest-label">建议：</span>
            <span>{{ analysis.improvementSuggestions.join(' · ') }}</span>
          </div>
        </div>

        <div class="messages-container">
          <div class="messages-header">
            <h4>对话记录</h4>
            <span class="muted">用户 ↔ 奶龙 AI</span>
          </div>
          <div v-if="!sessionMessages.length" class="empty">暂无消息</div>
          <div class="messages-list">
            <div
              v-for="message in sessionMessages"
              :key="message.id"
              class="message-item"
              :class="message.senderType === 1 ? 'user-message' : 'ai-message'"
            >
              <div class="message-header">
                <span class="sender">
                  {{ message.senderType === 1 ? '👤 用户' : '🐲 奶龙 AI' }}
                </span>
                <span class="time">{{ message.createdAt }}</span>
              </div>
              <div class="message-content">{{ message.content }}</div>
            </div>
          </div>
        </div>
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
import { getConsultationPage, getSessionDetail } from '@/api/admin'
import { computed, onMounted, reactive, ref } from 'vue'

const formItem = reactive([
  { comp: 'input', prop: 'sessionTitle', label: '会话标题', placeholder: '请输入会话标题关键字' },
  { comp: 'date', prop: 'startedDate', label: '开始时间' },
])

const tableData = ref([])
const loading = ref(false)

const pagination = reactive({
  currentPage: 1,
  size: 10,
  total: 0,
})

const dialogVisible = ref(false)
const sessionDetail = ref({})
const sessionMessages = ref([])
const loadingMessages = ref(false)

const analysis = computed(() => sessionDetail.value?.lastEmotionAnalysis || null)

const viewSessionDetail = async (row) => {
  dialogVisible.value = true
  loadingMessages.value = true
  sessionDetail.value = { ...row }
  sessionMessages.value = []
  try {
    const res = await getSessionDetail(row.id)
    sessionDetail.value = res || {}
    sessionMessages.value = res?.messages || []
  } catch {
    // request.js 已提示
  } finally {
    loadingMessages.value = false
  }
}

const handleSearch = async (formData = {}) => {
  const params = {
    currentPage: pagination.currentPage,
    size: pagination.size,
    ...formData,
  }
  if (Array.isArray(params.startedDate)) {
    params.startDate = params.startedDate[0] || ''
    params.endDate = params.startedDate[1] || ''
  }
  delete params.startedDate

  loading.value = true
  try {
    const res = await getConsultationPage(params)
    tableData.value = res.records || []
    pagination.total = res.total || 0
  } catch {
    tableData.value = []
  } finally {
    loading.value = false
  }
}

const handleChange = (val) => {
  pagination.currentPage = val
  handleSearch()
}

const handleSizeChange = (size) => {
  pagination.size = size
  pagination.currentPage = 1
  handleSearch()
}

const riskType = (level) => {
  return { 0: 'success', 1: 'warning', 2: 'danger', 3: 'danger' }[level] || 'info'
}
const riskText = (level) => {
  if (level === undefined || level === null) return '未研判'
  return ['情绪稳定', '需要关注', '需要疏导', '高风险'][level] ?? '未知'
}

onMounted(() => handleSearch())
</script>

<style scoped lang="scss">
.consult {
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

  .session-title {
    font-weight: 500;
    color: #2b2a26;
    margin-bottom: 4px;
  }
  .session-preview {
    font-size: 12px;
    color: #8a8577;
  }

  .muted {
    color: #8a8577;
    font-size: 12px;
  }

  .pager {
    margin-top: 18px;
    justify-content: flex-end;
  }

  .session-detail {
    max-height: 70vh;
    overflow-y: auto;
  }

  .detail-header {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px 24px;
    margin-bottom: 16px;
    padding: 16px;
    background: #fffaf0;
    border: 1px solid #ffe9b8;
    border-radius: 12px;
  }

  .detail-row {
    display: flex;
    align-items: center;
    gap: 10px;
  }
  .detail-label {
    min-width: 64px;
    color: #8a6f2e;
    font-size: 13px;
  }
  .detail-value {
    color: #2b2a26;
    font-size: 13px;
  }

  .analysis-box {
    margin-bottom: 16px;
    padding: 14px 16px;
    background: #fffdf4;
    border: 1px dashed #f0d99a;
    border-radius: 12px;

    .analysis-suggestion {
      margin: 0 0 10px;
      color: #2b2a26;
      line-height: 1.7;
    }
  }

  .keyword-row {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }

  .suggest-row {
    margin-top: 10px;
    font-size: 12px;
    color: #6b6759;
    line-height: 1.7;
    .suggest-label {
      color: #8a6f2e;
      font-weight: 600;
    }
  }

  .messages-container {
    .messages-header {
      display: flex;
      align-items: baseline;
      justify-content: space-between;
      margin-bottom: 12px;
      h4 {
        margin: 0;
        font-size: 15px;
        color: #2b2a26;
      }
    }
  }

  .messages-list {
    max-height: 420px;
    overflow-y: auto;
    padding: 14px;
    background: #faf9f6;
    border-radius: 12px;
  }

  .message-item {
    margin-bottom: 12px;
    padding: 12px 14px;
    border-radius: 12px;
    background: #fff;
    border: 1px solid #eee9da;

    &:last-child {
      margin-bottom: 0;
    }
    &.user-message {
      background: #fff3c4;
      border-color: #ebd58a;
    }
    &.ai-message {
      background: #fffbea;
      border-color: #f5e6bd;
    }
  }

  .message-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 6px;

    .sender {
      font-weight: 600;
      font-size: 13px;
      color: #2b2a26;
    }
    .time {
      font-size: 12px;
      color: #a8a294;
    }
  }

  .message-content {
    color: #2b2a26;
    line-height: 1.7;
    white-space: pre-wrap;
    font-size: 14px;
  }

  .empty {
    padding: 30px 0;
    text-align: center;
    color: #8a8577;
    font-size: 13px;
  }
}
</style>
