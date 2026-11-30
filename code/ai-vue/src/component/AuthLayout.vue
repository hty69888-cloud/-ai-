<template>
  <div class="auth-layout">
    <!-- 左侧：内容介绍区 -->
    <div class="left-section">
      <!-- 背景装饰光斑 -->
      <span class="glow glow-white"></span>
      <span class="glow glow-orange"></span>

      <div class="content">
        <div class="brand">
          <h2 class="brand-title">奶龙心理助手</h2>
          <p class="brand-slogan">{{ slogan }}</p>
        </div>

        <div class="hero">
          <el-image class="hero-img" :src="heroImg" alt="奶龙心理助手" fit="cover" />
        </div>

        <ul class="feature-list">
          <li v-for="item in features" :key="item.title" class="feature-item">
            <span class="feature-dot"></span>
            <div class="feature-body">
              <p class="feature-title">{{ item.title }}</p>
              <p class="feature-desc">{{ item.desc }}</p>
            </div>
          </li>
        </ul>
      </div>
    </div>

    <!-- 右侧：登录 / 注册区 -->
    <div class="right-section">
      <router-view></router-view>
    </div>
  </div>
</template>

<script setup>
// 图片放在 src/img 下，用相对路径交给 Vite 处理（打包时会自动带 hash）。
// 注意：不能用 new URL('/img/xx.png', import.meta.url)，以 / 开头会被当成站点根路径而找不到文件。
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import heroImg from '@/img/奶龙登录页面.png'

const route = useRoute()
// 登录页分「用户登录 / 管理员登录」，左侧介绍跟着身份换一套文案
const isAdmin = computed(() => route.query.type === 'admin')

const slogan = computed(() =>
  isAdmin.value ? '管理后台 · 数据与内容一目了然' : '你的世界里奶龙也是可有可无吗'
)

// 左侧介绍区的功能点，和右侧登录身份对应
const features = computed(() =>
  isAdmin.value
    ? [
        { title: '数据看板', desc: '情绪趋势与风险预警' },
        { title: '内容管理', desc: '知识文章与分类维护' },
        { title: '用户管理', desc: '账号状态与权限分配' },
      ]
    : [
        { title: '情绪疏导对话', desc: '随时倾诉，奶龙陪你慢慢说' },
        { title: '情感分析报告', desc: '记录情绪起伏，看见自己的变化' },
        { title: '心理知识文章', desc: '读懂自己，也读懂身边的人' },
      ]
)
</script>

<style lang="scss" scoped>
/* 奶龙配色：主体黄 + 深色描边 + 强调橙，和右侧登录卡片同一套 */
$nl-yellow: #ffd93b;
$nl-ink: #2b2a26;

.auth-layout {
  display: flex;
  height: 100vh;
  overflow: hidden;
  background-color: #fff;
}

/* ---------------- 左侧：内容介绍 ---------------- */
.left-section {
  position: relative;
  flex: 0 0 56%;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 48px 56px;
  overflow: hidden;
  // 晴天奶龙黄：上浅下深，整块纯黄会太吵
  background: linear-gradient(158deg, #fffdf4 0%, #fff1bb 42%, #ffdf6e 100%);

  .glow {
    position: absolute;
    border-radius: 50%;
    filter: blur(80px);
    pointer-events: none;
  }

  // 右上角一朵白云
  .glow-white {
    top: -130px;
    right: -100px;
    width: 400px;
    height: 400px;
    background-color: rgba(255, 255, 255, 0.9);
  }

  // 左下角的暖橙光，和卡片上的腮红呼应
  .glow-orange {
    bottom: -140px;
    left: -110px;
    width: 400px;
    height: 400px;
    background-color: rgba(255, 159, 69, 0.34);
  }

  .content {
    position: relative;
    z-index: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 26px;
    width: 100%;
    max-width: 520px;
    color: $nl-ink;
    text-align: center;
  }

  .brand-title {
    margin: 0;
    font-size: 32px;
    font-weight: 800;
    letter-spacing: 2px;
    color: $nl-ink;
    /* 白色错位投影，和登录卡片标题的黄色投影是一对 */
    text-shadow: 2px 2px 0 rgba(255, 255, 255, 0.9);
  }

  .brand-slogan {
    margin: 10px 0 0;
    font-size: 14px;
    letter-spacing: 1px;
    color: #8a6f2e;
  }

  // 主视觉图：做成微微倾斜的贴纸，和卡片同一套描边语言
  .hero {
    width: 100%;
    max-width: 420px;
    aspect-ratio: 4 / 3;
    overflow: hidden;
    background-color: #fff;
    border: 4px solid $nl-ink;
    border-radius: 24px;
    box-shadow: 8px 8px 0 rgba(43, 42, 38, 0.85);
    transform: rotate(-1.6deg);
    transition: transform 0.25s ease;

    &:hover {
      transform: rotate(0deg) scale(1.015);
    }

    .hero-img {
      display: block;
      width: 100%;
      height: 100%;
    }
  }

  .feature-list {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 12px 28px;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .feature-item {
    display: flex;
    align-items: flex-start;
    gap: 8px;
    text-align: left;
  }

  .feature-dot {
    flex-shrink: 0;
    width: 9px;
    height: 9px;
    margin-top: 5px;
    background-color: $nl-yellow;
    border: 2px solid $nl-ink;
    border-radius: 50%;
  }

  .feature-title {
    margin: 0;
    font-size: 14px;
    font-weight: 700;
    color: $nl-ink;
  }

  .feature-desc {
    margin: 2px 0 0;
    font-size: 12px;
    color: #8a6f2e;
    white-space: nowrap;
  }
}

/* ---------------- 右侧：登录 / 注册 ---------------- */
.right-section {
  flex: 1 1 auto;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 40px;
  overflow-y: auto;
  // 暖白底，和奶龙黄的卡片配；冷灰色会把黄衬托得发脏
  background-color: #fffaf0;
}

/* ---------------- 自适应 ---------------- */
// 窄屏放不下两栏，只保留登录注册区
@media (max-width: 960px) {
  .left-section {
    display: none;
  }

  .right-section {
    padding: 24px;
  }
}

// 矮屏隐藏介绍文案，避免主视觉图被挤压
@media (max-height: 720px) {
  .left-section {
    .feature-list {
      display: none;
    }
  }
}
</style>
