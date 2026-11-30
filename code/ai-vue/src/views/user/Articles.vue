<template>
  <div class="u-page articles-page">
    <header class="page-head">
      <div>
        <h1 class="u-title">知识文章</h1>
        <p class="u-sub">了解情绪从哪来、往哪去。知道得越多，心里就越有底。</p>
      </div>
      <el-input
        v-model="keyword"
        class="search"
        placeholder="搜索文章标题"
        clearable
        @keyup.enter="search"
        @clear="search"
      >
        <template #prefix>🔍</template>
      </el-input>
    </header>

    <div class="cat-bar">
      <button class="cat" :class="{ on: !categoryId }" @click="pickCategory(null)">全部</button>
      <button
        v-for="c in categories"
        :key="c.id"
        class="cat"
        :class="{ on: categoryId === c.id }"
        @click="pickCategory(c.id)"
      >
        {{ c.categoryName }}
      </button>
    </div>

    <div v-loading="loading" class="article-grid">
      <div v-if="!loading && !list.length" class="empty">
        <span>📭</span>
        <p>没有找到相关文章，换个关键词试试。</p>
      </div>

      <article v-for="a in list" :key="a.id" class="article-card" @click="open(a)">
        <div class="cover" :class="`tone-${toneOf(a.categoryName)}`">
          <span>{{ coverEmoji(a.categoryName) }}</span>
        </div>
        <div class="card-body">
          <div class="card-top">
            <span class="cat-tag">{{ a.categoryName || '心理健康' }}</span>
            <span class="read">{{ a.readCount || 0 }} 阅读</span>
          </div>
          <h3>{{ a.title }}</h3>
          <p>{{ a.summary || '点击阅读全文' }}</p>
          <div class="card-foot">
            <span>{{ a.authorName || '奶龙编辑部' }}</span>
            <span>{{ dateText(a.publishedAt || a.createdAt) }}</span>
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
      @current-change="load"
    />
  </div>
</template>

<script setup>
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { getArticlePage, getCategoryList } from '@/api/user'

const router = useRouter()

const categories = ref([])
const categoryId = ref(null)
const keyword = ref('')
const list = ref([])
const total = ref(0)
const currentPage = ref(1)
const pageSize = ref(9)
const loading = ref(false)

onMounted(async () => {
  load()
  try {
    const data = await getCategoryList()
    categories.value = (data || []).filter((c) => c.status !== 0)
  } catch {
    categories.value = []
  }
})

async function load() {
  loading.value = true
  try {
    const params = { currentPage: currentPage.value, size: pageSize.value, status: 1 }
    if (categoryId.value) params.categoryId = categoryId.value
    if (keyword.value.trim()) params.title = keyword.value.trim()
    const data = await getArticlePage(params)
    list.value = data?.records || []
    total.value = data?.total || 0
  } catch {
    list.value = []
    total.value = 0
  } finally {
    loading.value = false
  }
}

const search = () => {
  currentPage.value = 1
  load()
}

const pickCategory = (id) => {
  categoryId.value = id
  currentPage.value = 1
  load()
}

const open = (article) => router.push(`/user/articles/${article.id}`)

const coverEmoji = (category) => {
  if (!category) return '📖'
  if (category.includes('情绪')) return '🌤️'
  if (category.includes('压力')) return '🫧'
  if (category.includes('人际')) return '🫂'
  if (category.includes('睡眠')) return '🌙'
  if (category.includes('自我')) return '🪞'
  return '🌱'
}

const toneOf = (category) => {
  if (!category) return 1
  let sum = 0
  for (const ch of category) sum += ch.charCodeAt(0)
  return (sum % 4) + 1
}

const dateText = (value) => {
  if (!value) return ''
  return String(value).slice(0, 10)
}
</script>

<style lang="scss" scoped>
@use '@/styles/user.scss';

.articles-page {
  max-width: 1080px;
}

.page-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 18px;
}

.search {
  width: 260px;

  :deep(.el-input__wrapper) {
    border-radius: 999px;
    background: #fff;
  }
}

.cat-bar {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 20px;
}

.cat {
  padding: 7px 16px;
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
  }

  &.on {
    background: #ffd93b;
    border-color: #2b2a26;
    color: #2b2a26;
    font-weight: 700;
  }
}

.article-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 18px;
  min-height: 200px;
}

.article-card {
  display: flex;
  flex-direction: column;
  background: #fff;
  border: 1px solid #ece5d2;
  border-radius: 18px;
  overflow: hidden;
  cursor: pointer;
  transition: transform 0.16s ease, box-shadow 0.16s ease, border-color 0.16s ease;

  &:hover {
    transform: translateY(-3px);
    border-color: #e6cf6d;
    box-shadow: 0 12px 24px rgba(74, 60, 20, 0.08);

    h3 {
      color: #9a7a12;
    }
  }

  h3 {
    margin: 6px 0;
    font-size: 16px;
    line-height: 1.5;
    color: #2b2a26;
    transition: color 0.15s ease;
  }

  p {
    margin: 0;
    font-size: 13px;
    color: #8a8577;
    line-height: 1.7;
    overflow: hidden;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
  }
}

.cover {
  height: 104px;
  display: grid;
  place-items: center;
  font-size: 40px;
  border-bottom: 1px solid rgba(43, 42, 38, 0.06);

  &.tone-1 {
    background: linear-gradient(135deg, #fff6cf, #ffe58a);
  }

  &.tone-2 {
    background: linear-gradient(135deg, #eaf7ff, #cfeaff);
  }

  &.tone-3 {
    background: linear-gradient(135deg, #fff0e8, #ffd9c2);
  }

  &.tone-4 {
    background: linear-gradient(135deg, #eefbe9, #d3f2c8);
  }
}

.card-body {
  display: flex;
  flex-direction: column;
  flex: 1;
  padding: 14px 16px 16px;
}

.card-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.cat-tag {
  padding: 1px 9px;
  border-radius: 999px;
  background: #fff6cf;
  color: #7a6414;
  font-size: 11px;
}

.read {
  font-size: 11px;
  color: #a19a88;
}

.card-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-top: auto;
  padding-top: 12px;
  font-size: 11px;
  color: #a19a88;
}

.empty {
  grid-column: 1 / -1;
  padding: 60px 8px;
  text-align: center;
  color: #8a8577;
  font-size: 13px;

  span {
    font-size: 32px;
  }

  p {
    margin: 10px 0 0;
  }
}

.pager {
  margin-top: 22px;
  justify-content: center;
}

@media (max-width: 900px) {
  .article-grid {
    grid-template-columns: repeat(2, 1fr);
  }
}

@media (max-width: 640px) {
  .page-head {
    flex-direction: column;
    align-items: stretch;
  }

  .search {
    width: 100%;
  }

  .article-grid {
    grid-template-columns: 1fr;
  }
}
</style>
