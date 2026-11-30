<template>
  <div class="login">
    <div class="auth-card">
      <header class="card-head">
        <router-link class="back-home" to="/">
          <el-icon class="icon">
            <ArrowLeft />
          </el-icon>
          <span>返回首页</span>
        </router-link>

        <NailongAvatar />

        <h2 class="card-title">{{ current.title }}</h2>
        <p class="card-subtitle">{{ current.subtitle }}</p>

        <p v-if="lockedHint" class="locked-hint">
          <el-icon><Lock /></el-icon>
          <span>{{ lockedHint }}</span>
        </p>
      </header>

      <!-- 身份切换：用户端 / 管理端 -->
      <div class="role-tabs" role="tablist" aria-label="选择登录身份">
        <button
          v-for="tab in tabs"
          :key="tab.value"
          class="role-tab"
          :class="{ 'is-active': role === tab.value }"
          type="button"
          role="tab"
          :aria-selected="role === tab.value"
          @click="switchRole(tab.value)"
        >
          <el-icon class="role-icon">
            <component :is="tab.icon" />
          </el-icon>
          <span>{{ tab.label }}</span>
        </button>
      </div>

      <el-form
        ref="formRef"
        class="auth-form"
        :model="form"
        label-position="top"
        size="large"
        :rules="rules"
        @submit.prevent
      >
        <el-form-item label="用户名" prop="username">
          <el-input
            v-model="form.username"
            :placeholder="current.usernamePlaceholder"
            :prefix-icon="User"
            autocomplete="username"
            clearable
            @keyup.enter="handleLogin"
          />
        </el-form-item>

        <el-form-item label="密码" prop="password">
          <el-input
            v-model="form.password"
            type="password"
            placeholder="请输入密码"
            :prefix-icon="Lock"
            autocomplete="current-password"
            show-password
            @keyup.enter="handleLogin"
          />
        </el-form-item>

        <div class="form-extra">
          <el-checkbox v-model="form.remember">记住账号</el-checkbox>
          <span class="extra-tip">忘记密码请联系管理员重置</span>
        </div>

        <el-button
          class="submit-btn"
          type="primary"
          size="large"
          :loading="loading"
          @click="handleLogin"
        >
          {{ current.submit }}
        </el-button>
      </el-form>

      <p v-if="role === 'user'" class="card-foot">
        还没有账号？
        <router-link class="link" to="/auth/register">立即注册</router-link>
      </p>
      <p v-else class="card-foot">
        需要管理员权限？
        <router-link class="link" to="/auth/register?apply=admin">申请管理员账号</router-link>
        ，审核通过后即可登录
      </p>

      <p class="demo-tip">{{ current.demo }}</p>
    </div>
  </div>
</template>

<script setup>
import { computed, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { ArrowLeft, Lock, Setting, User } from '@element-plus/icons-vue'
import { login } from '@/api/admin'
import NailongAvatar from '@/component/NailongAvatar.vue'

const route = useRoute()
const router = useRouter()

/** 两种身份的文案 / 落地页差异都收在这里，模板只读 current */
const ROLES = {
  user: {
    value: 'user',
    label: '用户登录',
    icon: User,
    title: '欢迎回来',
    subtitle: '登录后继续记录你的心情',
    usernamePlaceholder: '请输入用户名',
    submit: '登 录',
    home: '/user/home',
    demo: '全部功能需登录后使用，账号数据仅你自己可见',
  },
  admin: {
    value: 'admin',
    label: '管理员登录',
    icon: Setting,
    title: '管理员登录',
    subtitle: '登录后进入数据与内容管理后台',
    usernamePlaceholder: '请输入管理员账号',
    submit: '进入后台',
    home: '/back/dashboard',
    demo: '管理员权限需站点所有者审核通过后开放',
  },
}
const tabs = [ROLES.user, ROLES.admin]

/** 身份以地址栏 ?type= 为准，刷新和浏览器后退都能停在同一个 tab */
const normalizeRole = (value) => (value === 'admin' ? 'admin' : 'user')
const role = ref(normalizeRole(route.query.type))

const current = computed(() => ROLES[role.value])

// 记住账号只在本地存用户名，密码永远不落盘
const REMEMBER_KEY = 'login:remember'
const readRemembered = () => {
  try {
    return JSON.parse(localStorage.getItem(REMEMBER_KEY) || '{}') || {}
  } catch {
    return {}
  }
}
const remembered = readRemembered()

// 两个身份各留一份表单，来回切换不会把对方填到一半的账号冲掉
const forms = reactive({
  user: {
    username: remembered.user?.username || '',
    password: '',
    remember: remembered.user?.remember ?? true,
  },
  admin: {
    username: remembered.admin?.username || '',
    password: '',
    remember: remembered.admin?.remember ?? true,
  },
})
const form = computed(() => forms[role.value])

const rules = {
  username: [{ required: true, message: '请输入用户名', trigger: 'blur' }],
  password: [{ required: true, message: '请输入密码', trigger: 'blur' }],
}

const formRef = ref(null)
const loading = ref(false)

/** 被守卫从功能页拦下来时，明确告诉用户为什么要先登录 */
const FEATURE_NAMES = {
  '/user/home': '首页',
  '/user/chat': 'AI 问答',
  '/user/diary': '情绪日记',
  '/user/articles': '知识文章',
  '/user/recognition': '情绪识别',
  '/user/profile': '我的',
}

const lockedHint = computed(() => {
  const redirect = route.query.redirect
  if (typeof redirect !== 'string') return ''
  const matched = Object.keys(FEATURE_NAMES).find(
    (path) => redirect === path || redirect.startsWith(`${path}/`)
  )
  if (!matched) return ''
  return `「${FEATURE_NAMES[matched]}」需要登录后才能使用`
})

const switchRole = (next) => {
  if (role.value === next) return
  role.value = next
  // 切换 tab 后把上一份表单的红字提示清掉
  formRef.value?.clearValidate()
  router.replace({ query: { ...route.query, type: next } })
}

watch(
  () => route.query.type,
  (value) => {
    role.value = normalizeRole(value)
  }
)

const persistRemember = () => {
  const snapshot = { ...readRemembered() }
  if (form.value.remember && form.value.username) {
    snapshot[role.value] = { username: form.value.username, remember: true }
  } else {
    delete snapshot[role.value]
  }
  localStorage.setItem(REMEMBER_KEY, JSON.stringify(snapshot))
}

/** redirect 只接受和当前身份匹配的路径，防止普通用户被带到后台 */
const resolveRedirect = (isAdmin) => {
  const redirect = route.query.redirect
  const base = isAdmin ? '/back' : '/user'
  if (typeof redirect === 'string' && redirect.startsWith(base)) return redirect
  return isAdmin ? '/back/dashboard' : '/user/home'
}

const handleLogin = async () => {
  if (!formRef.value) return
  try {
    await formRef.value.validate()
  } catch {
    return
  }

  loading.value = true
  try {
    const data = await login({
      username: form.value.username,
      password: form.value.password,
    })
    const userinfo = data?.userinfo
    if (!data?.token || !userinfo) {
      ElMessage.error('登录失败，请检查账号密码')
      return
    }

    const isAdmin = userinfo.userType === 2

    // 身份校验：在哪个入口登录，就必须是对应角色的账号
    if (role.value === 'admin' && !isAdmin) {
      ElMessage.warning('该账号不是管理员，请切换到「用户登录」')
      return
    }
    if (role.value === 'user' && isAdmin) {
      ElMessage.warning('这是管理员账号，请切换到「管理员登录」')
      return
    }

    localStorage.setItem('token', data.token)
    // 统一用 userInfo（与 request.js / router 守卫保持一致）
    localStorage.setItem('userInfo', JSON.stringify(userinfo))
    form.value.password = ''
    persistRemember()

    ElMessage.success(`欢迎回来，${userinfo.nickname || userinfo.username}`)
    router.replace(resolveRedirect(isAdmin))
  } catch (err) {
    // 业务失败（用户名或密码错误等）已由 request.js 统一提示，这里只兜网络异常
    if (err?.message === 'Network Error' || err?.code === 'ECONNABORTED') {
      ElMessage.error('登录请求失败，请确认后端服务已启动')
    }
  } finally {
    loading.value = false
  }
}
</script>

<style lang="scss" scoped>
// 卡片样式和 register.vue 共用，见 src/styles/auth-card.scss
@use '@/styles/auth-card.scss';

$nl-yellow: #ffd93b;
$nl-yellow-deep: #f5b301;
$nl-ink: #2b2a26;

.login {
  width: 100%;
  max-width: 420px;
}

/* ---------------- 身份切换 ---------------- */
.role-tabs {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 6px;
  margin-top: 20px;
  padding: 5px;
  background-color: rgba(255, 255, 255, 0.72);
  border: 2px solid $nl-ink;
  border-radius: 16px;
}

.role-tab {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  height: 40px;
  padding: 0 8px;
  font-family: inherit;
  font-size: 14px;
  font-weight: 700;
  color: #8a7a54;
  cursor: pointer;
  background-color: transparent;
  border: none;
  border-radius: 11px;
  transition:
    color 0.16s ease,
    background-color 0.16s ease,
    box-shadow 0.16s ease;

  .role-icon {
    font-size: 15px;
  }

  &:hover {
    color: #5c4f33;
    background-color: rgba(255, 217, 59, 0.24);
  }

  &.is-active {
    color: $nl-ink;
    background: linear-gradient(180deg, #ffe066 0%, #ffd02d 55%, $nl-yellow-deep 100%);
    box-shadow: 2px 2px 0 rgba(43, 42, 38, 0.8);
  }

  &.is-active:hover {
    background: linear-gradient(180deg, #ffe98c 0%, #ffd847 55%, #f8bb0c 100%);
  }
}

// 加了 tab 之后表单上方留白收紧一点
.auth-card :deep(.auth-form.el-form) {
  margin-top: 20px;
}

.extra-tip {
  font-size: 12px;
  color: #a19a88;
}

/* 被拦截提示：让用户知道功能不是坏了，而是需要登录 */
.locked-hint {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin: 14px 0 0;
  padding: 6px 14px;
  font-size: 12px;
  font-weight: 700;
  color: #7a6414;
  background: #fff6cf;
  border: 2px dashed rgba(43, 42, 38, 0.28);
  border-radius: 999px;
}

.demo-tip {
  margin: 12px 0 0;
  font-size: 11px;
  color: #a19a88;
  letter-spacing: 0.2px;
  text-align: center;
}
</style>
