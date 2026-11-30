<template>
  <div class="landing">
    <!-- ---------------- 顶部导航 ---------------- -->
    <header class="nav">
      <router-link class="brand" to="/">
        <img class="brand-logo" :src="logoImg" alt="奶龙心理健康" />
        <span class="brand-text">
          <b>奶龙心理健康</b>
          <i>陪你看见每一种情绪</i>
        </span>
      </router-link>

      <nav class="nav-links">
        <a href="#features">功能</a>
        <a href="#howto">怎么用</a>
        <a href="#privacy">隐私</a>
      </nav>

      <div class="nav-actions">
        <template v-if="loggedIn">
          <button class="btn btn-ghost" type="button" @click="goHome">进入我的空间</button>
        </template>
        <template v-else>
          <button class="btn btn-ghost" type="button" @click="go('/auth/login')">登录</button>
          <button class="btn btn-primary" type="button" @click="go('/auth/register')">免费注册</button>
        </template>
      </div>
    </header>

    <main>
      <!-- ---------------- 首屏 ---------------- -->
      <section class="hero">
        <div class="hero-copy">
          <p class="eyebrow">🐲 一个不会嫌你啰嗦的地方</p>
          <h1 class="hero-title">
            先照顾好情绪，<br />
            再照顾好生活。
          </h1>
          <p class="hero-desc">
            奶龙会听你说完今天的不顺心，帮你把乱糟糟的心情理一理，
            再陪你记下来、看一看，慢慢找到属于自己的节奏。
          </p>

          <div class="hero-actions">
            <button class="btn btn-primary btn-lg" type="button" @click="startNow">
              {{ loggedIn ? '进入我的空间' : '免费开始使用' }}
            </button>
            <button v-if="!loggedIn" class="btn btn-line btn-lg" type="button" @click="go('/auth/login')">
              我已有账号
            </button>
          </div>

          <ul class="hero-points">
            <li>无需付费</li>
            <li>对话内容仅自己可见</li>
            <li>随时可以注销</li>
          </ul>
        </div>

        <div class="hero-visual">
          <div class="sticker">
            <img :src="heroImg" alt="奶龙陪你聊天" />
            <span class="sticker-tag">今天也可以慢慢来</span>
          </div>
          <div class="bubble bubble-top">
            <b>今天有点累…</b>
            <span>先深呼吸，我们一起看看</span>
          </div>
          <div class="bubble bubble-bottom">
            <b>心情 6/10</b>
            <span>比上周好一点点 🌱</span>
          </div>
        </div>
      </section>

      <!-- ---------------- 功能 ---------------- -->
      <section id="features" class="section">
        <header class="section-head">
          <p class="section-eyebrow">四个小工具</p>
          <h2 class="section-title">照顾情绪这件事，可以很具体</h2>
          <p class="section-desc">登录后全部功能都可以使用，记录都保存在你的账号里。</p>
        </header>

        <div class="feature-grid">
          <article v-for="item in features" :key="item.title" class="feature-card" @click="openFeature(item.path)">
            <span class="feature-icon">{{ item.icon }}</span>
            <h3>{{ item.title }}</h3>
            <p>{{ item.desc }}</p>
            <span class="feature-link">{{ loggedIn ? '去看看 →' : '登录后使用 →' }}</span>
          </article>
        </div>
      </section>

      <!-- ---------------- 怎么用 ---------------- -->
      <section id="howto" class="section">
        <header class="section-head">
          <p class="section-eyebrow">三步开始</p>
          <h2 class="section-title">不用准备什么，现在就能开始</h2>
        </header>

        <ol class="steps">
          <li v-for="(step, index) in steps" :key="step.title" class="step">
            <span class="step-no">{{ index + 1 }}</span>
            <div>
              <h3>{{ step.title }}</h3>
              <p>{{ step.desc }}</p>
            </div>
          </li>
        </ol>
      </section>

      <!-- ---------------- 隐私 ---------------- -->
      <section id="privacy" class="section">
        <div class="privacy">
          <div class="privacy-copy">
            <p class="section-eyebrow">关于隐私</p>
            <h2 class="section-title">你说的话，只属于你</h2>
            <p class="section-desc">
              所有对话、日记和情绪记录都绑定在你的账号下，别人看不到。
              内容只用来陪你复盘情绪，不会用于其他用途。
            </p>
            <ul class="privacy-list">
              <li>🔒 账号密码加密存储</li>
              <li>👀 只有你能查看自己的记录</li>
              <li>🗑️ 随时可以要求注销并清理数据</li>
            </ul>
          </div>

          <div class="privacy-card">
            <p class="privacy-card-title">温馨提醒</p>
            <p class="privacy-card-text">
              奶龙是陪你聊天的伙伴，不能替代专业诊断与治疗。
              如果情绪已经影响到吃饭、睡觉和日常生活，请尽快联系专业机构。
            </p>
            <p class="privacy-hotline">心理援助热线 <b>12356</b></p>
          </div>
        </div>
      </section>

      <!-- ---------------- 行动号召 ---------------- -->
      <section class="cta">
        <h2>今天的心情，值得被记下来</h2>
        <p>注册一个账号，从第一条情绪日记开始。</p>
        <div class="cta-actions">
          <button class="btn btn-ink btn-lg" type="button" @click="startNow">
            {{ loggedIn ? '回到我的空间' : '免费注册' }}
          </button>
          <button v-if="!loggedIn" class="btn btn-ghost btn-lg" type="button" @click="go('/auth/login')">
            已有账号，去登录
          </button>
        </div>
      </section>
    </main>

    <footer class="foot">
      <div class="foot-left">
        <img class="foot-logo" :src="logoImg" alt="" />
        <div>
          <b>奶龙心理健康</b>
          <p>情绪记录 · AI 陪伴 · 心理知识</p>
        </div>
      </div>
      <div class="foot-right">
        <a href="#features">功能</a>
        <a href="#privacy">隐私</a>
        <button class="foot-link" type="button" @click="go('/auth/login?type=admin')">管理员登录</button>
      </div>
      <p class="foot-note">如遇紧急情况，请拨打 12356 心理援助热线 · 本站不提供医疗诊断</p>
    </footer>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import logoImg from '@/img/image.png'
import heroImg from '@/img/奶龙登录页面.png'

const router = useRouter()

const readUser = () => {
  try {
    return JSON.parse(localStorage.getItem('userInfo') || 'null')
  } catch {
    return null
  }
}

const loggedIn = computed(() => Boolean(localStorage.getItem('token') && readUser()))

const go = (path) => router.push(path)

/** 已登录：管理员回后台，普通用户回用户端 */
const goHome = () => {
  const user = readUser()
  go(user?.userType === 2 ? '/back/dashboard' : '/user/home')
}

const startNow = () => (loggedIn.value ? goHome() : go('/auth/register'))

/** 功能卡片：未登录时路由守卫会自动带到登录页并带上 redirect */
const openFeature = (path) => go(path)

const features = [
  { icon: '💬', title: 'AI 情绪疏导', desc: '不用组织语言，想到哪说到哪，奶龙会顺着你的话往下聊。', path: '/user/chat' },
  { icon: '📷', title: '情绪识别', desc: '打开摄像头看一眼表情，帮你判断此刻的情绪状态。', path: '/user/recognition' },
  { icon: '📔', title: '情绪日记', desc: '记录心情分数、睡眠和压力，回头能看到自己的变化。', path: '/user/diary' },
  { icon: '📚', title: '心理知识', desc: '关于焦虑、压力、人际关系的文章，读懂自己也读懂别人。', path: '/user/articles' },
]

const steps = [
  { title: '注册一个账号', desc: '用户名 + 密码就可以了，不需要填一堆资料。' },
  { title: '说说今天怎么样', desc: '和奶龙聊两句，或者只记一个心情分数也算数。' },
  { title: '看看自己的变化', desc: '日记会累积成趋势，情绪起伏会变得看得见。' },
]
</script>

<style lang="scss" scoped>
$ink: #2b2a26;
$yellow: #ffd93b;
$yellow-deep: #f5b301;
$cream: #fffdf4;
$line: #ece5d2;
$muted: #8a8577;

.landing {
  min-height: 100%;
  color: $ink;
  background:
    radial-gradient(circle at 8% -6%, rgba(255, 217, 59, 0.28), transparent 42%),
    radial-gradient(circle at 96% 4%, rgba(255, 159, 69, 0.16), transparent 38%),
    $cream;
}

/* ---------------- 导航 ---------------- */
.nav {
  position: sticky;
  top: 0;
  z-index: 30;
  display: flex;
  align-items: center;
  gap: 24px;
  max-width: 1180px;
  margin: 0 auto;
  padding: 14px 24px;
  background: rgba(255, 253, 244, 0.82);
  backdrop-filter: blur(12px);
}

.brand {
  display: flex;
  align-items: center;
  gap: 10px;
  text-decoration: none;
  color: $ink;
}

.brand-logo {
  width: 40px;
  height: 40px;
  object-fit: cover;
  border: 2px solid $ink;
  border-radius: 13px;
  background: $yellow;
}

.brand-text {
  display: flex;
  flex-direction: column;
  line-height: 1.25;

  b {
    font-size: 16px;
    font-weight: 800;
  }

  i {
    font-size: 11px;
    font-style: normal;
    color: $muted;
  }
}

.nav-links {
  display: flex;
  gap: 4px;
  flex: 1;

  a {
    padding: 8px 14px;
    border-radius: 999px;
    font-size: 14px;
    color: #5c5749;
    text-decoration: none;
    transition: background 0.15s ease, color 0.15s ease;

    &:hover {
      color: $ink;
      background: rgba(255, 217, 59, 0.32);
    }
  }
}

.nav-actions {
  display: flex;
  gap: 10px;
  margin-left: auto;
}

/* ---------------- 按钮 ---------------- */
.btn {
  padding: 10px 20px;
  font-family: inherit;
  font-size: 14px;
  font-weight: 800;
  color: $ink;
  white-space: nowrap;
  cursor: pointer;
  background: #fff;
  border: 2px solid $ink;
  border-radius: 999px;
  transition: transform 0.14s ease, box-shadow 0.14s ease, background 0.14s ease;

  &:hover {
    transform: translateY(-2px);
  }

  &:active {
    transform: translateY(0);
  }
}

.btn-lg {
  padding: 13px 26px;
  font-size: 15px;
}

.btn-primary {
  background: linear-gradient(180deg, #ffe066 0%, #ffd02d 55%, $yellow-deep 100%);
  box-shadow: 3px 3px 0 rgba(43, 42, 38, 0.85);

  &:hover {
    box-shadow: 4px 5px 0 rgba(43, 42, 38, 0.85);
  }
}

.btn-ghost {
  background: rgba(255, 255, 255, 0.7);

  &:hover {
    background: #fff;
  }
}

.btn-line {
  background: transparent;
}

.btn-ink {
  color: #fff;
  background: $ink;
  box-shadow: 3px 3px 0 rgba(255, 217, 59, 0.95);
}

/* ---------------- 首屏 ---------------- */
.hero {
  display: grid;
  grid-template-columns: 1.08fr 0.92fr;
  align-items: center;
  gap: 40px;
  max-width: 1180px;
  margin: 0 auto;
  padding: 40px 24px 70px;
}

.eyebrow {
  display: inline-block;
  margin: 0 0 16px;
  padding: 6px 14px;
  font-size: 12px;
  font-weight: 700;
  color: #7a6414;
  background: #fff6cf;
  border: 2px dashed rgba(43, 42, 38, 0.28);
  border-radius: 999px;
}

.hero-title {
  margin: 0;
  font-size: 52px;
  font-weight: 900;
  line-height: 1.18;
  letter-spacing: 1px;
}

.hero-desc {
  max-width: 470px;
  margin: 18px 0 28px;
  font-size: 15px;
  line-height: 1.9;
  color: #5f5744;
}

.hero-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}

.hero-points {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 22px;
  margin: 24px 0 0;
  padding: 0;
  list-style: none;
  font-size: 12px;
  color: #8a8064;

  li {
    display: flex;
    align-items: center;
    gap: 6px;

    &::before {
      content: '✓';
      color: #0ca30c;
      font-weight: 900;
    }
  }
}

.hero-visual {
  position: relative;
  display: flex;
  justify-content: center;
  padding: 14px 0 42px;
}

.sticker {
  position: relative;
  width: 100%;
  max-width: 400px;
  padding: 12px;
  background: #fff;
  border: 3px solid $ink;
  border-radius: 26px;
  box-shadow: 10px 10px 0 rgba(43, 42, 38, 0.85);
  transform: rotate(-2deg);
  transition: transform 0.25s ease;

  &:hover {
    transform: rotate(0deg) scale(1.01);
  }

  img {
    display: block;
    width: 100%;
    border-radius: 18px;
    aspect-ratio: 4 / 3;
    object-fit: cover;
  }
}

.sticker-tag {
  position: absolute;
  right: 18px;
  bottom: -16px;
  padding: 6px 14px;
  font-size: 12px;
  font-weight: 800;
  background: $yellow;
  border: 2px solid $ink;
  border-radius: 999px;
  box-shadow: 2px 2px 0 rgba(43, 42, 38, 0.8);
}

.bubble {
  position: absolute;
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 10px 14px;
  background: #fff;
  border: 2px solid $ink;
  border-radius: 16px;
  box-shadow: 3px 3px 0 rgba(43, 42, 38, 0.18);
  animation: float 4.5s ease-in-out infinite;

  b {
    font-size: 13px;
  }

  span {
    font-size: 11px;
    color: $muted;
  }
}

.bubble-top {
  top: 0;
  right: -4px;
}

.bubble-bottom {
  bottom: 2px;
  left: -6px;
  animation-delay: 1.4s;
}

@keyframes float {
  0%,
  100% {
    transform: translateY(0);
  }

  50% {
    transform: translateY(-7px);
  }
}

/* ---------------- 通用区块 ---------------- */
.section {
  max-width: 1180px;
  margin: 0 auto;
  padding: 26px 24px 64px;
  scroll-margin-top: 84px;
}

.section-head {
  max-width: 620px;
  margin-bottom: 28px;
}

.section-eyebrow {
  margin: 0 0 10px;
  font-size: 12px;
  font-weight: 800;
  letter-spacing: 2px;
  color: $yellow-deep;
  text-transform: uppercase;
}

.section-title {
  margin: 0;
  font-size: 32px;
  font-weight: 900;
  line-height: 1.35;
}

.section-desc {
  margin: 12px 0 0;
  font-size: 14px;
  line-height: 1.85;
  color: #6f6857;
}

/* ---------------- 功能卡片 ---------------- */
.feature-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 18px;
}

.feature-card {
  display: flex;
  flex-direction: column;
  padding: 22px 20px;
  cursor: pointer;
  background: #fff;
  border: 2px solid $ink;
  border-radius: 22px;
  box-shadow: 5px 5px 0 rgba(43, 42, 38, 0.12);
  transition: transform 0.16s ease, box-shadow 0.16s ease, background 0.16s ease;

  h3 {
    margin: 12px 0 6px;
    font-size: 16px;
  }

  p {
    flex: 1;
    margin: 0 0 14px;
    font-size: 13px;
    line-height: 1.8;
    color: #6f6857;
  }

  &:hover {
    background: #fffdf2;
    transform: translateY(-4px);
    box-shadow: 6px 9px 0 rgba(43, 42, 38, 0.2);
  }
}

.feature-icon {
  display: grid;
  place-items: center;
  width: 46px;
  height: 46px;
  font-size: 24px;
  background: #fff6cf;
  border: 2px solid $line;
  border-radius: 14px;
}

.feature-link {
  font-size: 12px;
  font-weight: 800;
  color: #9a7a12;
}

/* ---------------- 步骤 ---------------- */
.steps {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 18px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.step {
  display: flex;
  gap: 14px;
  padding: 22px 20px;
  background: linear-gradient(170deg, #fffdf4, #fff6d6);
  border: 2px solid $ink;
  border-radius: 22px;

  h3 {
    margin: 0 0 6px;
    font-size: 16px;
  }

  p {
    margin: 0;
    font-size: 13px;
    line-height: 1.8;
    color: #6f6857;
  }
}

.step-no {
  flex-shrink: 0;
  display: grid;
  place-items: center;
  width: 34px;
  height: 34px;
  font-size: 15px;
  font-weight: 900;
  background: $yellow;
  border: 2px solid $ink;
  border-radius: 50%;
  box-shadow: 2px 2px 0 rgba(43, 42, 38, 0.7);
}

/* ---------------- 隐私 ---------------- */
.privacy {
  display: grid;
  grid-template-columns: 1.15fr 0.85fr;
  gap: 22px;
  padding: 34px;
  background: #fff;
  border: 3px solid $ink;
  border-radius: 28px;
  box-shadow: 8px 8px 0 rgba(43, 42, 38, 0.12);
}

.privacy-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin: 20px 0 0;
  padding: 0;
  list-style: none;
  font-size: 13px;
  color: #4f4a3d;
}

.privacy-card {
  padding: 22px;
  background: #fff6cf;
  border: 2px dashed rgba(43, 42, 38, 0.3);
  border-radius: 20px;
}

.privacy-card-title {
  margin: 0 0 10px;
  font-size: 14px;
  font-weight: 900;
}

.privacy-card-text {
  margin: 0;
  font-size: 13px;
  line-height: 1.85;
  color: #5f5744;
}

.privacy-hotline {
  margin: 16px 0 0;
  font-size: 13px;
  color: #6b5a13;

  b {
    font-size: 18px;
    letter-spacing: 1px;
  }
}

/* ---------------- 号召 ---------------- */
.cta {
  max-width: 1180px;
  margin: 0 auto 64px;
  padding: 48px 32px;
  text-align: center;
  background:
    radial-gradient(circle at 82% 18%, rgba(255, 255, 255, 0.88), transparent 42%),
    linear-gradient(120deg, #fff0a8 0%, #ffd93b 58%, #ffc93b 100%);
  border: 3px solid $ink;
  border-radius: 30px;
  box-shadow: 9px 9px 0 rgba(43, 42, 38, 0.16);

  h2 {
    margin: 0;
    font-size: 32px;
    font-weight: 900;
  }

  p {
    margin: 12px 0 24px;
    font-size: 14px;
    color: #5f5116;
  }
}

.cta-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  justify-content: center;
}

/* ---------------- 页脚 ---------------- */
.foot {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 16px 28px;
  max-width: 1180px;
  margin: 0 auto;
  padding: 26px 24px 40px;
  border-top: 1px solid $line;
}

.foot-left {
  display: flex;
  align-items: center;
  gap: 10px;

  b {
    font-size: 14px;
  }

  p {
    margin: 2px 0 0;
    font-size: 11px;
    color: $muted;
  }
}

.foot-logo {
  width: 34px;
  height: 34px;
  object-fit: cover;
  border: 2px solid $ink;
  border-radius: 10px;
}

.foot-right {
  display: flex;
  gap: 16px;
  margin-left: auto;
  font-size: 12px;

  a,
  .foot-link {
    padding: 0;
    font-family: inherit;
    font-size: 12px;
    color: #6f6857;
    text-decoration: none;
    cursor: pointer;
    background: none;
    border: none;

    &:hover {
      color: $ink;
      text-decoration: underline;
    }
  }
}

.foot-note {
  flex-basis: 100%;
  margin: 0;
  font-size: 11px;
  color: #a19a88;
}

/* ---------------- 响应式 ---------------- */
@media (max-width: 1000px) {
  .feature-grid {
    grid-template-columns: repeat(2, 1fr);
  }

  .hero {
    grid-template-columns: 1fr;
    padding-top: 20px;
  }

  .hero-visual {
    order: -1;
  }

  .hero-title {
    font-size: 40px;
  }

  .steps,
  .privacy {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 720px) {
  .nav-links {
    display: none;
  }

  .nav {
    gap: 10px;
    padding: 12px 16px;
  }

  /* 手机端空间紧张：副标题和按钮都收一收，避免折行 */
  .brand-text i {
    display: none;
  }

  .nav-actions .btn {
    padding: 9px 15px;
    font-size: 13px;
  }

  .hero-title {
    font-size: 32px;
  }

  .section-title,
  .cta h2 {
    font-size: 24px;
  }

  .feature-grid {
    grid-template-columns: 1fr;
  }

  .bubble {
    display: none;
  }

  .foot-right {
    margin-left: 0;
  }
}
</style>
