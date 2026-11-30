import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import ElementPlus from 'element-plus'
import App from '../App.vue'
import router from '../router'

async function render(path) {
  await router.push(path)
  await router.isReady()
  const wrapper = mount(App, { global: { plugins: [createPinia(), router, ElementPlus] } })
  await new Promise((r) => setTimeout(r, 80))
  const html = wrapper.html().replace(/\s+/g, ' ').trim()
  wrapper.unmount()
  return html
}

describe('routes', () => {
  it('/auth/login 渲染登录内容', async () => {
    const html = await render('/auth/login')
    expect(html).toContain('login')
    expect(html).toContain('登录')
  })
  it('/auth/register 渲染注册页容器', async () => {
    const html = await render('/auth/register')
    expect(html).toContain('auth-layout')
  })
  it('/back/dashboard 渲染后台布局', async () => {
    const html = await render('/back/dashboard')
    expect(html).toContain('backend-layout')
  })
})
