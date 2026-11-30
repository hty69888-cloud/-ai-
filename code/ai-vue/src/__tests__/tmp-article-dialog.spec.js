import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import ElementPlus from 'element-plus'
import ArticleDialog from '../component/ArticleDialog.vue'

const articleSave = vi.fn(() => Promise.resolve({ id: 'new-1', title: '标题' }))

vi.mock('@/api/admin', () => ({
  articleSave: (...a) => articleSave(...a),
  uploadFile: vi.fn(),
}))

// 富文本编辑器依赖真实 DOM 的选区 API，jsdom 下跑不动，这里替换成占位组件
vi.mock('@wangeditor/editor-for-vue', () => ({
  Editor: { name: 'Editor', props: ['modelValue'], template: '<div class="editor-stub" />' },
  Toolbar: { name: 'Toolbar', template: '<div class="toolbar-stub" />' },
}))
vi.mock('@wangeditor/editor/dist/css/style.css', () => ({}))

const categories = [
  { label: '情绪管理', value: 2 },
  { label: '心理健康基础', value: 1 },
]

// <script setup> 的绑定通过 setupState 暴露，用来直接摆布表单数据
const setupState = (wrapper) => wrapper.vm.$.setupState

const mountDialog = async () => {
  const wrapper = mount(ArticleDialog, {
    props: { modelValue: true, categories },
    global: { plugins: [ElementPlus] },
    attachTo: document.body,
  })
  await flushPromises()
  return wrapper
}

const saveButton = (wrapper) =>
  wrapper.findAll('button').find((b) => b.text().includes('保存'))

describe('ArticleDialog 新增文章', () => {
  beforeEach(() => {
    articleSave.mockClear()
  })

  it('弹窗底部有保存按钮（原来整个表单没有提交入口）', async () => {
    const wrapper = await mountDialog()
    expect(saveButton(wrapper)).toBeTruthy()
  })

  it('必填项为空时不发请求', async () => {
    const wrapper = await mountDialog()
    await saveButton(wrapper).trigger('click')
    await flushPromises()
    expect(articleSave).not.toHaveBeenCalled()
  })

  it('填完后提交，标签数组转成逗号分隔的字符串', async () => {
    const wrapper = await mountDialog()
    const state = setupState(wrapper)
    Object.assign(state.formData, {
      title: '如何识别焦虑',
      categoryId: 2,
      summary: '摘要',
      content: '<p>正文</p>',
      coverImage: '/files/cover.png',
      tagArray: ['焦虑', '情绪管理'],
    })
    await flushPromises()

    await saveButton(wrapper).trigger('click')
    await flushPromises()

    expect(articleSave).toHaveBeenCalledTimes(1)
    expect(articleSave.mock.calls[0][0]).toEqual({
      title: '如何识别焦虑',
      categoryId: 2,
      summary: '摘要',
      content: '<p>正文</p>',
      coverImage: '/files/cover.png',
      tags: '焦虑,情绪管理',
    })
  })

  it('保存成功后关闭弹窗并通知父组件刷新', async () => {
    const wrapper = await mountDialog()
    Object.assign(setupState(wrapper).formData, { title: '标题', categoryId: 2 })
    await flushPromises()

    await saveButton(wrapper).trigger('click')
    await flushPromises()

    expect(wrapper.emitted('update:modelValue')?.at(-1)).toEqual([false])
    expect(wrapper.emitted('success')).toHaveLength(1)
  })

  it('保存失败时不关弹窗、不报成功', async () => {
    articleSave.mockResolvedValueOnce({ code: '-1', msg: '分类不存在' })
    const wrapper = await mountDialog()
    Object.assign(setupState(wrapper).formData, { title: '标题', categoryId: 2 })
    await flushPromises()

    await saveButton(wrapper).trigger('click')
    await flushPromises()

    expect(wrapper.emitted('success')).toBeUndefined()
    expect(wrapper.emitted('update:modelValue')).toBeUndefined()
  })

  it('重新打开会清空上一次的输入', async () => {
    const wrapper = await mountDialog()
    Object.assign(setupState(wrapper).formData, { title: '上一次的标题', tagArray: ['焦虑'] })
    await flushPromises()

    await wrapper.setProps({ modelValue: false })
    await wrapper.setProps({ modelValue: true })
    await flushPromises()

    expect(setupState(wrapper).formData.title).toBe('')
    expect(setupState(wrapper).formData.tagArray).toEqual([])
  })

  it('新增时标题是"新增文章"', async () => {
    const wrapper = await mountDialog()
    expect(wrapper.text()).toContain('新增文章')
  })
})
