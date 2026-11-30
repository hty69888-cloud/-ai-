<template>
  <div class="user-shell">
    <header class="u-header">
      <router-link class="brand" to="/user/home">
        <img class="logo" :src="logoImg" alt="奶龙心理健康" />
        <div class="brand-text">
          <b>奶龙心理健康</b>
          <span>陪你看见每一种情绪</span>
        </div>
      </router-link>

      <nav class="nav">
        <router-link
          v-for="item in navs"
          :key="item.path"
          :to="item.path"
          class="nav-item"
          active-class="active"
        >
          {{ item.label }}
        </router-link>
      </nav>

      <el-dropdown trigger="click" @command="handleCommand">
        <button class="me" type="button">
          <el-avatar :src="user.avatar || ''" :size="30">
            {{ initial }}
          </el-avatar>
          <span class="me-name">{{ user.nickname || user.username || '我' }}</span>
        </button>
        <template #dropdown>
          <el-dropdown-menu>
            <el-dropdown-item command="home">我的主页</el-dropdown-item>
            <el-dropdown-item command="profile">个人中心</el-dropdown-item>
            <el-dropdown-item command="diary">情绪日记</el-dropdown-item>
            <el-dropdown-item command="logout" divided>退出登录</el-dropdown-item>
          </el-dropdown-menu>
        </template>
      </el-dropdown>
    </header>

    <main class="u-main">
      <router-view />
    </main>

    <footer class="u-foot">
      <span>🐲 奶龙心理健康 · 你的情绪值得被认真对待</span>
      <span class="u-foot-tip">如遇紧急情况，请拨打 12356 心理援助热线</span>
    </footer>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import logoImg from '@/img/image.png'

const router = useRouter()

const navs = [
  { path: '/user/home', label: '首页' },
  { path: '/user/chat', label: 'AI 问答' },
  { path: '/user/diary', label: '情绪日记' },
  { path: '/user/articles', label: '知识文章' },
  { path: '/user/recognition', label: '情绪识别' },
]

let user = {}
try {
  user = JSON.parse(localStorage.getItem('userInfo') || '{}') || {}
} catch {
  user = {}
}

const initial = computed(() => (user.nickname || user.username || '我').slice(0, 1))

const handleCommand = (command) => {
  if (command === 'logout') {
    localStorage.removeItem('token')
    localStorage.removeItem('userInfo')
    ElMessage.success('已退出登录')
    router.replace('/auth/login')
    return
  }
  const routes = { home: '/user/home', profile: '/user/profile', diary: '/user/diary' }
  router.push(routes[command] || '/user/home')
}
</script>

<style lang="scss" scoped>
$ink: #2b2a26;
$yellow: #ffd93b;
$cream: #fffdf4;
$line: #ece5d2;
$muted: #8a8577;

.user-shell {
  min-height: 100%;
  display: flex;
  flex-direction: column;
  background:
    radial-gradient(circle at 12% 0%, rgba(255, 217, 59, 0.18), transparent 34%),
    $cream;
}

.u-header {
  position: sticky;
  top: 0;
  z-index: 20;
  display: flex;
  align-items: center;
  gap: 20px;
  padding: 12px 24px;
  background: rgba(255, 253, 244, 0.92);
  backdrop-filter: blur(10px);
  border-bottom: 1px solid $line;
}

.brand {
  display: flex;
  align-items: center;
  gap: 10px;
  text-decoration: none;
  color: $ink;
  flex-shrink: 0;
}

.logo {
  width: 38px;
  height: 38px;
  border-radius: 12px;
  object-fit: cover;
  border: 2px solid $ink;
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

  span {
    font-size: 11px;
    color: $muted;
  }
}

.nav {
  display: flex;
  align-items: center;
  gap: 4px;
  flex: 1;
  overflow-x: auto;
  scrollbar-width: none;

  &::-webkit-scrollbar {
    display: none;
  }
}

.nav-item {
  flex-shrink: 0;
  padding: 8px 14px;
  border-radius: 999px;
  font-size: 14px;
  color: #5c5749;
  text-decoration: none;
  transition: background 0.15s ease, color 0.15s ease;

  &:hover {
    background: rgba(255, 217, 59, 0.28);
    color: $ink;
  }

  &.active {
    background: $yellow;
    color: $ink;
    font-weight: 700;
    box-shadow: 0 2px 0 rgba(43, 42, 38, 0.9);
  }
}

.me {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 4px 10px 4px 4px;
  border: 1px solid $line;
  border-radius: 999px;
  background: #fff;
  cursor: pointer;
  font-family: inherit;

  &:hover {
    border-color: #d9c98b;
  }
}

.me-name {
  max-width: 110px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 13px;
  color: $ink;
}

.u-main {
  flex: 1;
}

.u-foot {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 6px 18px;
  padding: 22px 16px 30px;
  font-size: 12px;
  color: #a19a88;
  text-align: center;
}

.u-foot-tip {
  color: #b09a5a;
}

@media (max-width: 760px) {
  .u-header {
    flex-wrap: wrap;
    gap: 8px 12px;
    padding: 10px 14px;
  }

  .brand-text span {
    display: none;
  }

  .nav {
    order: 3;
    flex-basis: 100%;
  }

  .me-name {
    display: none;
  }
}
</style>
