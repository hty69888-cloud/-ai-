<template>
  <div class="u-page detail-page">
    <router-link class="back" to="/user/articles">← 返回文章列表</router-link>

    <div v-if="loading" v-loading="true" class="loading-card"></div>

    <template v-else-if="article">
      <article class="u-card article-card">
        <header class="article-head">
          <div class="head-meta">
            <span class="cat-tag">{{ article.categoryName || '心理健康' }}</span>
            <span>{{ article.readCount || 0 }} 次阅读</span>
            <span>{{ dateText(article.publishedAt || article.createdAt) }}</span>
          </div>
          <h1>{{ article.title }}</h1>
          <p v-if="article.summary" class="summary">{{ article.summary }}</p>
          <div class="author">
            <el-avatar :size="28">{{ (article.authorName || '奶').slice(0, 1) }}</el-avatar>
            <span>{{ article.authorName || '奶龙编辑部' }}</span>
          </div>
        </header>

        <div class="article-body" v-html="article.content || '<p>暂无正文。</p>'"></div>

        <footer class="article-foot">
          <p>本文仅用于心理健康科普，不能替代专业诊断与治疗。</p>
          <p>如果你正处在难过里，可以拨打 <b>12356</b> 心理援助热线，或到学校心理中心坐坐。</p>
          <div class="foot-actions">
            <el-button round @click="goChat">和奶龙聊聊</el-button>
            <el-button type="primary" round @click="goDiary">记录今天的心情</el-button>
          </div>
        </footer>
      </article>
    </template>

    <div v-else class="u-card empty">
      <span>📖</span>
      <p>这篇文章找不到了，可能已经被下架。</p>
      <el-button round @click="backToList">回到文章列表</el-button>
    </div>
  </div>
</template>

<script setup>
import { onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { getArticleDetail } from '@/api/user'

const route = useRoute()
const router = useRouter()

const article = ref(null)
const loading = ref(false)

onMounted(fetchArticle)
watch(() => route.params.id, fetchArticle)

async function fetchArticle() {
  const id = route.params.id
  if (!id) {
    article.value = null
    return
  }
  loading.value = true
  try {
    article.value = await getArticleDetail(id)
  } catch {
    article.value = null
  } finally {
    loading.value = false
  }
}

const dateText = (value) => (value ? String(value).slice(0, 10) : '')
const goChat = () => router.push('/user/chat')
const goDiary = () => router.push('/user/diary')
const backToList = () => router.push('/user/articles')
</script>

<style lang="scss" scoped>
@use '@/styles/user.scss';

.detail-page {
  max-width: 860px;
}

.back {
  display: inline-block;
  margin-bottom: 14px;
  font-size: 13px;
  color: #8a8577;
  text-decoration: none;

  &:hover {
    color: #9a7a12;
  }
}

.loading-card {
  height: 320px;
  border-radius: 20px;
  background: #fff;
}

.article-card {
  padding: 34px 40px 30px;
}

.article-head {
  padding-bottom: 18px;
  border-bottom: 1px dashed #efe8d6;

  h1 {
    margin: 10px 0 8px;
    font-size: 28px;
    line-height: 1.4;
    color: #2b2a26;
    letter-spacing: 0.2px;
  }
}

.head-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  font-size: 12px;
  color: #a19a88;
}

.cat-tag {
  padding: 2px 10px;
  border-radius: 999px;
  background: #fff6cf;
  color: #7a6414;
  font-size: 11px;
}

.summary {
  margin: 0 0 14px;
  padding: 10px 14px;
  border-left: 3px solid #ffd93b;
  border-radius: 6px;
  background: #fffdf2;
  color: #7a6f52;
  font-size: 13px;
  line-height: 1.8;
}

.author {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  color: #6f6a5c;

  :deep(.el-avatar) {
    background: #ffd93b;
    color: #2b2a26;
    font-size: 13px;
  }
}

.article-body {
  padding: 22px 0 8px;
  font-size: 15px;
  line-height: 2;
  color: #3d3a32;
  word-break: break-word;

  :deep(h1),
  :deep(h2),
  :deep(h3),
  :deep(h4) {
    margin: 26px 0 12px;
    color: #2b2a26;
    line-height: 1.5;
  }

  :deep(h2) {
    font-size: 20px;
  }

  :deep(h3) {
    font-size: 17px;
  }

  :deep(p) {
    margin: 0 0 14px;
  }

  :deep(img) {
    max-width: 100%;
    height: auto;
    border-radius: 12px;
    display: block;
    margin: 16px auto;
  }

  :deep(blockquote) {
    margin: 16px 0;
    padding: 10px 16px;
    border-left: 3px solid #ffd93b;
    background: #fffdf2;
    border-radius: 6px;
    color: #6f6a5c;
  }

  :deep(ul),
  :deep(ol) {
    padding-left: 22px;
    margin: 0 0 14px;
  }

  :deep(li) {
    margin: 4px 0;
  }

  :deep(a) {
    color: #9a7a12;
  }

  :deep(table) {
    width: 100%;
    border-collapse: collapse;
    margin: 16px 0;

    td,
    th {
      border: 1px solid #ece5d2;
      padding: 8px 10px;
    }
  }
}

.article-foot {
  margin-top: 12px;
  padding-top: 18px;
  border-top: 1px dashed #efe8d6;

  p {
    margin: 0 0 4px;
    font-size: 12px;
    color: #a19a88;
    line-height: 1.8;
  }

  b {
    color: #b4600f;
  }
}

.foot-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 14px;

  :deep(.el-button--primary) {
    --el-button-bg-color: #2b2a26;
    --el-button-border-color: #2b2a26;
    --el-button-hover-bg-color: #45443d;
    --el-button-hover-border-color: #45443d;
  }
}

.empty {
  padding: 50px 20px;
  text-align: center;
  color: #8a8577;

  span {
    font-size: 36px;
  }

  p {
    margin: 10px 0 16px;
  }
}

@media (max-width: 640px) {
  .article-card {
    padding: 22px 18px 20px;
  }

  .article-head h1 {
    font-size: 22px;
  }
}
</style>
