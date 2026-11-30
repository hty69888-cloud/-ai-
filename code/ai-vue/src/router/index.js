import { createRouter, createWebHistory } from 'vue-router'
import BaseLayout from '@/component/BaseLayout.vue'
import AuthLayout from '@/component/AuthLayout.vue'
import UserLayout from '@/component/UserLayout.vue'

const readUser = () => {
  try {
    return JSON.parse(localStorage.getItem('userInfo') || 'null')
  } catch {
    return null
  }
}

const baseRouters = [
  {
    // 公开首页：任何人打开网站先看到这里，功能入口再要求登录
    path: '/',
    component: () => import('@/views/Landing.vue'),
    meta: { title: '首页', public: true },
  },
  {
    path: '/back',
    component: BaseLayout,
    meta: { requiresAdmin: true },
    redirect: '/back/dashboard',
    children: [
      {
        path: 'dashboard',
        component: () => import('@/views/dashboard.vue'),
        meta: {
          title: '数据分析',
          icon: 'Odometer',
        },
      },
      {
        path: 'consult',
        component: () => import('@/views/consult.vue'),
        meta: {
          title: 'AI 问答',
          icon: 'Message',
        },
      },
      {
        path: 'emotional',
        component: () => import('@/views/emotional.vue'),
        meta: {
          title: '情绪分析',
          icon: 'TrendCharts',
        },
      },
      {
        path: 'recognition',
        component: () => import('@/views/recognition.vue'),
        meta: {
          title: '情绪识别',
          icon: 'Camera',
        },
      },
      {
        path: 'knowledge',
        component: () => import('@/views/knowledge.vue'),
        meta: {
          title: '知识文章',
          icon: 'ChatLineSquare',
        },
      },
      {
        path: 'users',
        component: () => import('@/views/users.vue'),
        meta: {
          title: '用户管理',
          icon: 'UserFilled',
        },
      },
    ],
  },
  {
    path: '/user',
    component: UserLayout,
    meta: { requiresAuth: true },
    redirect: '/user/home',
    children: [
      {
        path: 'home',
        component: () => import('@/views/user/Home.vue'),
        meta: { title: '首页' },
      },
      {
        path: 'chat',
        component: () => import('@/views/user/Chat.vue'),
        meta: { title: 'AI 问答' },
      },
      {
        path: 'diary',
        component: () => import('@/views/user/Diary.vue'),
        meta: { title: '情绪日记' },
      },
      {
        path: 'articles',
        component: () => import('@/views/user/Articles.vue'),
        meta: { title: '知识文章' },
      },
      {
        path: 'articles/:id',
        component: () => import('@/views/user/ArticleDetail.vue'),
        meta: { title: '文章详情' },
      },
      {
        path: 'recognition',
        component: () => import('@/views/user/Recognition.vue'),
        meta: { title: '情绪识别' },
      },
      {
        path: 'profile',
        component: () => import('@/views/user/Profile.vue'),
        meta: { title: '我的' },
      },
    ],
  },
  {
    path: '/auth',
    component: AuthLayout,
    meta: { public: true },
    children: [
      {
        path: 'login',
        component: () => import('@/views/login.vue'),
        meta: {
          title: '登录',
        },
      },
      {
        path: 'register',
        component: () => import('@/views/register.vue'),
        meta: {
          title: '注册',
        },
      }
    ]
  },
  // 访问不存在的地址统一回首页，避免出现空白页
  {
    path: '/:pathMatch(.*)*',
    redirect: '/',
  },
]

const router = createRouter({
  history: createWebHistory(),
  routes: baseRouters,
})

// 路由守卫只做前端兜底：真正的登录态和管理员权限由后端 token 校验。
router.beforeEach((to) => {
  const token = localStorage.getItem('token')
  const userinfo = readUser()
  const loggedIn = Boolean(token && userinfo)
  const isAuthPage = to.path.startsWith('/auth')

  if (to.meta?.title) {
    document.title = `${to.meta.title} · 奶龙心理健康`
  }

  // 首页对所有人开放：没登录看到的是介绍页，登录了也不会被强行弹走
  if (to.path === '/') {
    return true
  }

  // 登录/注册页：已登录就直接回到各自的工作区
  if (isAuthPage) {
    return loggedIn ? (userinfo.userType === 2 ? '/back/dashboard' : '/user/home') : true
  }

  // 后台只允许管理员；未登录时带上 type=admin，直接停在管理员登录 tab
  if (to.path.startsWith('/back') && (!loggedIn || userinfo.userType !== 2)) {
    return `/auth/login?type=admin&redirect=${encodeURIComponent(to.fullPath)}`
  }

  // 用户端只需登录；管理员回后台，避免两边导航混用
  if (to.path.startsWith('/user')) {
    if (!loggedIn) {
      return `/auth/login?type=user&redirect=${encodeURIComponent(to.fullPath)}`
    }
    if (userinfo.userType === 2) {
      return '/back/dashboard'
    }
  }

  return true
})

export default router
