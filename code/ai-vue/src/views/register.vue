<template>
  <div class="register">
    <div class="auth-card">
      <header class="card-head">
        <router-link class="back-home" to="/">
          <el-icon class="icon">
            <ArrowLeft />
          </el-icon>
          <span>返回首页</span>
        </router-link>

        <NailongAvatar />

        <h2 class="card-title">创建账号</h2>
        <p class="card-subtitle">{{ form.applyAdmin ? '提交后需要管理员审核通过' : '注册后即可开始和奶龙聊天' }}</p>
      </header>

      <el-form ref="formRef" class="auth-form" :model="form" :rules="rules" label-position="top" size="large">
        <el-form-item label="用户名" prop="username">
          <el-input v-model="form.username" placeholder="请输入用户名" clearable />
        </el-form-item>

        <el-form-item label="昵称" prop="nickname">
          <el-input v-model="form.nickname" placeholder="请输入昵称（可选）" clearable />
        </el-form-item>

        <el-form-item label="密码" prop="password">
          <el-input
            v-model="form.password"
            type="password"
            placeholder="请输入密码"
            show-password
          />
        </el-form-item>

        <el-form-item label="确认密码" prop="confirmPassword">
          <el-input
            v-model="form.confirmPassword"
            type="password"
            placeholder="请再次输入密码"
            show-password
          />
        </el-form-item>

        <!-- 管理员账号不开放自助注册，只能提交申请，由站点所有者审核 -->
        <div class="apply-box" :class="{ 'is-on': form.applyAdmin }">
          <el-checkbox v-model="form.applyAdmin">我要申请管理员权限</el-checkbox>
          <p class="apply-desc">
            {{
              form.applyAdmin
                ? '提交后账号会进入待审核状态，管理员审核通过后才能登录后台；审核期间无法登录。'
                : '普通账号注册后可以直接登录使用全部功能；管理员权限需要站点所有者同意。'
            }}
          </p>
        </div>

        <div class="form-extra">
          <el-checkbox v-model="form.agree">我已阅读并同意用户协议</el-checkbox>
        </div>

        <el-button class="submit-btn" type="primary" size="large" :loading="loading" @click="handleRegister">
          {{ form.applyAdmin ? '提交申请' : '注 册' }}
        </el-button>
      </el-form>

      <p class="card-foot">
        已有账号？
        <router-link class="link" to="/auth/login">返回登录</router-link>
      </p>
    </div>
  </div>
</template>

<script setup>
import { reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { ArrowLeft } from '@element-plus/icons-vue'
import { register } from '@/api/admin'
import NailongAvatar from '@/component/NailongAvatar.vue'

const route = useRoute()
const router = useRouter()
const formRef = ref(null)
const loading = ref(false)

const form = reactive({
  username: '',
  nickname: '',
  password: '',
  confirmPassword: '',
  agree: false,
  // 从「管理员登录 → 申请管理员账号」进来时默认勾上
  applyAdmin: route.query.apply === 'admin',
})

const rules = reactive({
  username: [
    { required: true, message: '请输入用户名', trigger: 'blur' },
    { min: 3, max: 20, message: '用户名长度为 3-20 个字符', trigger: 'blur' },
  ],
  password: [
    { required: true, message: '请输入密码', trigger: 'blur' },
    { min: 6, message: '密码至少 6 位', trigger: 'blur' },
  ],
  confirmPassword: [
    { required: true, message: '请再次输入密码', trigger: 'blur' },
    {
      validator: (_rule, value, callback) => {
        if (value !== form.password) callback(new Error('两次输入的密码不一致'))
        else callback()
      },
      trigger: 'blur',
    },
  ],
})

const handleRegister = async () => {
  if (!formRef.value) return
  try {
    await formRef.value.validate()
  } catch {
    return
  }
  if (!form.agree) {
    ElMessage.warning('请先阅读并同意用户协议')
    return
  }

  loading.value = true
  try {
    await register({
      username: form.username,
      password: form.password,
      nickname: form.nickname || form.username,
      applyAdmin: form.applyAdmin,
    })
    if (form.applyAdmin) {
      ElMessage.success('管理员申请已提交，等待站点所有者审核通过后即可登录')
      router.replace('/auth/login?type=admin')
    } else {
      ElMessage.success('注册成功，请登录开始记录心情')
      router.replace('/auth/login')
    }
  } catch {
    // request.js 已提示具体原因（用户名已存在等）
  } finally {
    loading.value = false
  }
}
</script>

<style lang="scss" scoped>
// 卡片样式和 login.vue 共用，见 src/styles/auth-card.scss
@use '@/styles/auth-card.scss';

.register {
  width: 100%;
  max-width: 420px;
}

/* 申请管理员的小面板：勾选后整块变黄，提示这是需要审核的入口 */
.apply-box {
  margin: -4px 0 18px;
  padding: 12px 14px;
  background: rgba(255, 255, 255, 0.6);
  border: 2px dashed rgba(43, 42, 38, 0.22);
  border-radius: 14px;
  transition: background 0.16s ease, border-color 0.16s ease;

  &.is-on {
    background: #fff6cf;
    border-color: rgba(43, 42, 38, 0.4);
  }
}

.apply-desc {
  margin: 6px 0 0;
  font-size: 11px;
  line-height: 1.7;
  color: #8a7a54;
}
</style>
