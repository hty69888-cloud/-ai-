<template>
  <el-header class="navbar">
    <div class="flex-box">
      <el-button class="collapse-btn" text @click="handleCollapse" aria-label="折叠侧边栏">
        <el-icon><Expand /></el-icon>
      </el-button>
      <span class="title-mark"></span>
      <p class="page-title">{{ pageTitle }}</p>
    </div>
    <div class="flex-box">
      <el-tag class="mode-tag" effect="plain" round>🐲 奶龙心理健康 · 管理端</el-tag>
      <el-dropdown @command="handleCommand">
        <div class="flex-box user-box">
          <el-avatar :src="user.avatar || ''" :size="34" class="avatar">
            {{ (user.nickname || 'A').slice(0, 1) }}
          </el-avatar>
          <p class="user-name">{{ user.nickname || 'admin' }}</p>
          <el-icon class="arrow"><ArrowDown /></el-icon>
        </div>
        <template #dropdown>
          <el-dropdown-menu>
            <el-dropdown-item command="logout">退出登录</el-dropdown-item>
          </el-dropdown-menu>
        </template>
      </el-dropdown>
    </div>
  </el-header>
</template>

<script setup>
defineOptions({
  name: 'NavBar',
})
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { useAdminStore } from '@/stores/admin'
import { Expand, ArrowDown } from '@element-plus/icons-vue'

const route = useRoute()
const router = useRouter()
const adminStore = useAdminStore()

const pageTitle = computed(() => route.meta.title || '奶龙心理健康')

const readUser = () => {
  try {
    return JSON.parse(localStorage.getItem('userInfo') || '{}') || {}
  } catch {
    return {}
  }
}
const user = ref(readUser())

// 切换侧边栏折叠状态
const handleCollapse = () => {
  adminStore.toggleCollapse()
}

const handleCommand = (command) => {
  if (command !== 'logout') return
  localStorage.removeItem('token')
  localStorage.removeItem('userInfo')
  ElMessage.success('已退出登录')
  router.replace('/auth/login?type=admin')
}
</script>

<style lang="scss" scoped>
$ink: #2b2a26;
$yellow: #ffd93b;
$line: #ece5d2;

.navbar {
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 22px;
  background: transparent;

  .flex-box {
    display: flex;
    align-items: center;
    gap: 10px;
  }

  .collapse-btn {
    width: 34px;
    height: 34px;
    padding: 0;
    border-radius: 10px;
    border: 1px solid $line;
    background: #fff;
    color: $ink;
    font-size: 17px;
    box-shadow: none;

    &:hover {
      background: #fff6d6;
      border-color: #e0c877;
      color: $ink;
    }
  }

  /* 标题左边一小块奶龙黄，和用户端的胶囊导航呼应 */
  .title-mark {
    width: 6px;
    height: 22px;
    border-radius: 999px;
    background: linear-gradient(180deg, #ffe066, $yellow);
    box-shadow: 2px 2px 0 rgba(43, 42, 38, 0.8);
  }

  .page-title {
    margin: 0 0 0 2px;
    font-size: 20px;
    font-weight: 800;
    color: $ink;
    letter-spacing: 0.3px;
  }

  .mode-tag {
    margin-right: 8px;
    color: #8a6f2e;
    background: #fff8de;
    border-color: #f0d99a;
    font-weight: 600;
  }

  .user-box {
    cursor: pointer;
    padding: 4px 12px 4px 4px;
    border: 1px solid $line;
    border-radius: 999px;
    background: #fff;
    transition: border-color 0.15s ease;

    &:hover {
      border-color: #d9c98b;
    }
  }

  .avatar {
    background: $yellow;
    color: $ink;
    font-weight: 800;
    border: 2px solid $ink;
  }

  .user-name {
    margin: 0;
    color: $ink;
    font-size: 13px;
    font-weight: 700;
  }

  .arrow {
    color: #a19a88;
    font-size: 12px;
  }
}

@media (max-width: 760px) {
  .navbar {
    padding: 0 12px;
  }

  .mode-tag,
  .user-name {
    display: none;
  }

  .page-title {
    font-size: 16px;
  }
}
</style>
