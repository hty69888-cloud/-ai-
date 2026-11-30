
<template>
  <div class="knowledge">
    <PageHead title="知识文章">
      <template #buttons>
        <el-button @click="openCategoryDialog">分类管理</el-button>
        <el-button type="primary" @click="handleUpdate({})">新增文章</el-button>
      </template>
    </PageHead>

    <TableSearch :form-item="formItem" @search="handleSearch" />

    <el-table v-loading="loading" :data="data" style="width: 100%; margin-top: 18px">
      <el-table-column label="文章" min-width="300" fixed="left">
        <template #default="scope">
          <div class="article-cell">
            <el-image
              v-if="scope.row.coverImage"
              :src="scope.row.coverImage"
              :preview-src-list="[scope.row.coverImage]"
              preview-teleported
              fit="cover"
              class="cover"
            />
            <div v-else class="cover cover-empty">📄</div>
            <div class="article-text">
              <b class="title">{{ scope.row.title }}</b>
              <span class="summary">{{ scope.row.summary || '暂无摘要' }}</span>
            </div>
          </div>
        </template>
      </el-table-column>

      <el-table-column label="分类" width="120">
        <template #default="scope">
          <el-tag effect="plain" size="small">
            {{ categoryMap[scope.row.categoryId] || '未分类' }}
          </el-tag>
        </template>
      </el-table-column>

      <el-table-column label="状态" width="90">
        <template #default="scope">
          <el-tag :type="statusMeta[scope.row.status]?.type || 'info'" size="small">
            {{ statusMeta[scope.row.status]?.label || '未知' }}
          </el-tag>
        </template>
      </el-table-column>

      <el-table-column label="作者" prop="authorName" width="110" />
      <el-table-column label="阅读量" prop="readCount" width="80" />
      <el-table-column label="发布时间" width="165">
        <template #default="scope">
          {{ scope.row.publishedAt || '未发布' }}
        </template>
      </el-table-column>

      <el-table-column label="操作" width="200" fixed="right">
        <template #default="scope">
          <el-button type="primary" text size="small" @click="handleUpdate(scope.row)">编辑</el-button>
          <el-button
            v-if="scope.row.status !== 1"
            type="success"
            text
            size="small"
            @click="handleStatus(scope.row, 1)"
          >
            发布
          </el-button>
          <el-button
            v-else
            type="warning"
            text
            size="small"
            @click="handleStatus(scope.row, 2)"
          >
            下线
          </el-button>
          <el-button type="danger" text size="small" @click="handleDelete(scope.row)">删除</el-button>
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

    <ArticleDialog
      v-model="dialogVisible"
      :categories="categories"
      :current-article="currentArticle"
      @success="handleSearch()"
    />

    <!-- 分类管理 -->
    <el-dialog v-model="categoryVisible" title="分类管理" width="620px">
      <div class="category-add">
        <el-input v-model="categoryForm.categoryName" placeholder="新分类名称" maxlength="30" />
        <el-input-number v-model="categoryForm.sortOrder" :min="0" :max="999" />
        <el-button type="primary" :loading="categorySaving" @click="addCategory">新增</el-button>
      </div>
      <el-table :data="categoryListData" size="small" max-height="360">
        <el-table-column label="分类名称" prop="categoryName" min-width="160" />
        <el-table-column label="排序" prop="sortOrder" width="80" />
        <el-table-column label="状态" width="90">
          <template #default="{ row }">
            <el-switch
              :model-value="row.status === 1"
              size="small"
              @change="(val) => toggleCategory(row, val)"
            />
          </template>
        </el-table-column>
        <el-table-column label="操作" width="140">
          <template #default="{ row }">
            <el-button text type="primary" size="small" @click="editCategory(row)">改名</el-button>
            <el-button text type="danger" size="small" @click="removeCategory(row)">删除</el-button>
          </template>
        </el-table-column>
      </el-table>
      <template #footer>
        <el-button @click="categoryVisible = false">关闭</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import PageHead from '@/component/PageHead.vue'
import TableSearch from '@/component/TableSearch.vue'
import ArticleDialog from '@/component/ArticleDialog.vue'
import {
  articlePage,
  categoryDelete,
  categoryList,
  categorySave,
  categoryTree,
  categoryUpdate,
  changeArticleStatus,
  deleteArticle,
} from '@/api/admin'
import { onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'

const statusMeta = {
  0: { label: '草稿', type: 'info' },
  1: { label: '已发布', type: 'success' },
  2: { label: '已下线', type: 'warning' },
}

const formItem = reactive([
  { comp: 'input', label: '文章标题', prop: 'title', placeholder: '请输入文章标题' },
  { comp: 'select', label: '分类', prop: 'categoryId', placeholder: '请选择分类', options: [] },
  {
    comp: 'select',
    label: '状态',
    prop: 'status',
    placeholder: '请选择状态',
    options: [
      { label: '草稿', value: '0' },
      { label: '已发布', value: '1' },
      { label: '已下线', value: '2' },
    ],
  },
])

const pagination = reactive({
  currentPage: 1,
  size: 10,
  total: 0,
})

const data = ref([])
const loading = ref(false)
const categoryMap = ref({})
const categories = ref([])
const dialogVisible = ref(false)
const currentArticle = ref(null)

const handleSearch = async (formData = {}) => {
  const params = {
    currentPage: pagination.currentPage,
    size: pagination.size,
    ...formData,
  }
  loading.value = true
  try {
    const res = await articlePage(params)
    data.value = res.records || []
    pagination.total = res.total || 0
  } catch {
    data.value = []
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

const loadCategories = async () => {
  const tree = await categoryTree()
  const flat = []
  const walk = (nodes) => {
    (nodes || []).forEach((n) => {
      flat.push(n)
      walk(n.children)
    })
  }
  walk(tree)
  categoryMap.value = {}
  const options = flat.map((item) => {
    categoryMap.value[item.id] = item.categoryName
    return { label: item.categoryName, value: item.id }
  })
  formItem[1].options = options
  categories.value = options
}

const handleUpdate = (row) => {
  currentArticle.value = row
  dialogVisible.value = true
}

const handleStatus = async (row, status) => {
  const action = status === 1 ? '发布' : '下线'
  try {
    await ElMessageBox.confirm(`确认${action}文章「${row.title}」吗？`, `${action}确认`, {
      type: status === 1 ? 'info' : 'warning',
      confirmButtonText: `确定${action}`,
      cancelButtonText: '取消',
    })
  } catch {
    return
  }
  try {
    await changeArticleStatus(row.id, status)
    ElMessage.success(`${action}成功`)
    handleSearch()
  } catch {
    // request.js 已提示
  }
}

const handleDelete = async (row) => {
  try {
    await ElMessageBox.confirm(`确认删除文章「${row.title}」吗？删除后不可恢复。`, '删除确认', {
      type: 'danger',
      confirmButtonText: '确定删除',
      cancelButtonText: '取消',
    })
  } catch {
    return
  }
  try {
    await deleteArticle(row.id)
    ElMessage.success('删除成功')
    handleSearch()
  } catch {
    // request.js 已提示
  }
}

/* ---------------- 分类管理 ---------------- */
const categoryVisible = ref(false)
const categoryListData = ref([])
const categorySaving = ref(false)
const categoryForm = reactive({ categoryName: '', sortOrder: 10 })

const loadCategoryList = async () => {
  categoryListData.value = (await categoryList()) || []
}

const openCategoryDialog = async () => {
  categoryVisible.value = true
  await loadCategoryList()
}

const refreshAfterCategoryChange = async () => {
  await Promise.all([loadCategoryList(), loadCategories()])
  handleSearch()
}

const addCategory = async () => {
  if (!categoryForm.categoryName.trim()) {
    ElMessage.warning('请输入分类名称')
    return
  }
  categorySaving.value = true
  try {
    await categorySave({
      categoryName: categoryForm.categoryName.trim(),
      sortOrder: categoryForm.sortOrder,
      parentId: 0,
      status: 1,
    })
    ElMessage.success('新增成功')
    categoryForm.categoryName = ''
    await refreshAfterCategoryChange()
  } catch {
    // request.js 已提示
  } finally {
    categorySaving.value = false
  }
}

const editCategory = async (row) => {
  try {
    const { value } = await ElMessageBox.prompt('请输入新的分类名称', '修改分类', {
      inputValue: row.categoryName,
      inputValidator: (v) => (v?.trim() ? true : '分类名称不能为空'),
    })
    await categoryUpdate({ id: row.id, categoryName: value.trim() })
    ElMessage.success('修改成功')
    await refreshAfterCategoryChange()
  } catch (err) {
    if (err !== 'cancel' && err !== 'close') return
  }
}

const toggleCategory = async (row, enabled) => {
  try {
    await categoryUpdate({ id: row.id, status: enabled ? 1 : 0 })
    ElMessage.success(enabled ? '已启用' : '已停用')
    await refreshAfterCategoryChange()
  } catch {
    // request.js 已提示
  }
}

const removeCategory = async (row) => {
  try {
    await ElMessageBox.confirm(`确认删除分类「${row.categoryName}」吗？`, '删除确认', {
      type: 'warning',
    })
  } catch {
    return
  }
  try {
    await categoryDelete(row.id)
    ElMessage.success('删除成功')
    await refreshAfterCategoryChange()
  } catch {
    // request.js 已提示（分类下有文章/子分类时会提示原因）
  }
}

onMounted(async () => {
  await loadCategories()
  handleSearch()
})
</script>

<style scoped lang="scss">
.knowledge {
  .article-cell {
    display: flex;
    align-items: center;
    gap: 10px;
    min-width: 0;
  }

  .cover {
    flex-shrink: 0;
    width: 64px;
    height: 44px;
    border-radius: 6px;
    border: 1px solid #eee9da;
    background: #faf9f6;

    &.cover-empty {
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 18px;
    }
  }

  .article-text {
    display: flex;
    flex-direction: column;
    min-width: 0;

    .title {
      color: #2b2a26;
      font-size: 14px;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .summary {
      margin-top: 2px;
      color: #8a8577;
      font-size: 12px;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
  }

  .pager {
    margin-top: 18px;
    justify-content: flex-end;
  }

  .category-add {
    display: flex;
    gap: 10px;
    margin-bottom: 14px;

    :deep(.el-input-number) {
      width: 130px;
    }
  }
}
</style>
