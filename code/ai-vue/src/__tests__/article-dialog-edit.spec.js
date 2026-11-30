import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import ElementPlus from 'element-plus'
import ArticleDialog from '../component/ArticleDialog.vue'

const articleSave = vi.fn(() => Promise.resolve({ id: 'new-1' }))
const articleUpdate = vi.fn(() => Promise.resolve({ id: 'a-1' }))
const articleDetail = vi.fn(() =>
  Promise.resolve({
    id: 'a-1',
    title: '原标题',
    categoryId: 2,
    summary: '原摘要',
    content: '<p>原正文</p>',
    coverImage: '/files/old.png',
    tags: '焦虑,情绪管理',
  }),
)
import { changeArticleStatus } from '@/api/admin'

vi.mock('@/api/admin', () => ({
  articleSave: (...a) => articleSave(...a),
  articleUpdate: (...a) => articleUpdate(...a),
  articleDetail: (...a) => articleDetail(...a),
  uploadFile: vi.fn(),
  changeArticleStatus: (...a) => changeArticleStatus(...a),
}))
vi.mock('@wangeditor/editor-for-vue', () => ({
  Editor: { name: 'Editor', props: ['modelValue'], template: '<div class="editor-stub" />' },
  Toolbar: { name: 'Toolbar', template: '<div class="toolbar-stub" />' },
}))
vi.mock('@wangeditor/editor/dist/css/style.css', () => ({}))

const setupState = (w) => w.vm.$.setupState

// 复现真实流程：弹窗先关着，父组件设好 currentArticle 后再把 modelValue 置为 true
const mountDialog = async (props) => {
  const wrapper = mount(ArticleDialog, {
    props: { modelValue: false, categories: [{ label: '情绪管理', value: 2 }], ...props },
    global: { plugins: [ElementPlus] },
    attachTo: document.body,
  })
  await flushPromises()
  await wrapper.setProps({ modelValue: true })
  await flushPromises()
  return wrapper
}

const submitButton = (w) => w.findAll('button').find((b) => /更新|新增/.test(b.text()))

describe('编辑文章', () => {
  beforeEach(() => {
    articleSave.mockClear()
    articleUpdate.mockClear()
  })

  it('点编辑能打开弹窗并回填数据', async () => {
    const wrapper = await mountDialog({ currentArticle: { id: 'a-1' } })
    const s = setupState(wrapper)

    expect(wrapper.text()).toContain('编辑文章')
    expect(s.formData.title).toBe('原标题')
    expect(s.formData.categoryId).toBe(2)
    expect(s.formData.content).toBe('<p>原正文</p>')
    // 逗号分隔字符串要还原成数组，否则标签框是空的
    expect(s.formData.tagArray).toEqual(['焦虑', '情绪管理'])
    // 封面也要回填，否则预览区是空白
    expect(s.imageUrl).toBe('/files/old.png')
  })

  it('点更新走 update 接口并带上 id，不会又新增一篇', async () => {
    const wrapper = await mountDialog({ currentArticle: { id: 'a-1' } })
    await submitButton(wrapper).trigger('click')
    await flushPromises()

    expect(articleUpdate).toHaveBeenCalledTimes(1)
    expect(articleSave).not.toHaveBeenCalled()
    expect(articleUpdate.mock.calls[0][0]).toMatchObject({
      id: 'a-1',
      title: '原标题',
      categoryId: 2,
      content: '<p>原正文</p>',
      tags: '焦虑,情绪管理',
    })
    expect(wrapper.emitted('update:modelValue')?.at(-1)).toEqual([false])
  })

  it('新增仍然走 save 接口，且不带 id', async () => {
    const wrapper = await mountDialog({ currentArticle: {} })
    const s = setupState(wrapper)
    Object.assign(s.formData, { title: '新标题', categoryId: 2 })
    await flushPromises()

    await submitButton(wrapper).trigger('click')
    await flushPromises()

    expect(articleSave).toHaveBeenCalledTimes(1)
    expect(articleUpdate).not.toHaveBeenCalled()
    expect(articleSave.mock.calls[0][0]).not.toHaveProperty('id')
  })

  it('编辑详情拉取失败时关掉弹窗并提示', async () => {
    articleDetail.mockRejectedValueOnce(new Error('boom'))
    const wrapper = await mountDialog({ currentArticle: { id: 'a-1' } })
    await flushPromises()

    expect(wrapper.emitted('update:modelValue')?.at(-1)).toEqual([false])
  })
})
