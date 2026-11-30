import axios from 'axios'
import { ElMessage } from 'element-plus'

const service = axios.create({
  baseURL: '/api',
  timeout: 15000,
})

// 请求拦截器：把 token 放到自定义请求头里（后端约定，不是 Authorization）
service.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token')
    if (token) config.headers.token = token
    return config
  },
  (error) => Promise.reject(error)
)

const toLogin = () => {
  // 在后台掉线就回管理员登录，用户端掉线回用户登录，别让人重新选身份
  const isBackend = window.location.pathname.startsWith('/back')
  localStorage.removeItem('token')
  localStorage.removeItem('userInfo')
  if (!window.location.pathname.startsWith('/auth/login')) {
    window.location.href = isBackend ? '/auth/login?type=admin' : '/auth/login?type=user'
  }
}

// 响应拦截器：成功只返回 data.data；业务失败统一 reject
service.interceptors.response.use(
  (response) => {
    const { data, config } = response

    if (data.code === 200) return data.data

    // code 可能是字符串 "-1"（Mock/SQL 约定），也可能是数字，统一兼容
    if (data.code === '-1' || data.code === -1) {
      const msg = data.msg || '请求失败'
      if (!config.url?.includes('/login')) {
        ElMessage.error(msg)
        toLogin()
      } else {
        ElMessage.error(msg)
      }
      return Promise.reject(new Error(msg))
    }

    // 其他非标准返回：明确提示，避免调用方拿到形状不一致的 axios response
    ElMessage.error(data.msg || '请求失败')
    return Promise.reject(new Error(data.msg || '请求失败'))
  },
  (error) => {
    if (error.response?.status === 401) toLogin()
    return Promise.reject(error)
  }
)

export default service
