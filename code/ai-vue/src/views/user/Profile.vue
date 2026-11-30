<template>
  <div class="u-page profile-page">
    <section class="profile-hero">
      <div class="avatar-wrap">
        <el-avatar :src="user.avatar || ''" :size="76">
          {{ initial }}
        </el-avatar>
        <span class="avatar-badge">🐲</span>
      </div>
      <div class="hero-text">
        <h1>{{ user.nickname || user.username || '同学' }}</h1>
        <p>
          <span class="role">{{ user.userType === 2 ? '管理员' : '普通用户' }}</span>
          <span v-if="user.username" class="u-muted">@{{ user.username }}</span>
        </p>
        <p class="hero-slogan">你已经在奶龙这里，认真照顾自己 {{ joinDays }} 天了。</p>
      </div>
      <el-button class="logout" round @click="logout">退出登录</el-button>
    </section>

    <div class="stats">
      <div v-for="s in stats" :key="s.label" class="stat">
        <span class="stat-icon">{{ s.icon }}</span>
        <b>{{ s.value }}</b>
        <span>{{ s.label }}</span>
      </div>
    </div>

    <div class="cols">
      <section class="u-card">
        <h2 class="card-title">账号信息</h2>
        <dl class="info-list">
          <div><dt>用户名</dt><dd>{{ user.username || '—' }}</dd></div>
          <div><dt>昵称</dt><dd>{{ user.nickname || '—' }}</dd></div>
          <div><dt>邮箱</dt><dd>{{ user.email || '未绑定' }}</dd></div>
          <div><dt>手机号</dt><dd>{{ user.phone || '未绑定' }}</dd></div>
          <div><dt>生日</dt><dd>{{ user.birthday || '未填写' }}</dd></div>
          <div><dt>注册时间</dt><dd>{{ dateText(user.createdAt) }}</dd></div>
        </dl>
      </section>

      <section class="u-card">
        <h2 class="card-title">自我照顾小贴士</h2>
        <ul class="tips">
          <li v-for="t in tips" :key="t.title">
            <span>{{ t.icon }}</span>
            <div>
              <b>{{ t.title }}</b>
              <p>{{ t.desc }}</p>
            </div>
          </li>
        </ul>
      </section>
    </div>

    <section class="u-card danger">
      <div>
        <b>需要帮助的时候</b>
        <p class="u-muted">
          如果你正经历难以承受的情绪，请立刻联系身边信任的人，或拨打 12356 心理援助热线（24 小时）。
        </p>
      </div>
      <el-button round @click="go('/user/chat')">和奶龙聊聊</el-button>
    </section>
  </div>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { getMyDiaries, getMyInfo, getMySessions } from '@/api/user'

const router = useRouter()

const user = reactive({})
const diaryTotal = ref(0)
const sessionTotal = ref(0)

onMounted(load)

async function load() {
  try {
    const info = await getMyInfo()
    Object.assign(user, info || {})
  } catch {
    // request.js 已提示
  }
  try {
    const [diaries, sessions] = await Promise.all([
      getMyDiaries({ currentPage: 1, size: 1 }),
      getMySessions({ currentPage: 1, size: 1 }),
    ])
    diaryTotal.value = diaries?.total || 0
    sessionTotal.value = sessions?.total || 0
  } catch {
    // 统计失败不影响页面主体
  }
}

const initial = computed(() => (user.nickname || user.username || '我').slice(0, 1))

const joinDays = computed(() => {
  const start = user.createdAt ? new Date(String(user.createdAt).replace(' ', 'T')) : null
  if (!start || Number.isNaN(start.getTime())) return 1
  return Math.max(1, Math.ceil((Date.now() - start.getTime()) / 86400000))
})

const stats = computed(() => [
  { icon: '📔', label: '情绪记录', value: diaryTotal.value },
  { icon: '💬', label: '对话次数', value: sessionTotal.value },
  { icon: '🐲', label: '陪伴天数', value: joinDays.value },
])

const tips = [
  { icon: '🌙', title: '先睡好', desc: '固定作息比睡够时长更重要，睡前半小时放下手机。' },
  { icon: '🚶', title: '动一动', desc: '每天 20 分钟散步，情绪会跟着身体慢慢松下来。' },
  { icon: '🫂', title: '说出来', desc: '把感受讲给信任的人听，本身就是一种疗愈。' },
]

const dateText = (value) => (value ? String(value).slice(0, 10) : '—')

const go = (path) => router.push(path)

const logout = () => {
  localStorage.removeItem('token')
  localStorage.removeItem('userInfo')
  ElMessage.success('已退出登录')
  router.replace('/auth/login')
}
</script>

<style lang="scss" scoped>
@use '@/styles/user.scss';

.profile-page {
  max-width: 960px;
}

.profile-hero {
  display: flex;
  align-items: center;
  gap: 20px;
  padding: 26px 28px;
  border: 2px solid #2b2a26;
  border-radius: 24px;
  background: linear-gradient(120deg, #fff0a8, #ffd93b);
  box-shadow: 7px 7px 0 rgba(43, 42, 38, 0.12);

  h1 {
    margin: 0;
    font-size: 26px;
    color: #2b2a26;
  }
}

.avatar-wrap {
  position: relative;
  flex-shrink: 0;

  :deep(.el-avatar) {
    border: 3px solid #2b2a26;
    background: #fffdf4;
    font-size: 26px;
  }
}

.avatar-badge {
  position: absolute;
  right: -4px;
  bottom: -4px;
  font-size: 20px;
}

.hero-text {
  flex: 1;
  min-width: 0;

  p {
    display: flex;
    align-items: center;
    gap: 10px;
    margin: 6px 0 0;
    font-size: 13px;
  }
}

.role {
  padding: 1px 10px;
  border-radius: 999px;
  background: rgba(43, 42, 38, 0.85);
  color: #fff6cf;
  font-size: 11px;
}

.hero-slogan {
  color: #6b5a13;
}

.logout {
  flex-shrink: 0;
  align-self: flex-start;
}

.stats {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 14px;
  margin-top: 18px;
}

.stat {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 16px 18px;
  background: #fff;
  border: 1px solid #ece5d2;
  border-radius: 18px;

  b {
    font-size: 24px;
    color: #2b2a26;
    line-height: 1.3;
  }

  span:last-child {
    font-size: 12px;
    color: #8a8577;
  }
}

.stat-icon {
  font-size: 20px;
}

.cols {
  display: grid;
  grid-template-columns: 1.1fr 1fr;
  gap: 18px;
  margin-top: 18px;
}

.card-title {
  margin: 0 0 14px;
  font-size: 16px;
  font-weight: 800;
  color: #2b2a26;
}

.info-list {
  margin: 0;

  div {
    display: flex;
    justify-content: space-between;
    gap: 12px;
    padding: 9px 0;
    border-bottom: 1px dashed #efe8d6;

    &:last-child {
      border-bottom: none;
    }
  }

  dt {
    color: #8a8577;
    font-size: 13px;
  }

  dd {
    margin: 0;
    color: #2b2a26;
    font-size: 13px;
    text-align: right;
    word-break: break-all;
  }
}

.tips {
  list-style: none;
  margin: 0;
  padding: 0;

  li {
    display: flex;
    gap: 12px;
    padding: 10px 0;
    border-bottom: 1px dashed #efe8d6;

    &:last-child {
      border-bottom: none;
    }

    span {
      font-size: 20px;
    }

    b {
      font-size: 13px;
      color: #2b2a26;
    }

    p {
      margin: 3px 0 0;
      font-size: 12px;
      color: #8a8577;
      line-height: 1.7;
    }
  }
}

.danger {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin-top: 18px;

  b {
    color: #2b2a26;
  }

  p {
    margin: 6px 0 0;
    line-height: 1.8;
  }
}

@media (max-width: 760px) {
  .profile-hero {
    flex-wrap: wrap;
  }

  .logout {
    order: 3;
  }

  .cols {
    grid-template-columns: 1fr;
  }

  .danger {
    flex-direction: column;
    align-items: flex-start;
  }
}

@media (max-width: 520px) {
  .stats {
    grid-template-columns: 1fr;
  }
}
</style>
