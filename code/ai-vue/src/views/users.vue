<template>
  <div class="users">
    <PageHead title="用户管理">
      <template #buttons>
        <el-tag v-if="pendingCount" type="warning" effect="dark" round>
          待审核 {{ pendingCount }} 人
        </el-tag>
        <el-tag effect="plain" round>普通用户 {{ userCount }} 人</el-tag>
      </template>
    </PageHead>

    <TableSearch :form-item="formItem" @search="handleSearch" />

    <el-table v-loading="loading" :data="tableData" style="width: 100%; margin-top: 18px">
      <el-table-column label="用户" min-width="200" fixed="left">
        <template #default="{ row }">
          <div class="user-cell">
            <el-avatar :src="row.avatar || ''" :size="38">
              {{ (row.nickname || row.username || '用').slice(0, 1) }}
            </el-avatar>
            <div class="user-text">
              <b>{{ row.nickname || row.username }}</b>
              <span>@{{ row.username }}</span>
            </div>
          </div>
        </template>
      </el-table-column>

      <el-table-column label="联系方式" min-width="220">
        <template #default="{ row }">
          <div class="contact">
            <span>📧 {{ row.email || '—' }}</span>
            <span>📱 {{ row.phone || '—' }}</span>
          </div>
        </template>
      </el-table-column>

      <el-table-column label="角色" width="110">
        <template #default="{ row }">
          <el-tag :type="row.userType === 2 ? 'warning' : 'info'" effect="plain" size="small">
            {{ row.userType === 2 ? '管理员' : '普通用户' }}
          </el-tag>
        </template>
      </el-table-column>

      <el-table-column label="状态" width="110">
        <template #default="{ row }">
          <el-tag :type="statusMeta(row.status).type" size="small">
            {{ statusMeta(row.status).label }}
          </el-tag>
        </template>
      </el-table-column>

      <el-table-column label="注册时间" prop="createdAt" width="180" />

      <el-table-column label="操作" width="180" fixed="right">
        <template #default="{ row }">
          <!-- 待审核：管理员申请，只有通过 / 拒绝两种处理 -->
          <template v-if="row.status === 2">
            <el-button type="primary" text size="small" @click="handleAudit(row, true)">通过</el-button>
            <el-button type="danger" text size="small" @click="handleAudit(row, false)">拒绝</el-button>
          </template>
          <el-tooltip v-else-if="row.userType === 2" content="管理员账号不可禁用" placement="top">
            <span>
              <el-button type="danger" text size="small" disabled>禁用</el-button>
            </span>
          </el-tooltip>
          <el-button
            v-else
            :type="row.status === 1 ? 'danger' : 'success'"
            text
            size="small"
            @click="toggleStatus(row)"
          >
            {{ row.status === 1 ? '禁用' : '启用' }}
          </el-button>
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
  </div>
</template>

<script setup>
import PageHead from '@/component/PageHead.vue'
import TableSearch from '@/component/TableSearch.vue'
import { auditUser, changeUserStatus, getUserPage } from '@/api/admin'
import { onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'

const formItem = reactive([
  { comp: 'input', prop: 'username', label: '用户名', placeholder: '请输入用户名' },
  {
    comp: 'select',
    prop: 'userType',
    label: '角色',
    placeholder: '请选择角色',
    options: [
      { label: '普通用户', value: '1' },
      { label: '管理员', value: '2' },
    ],
  },
  {
    comp: 'select',
    prop: 'status',
    label: '状态',
    placeholder: '请选择状态',
    options: [
      { label: '正常', value: '1' },
      { label: '待审核', value: '2' },
      { label: '已禁用', value: '0' },
    ],
  },
])

const tableData = ref([])
const loading = ref(false)
const pendingCount = ref(0)
const userCount = ref(0)
const pagination = reactive({ currentPage: 1, size: 10, total: 0 })

const statusMeta = (status) => {
  if (status === 2) return { label: '待审核', type: 'warning' }
  if (status === 1) return { label: '正常', type: 'success' }
  return { label: '已禁用', type: 'danger' }
}

/** 顶部数字单独统计，避免翻页 / 筛选后跟着当前页变化 */
const loadStats = async () => {
  try {
    const [pending, normal] = await Promise.all([
      getUserPage({ currentPage: 1, size: 1, status: 2 }),
      getUserPage({ currentPage: 1, size: 1, status: 1, userType: 1 }),
    ])
    pendingCount.value = pending.total || 0
    userCount.value = normal.total || 0
  } catch {
    // 统计失败不影响列表，request.js 已提示
  }
}

// 记住最后一次筛选条件，审批 / 启停之后按同样的条件刷新列表
const lastQuery = ref({})

const handleSearch = async (formData = {}) => {
  lastQuery.value = { ...formData }
  const params = {
    currentPage: pagination.currentPage,
    size: pagination.size,
    ...lastQuery.value,
  }
  loading.value = true
  try {
    const res = await getUserPage(params)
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
  handleSearch(lastQuery.value)
}
const handleSizeChange = (size) => {
  pagination.size = size
  pagination.currentPage = 1
  handleSearch(lastQuery.value)
}

const toggleStatus = async (row) => {
  const next = row.status === 1 ? 0 : 1
  try {
    await ElMessageBox.confirm(
      `确认${next === 1 ? '启用' : '禁用'}用户「${row.nickname || row.username}」吗？`,
      '操作确认',
      { type: next === 1 ? 'info' : 'warning' }
    )
  } catch {
    return
  }
  try {
    await changeUserStatus(row.id, next)
    ElMessage.success(next === 1 ? '已启用' : '已禁用')
    refresh()
  } catch {
    // request.js 已提示
  }
}

/** 通过 / 拒绝管理员申请 */
const handleAudit = async (row, pass) => {
  const name = row.nickname || row.username
  try {
    await ElMessageBox.confirm(
      pass
        ? `通过「${name}」的管理员申请？通过后该账号可以登录后台。`
        : `拒绝「${name}」的管理员申请？拒绝后账号会被禁用，可再次启用为普通用户。`,
      pass ? '通过审核' : '拒绝审核',
      { type: pass ? 'info' : 'warning', confirmButtonText: pass ? '通过' : '拒绝' }
    )
  } catch {
    return
  }
  try {
    await auditUser(row.id, pass)
    ElMessage.success(pass ? '已通过，该账号已成为管理员' : '已拒绝该申请')
    refresh()
  } catch {
    // request.js 已提示
  }
}

const refresh = () => {
  handleSearch(lastQuery.value)
  loadStats()
}

onMounted(() => {
  handleSearch()
  loadStats()
})
</script>

<style scoped lang="scss">
.users {
  .user-cell {
    display: flex;
    align-items: center;
    gap: 10px;
  }
  .user-text {
    display: flex;
    flex-direction: column;
    min-width: 0;
    b {
      color: #2b2a26;
      font-size: 14px;
    }
    span {
      color: #8a8577;
      font-size: 12px;
    }
  }
  .contact {
    display: flex;
    flex-direction: column;
    gap: 2px;
    font-size: 12px;
    color: #6b6759;
  }
  .pager {
    margin-top: 18px;
    justify-content: flex-end;
  }
}
</style>
