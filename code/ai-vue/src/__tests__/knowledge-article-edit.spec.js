import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import ElementPlus from 'element-plus'
import Knowledge from '../views/knowledge.vue'
import ArticleDialog from '../component/ArticleDialog.vue'

const articlePage = vi.fn(() =>
  Promise.resolve({
    records: [
      {
        id: 'a-1',
        title: '如何识别和管理焦虑情绪',
        categoryId: 1,
        authorName: '管理员',
        readCount: 15,
        status: 1,
        publishedAt: '2025-09-01 10:00:00',
      },
    ],
    total: 1,
  }),
)
const articleUpdate = vi.fn(() => Promise.resolve({ id: 'a-1' }))

vi.mock('@/api/admin', () => ({
  categoryTree: vi.fn(() => Promise.resolve([{ id: 1, categoryName: '心理健康基础' }])),
  articlePage: (...a) => articlePage(...a),
  articleUpdate: (...a) => articleUpdate(...a),
  articleDetail: vi.fn(() => Promise.resolve({ id: 'a-1', title: '原标题', tags: '' })),
  articleSave: vi.fn(() => Promise.resolve({ id: 'new-1' })),
  uploadFile: vi.fn(),
}))
vi.mock('@wangeditor/editor-for-vue', () => ({
  Editor: { name: 'Editor', props: ['modelValue'], template: '<div class="editor-stub" />' },
  Toolbar: { name: 'Toolbar', template: '<div class="toolbar-stub" />' },
}))
vi.mock('@wangeditor/editor/dist/css/style.css', () => ({}))

const setupState = (w) => w.vm.$.setupState

const mountPage = async () => {
  const wrapper = mount(Knowledge, {
    global: { plugins: [ElementPlus] },
    attachTo: document.body,
  })
  await flushPromises()
  return wrapper
}

const buttonByText = (w, text) => w.findAll('button').find((b) => b.text().trim() === text)

describe('knowledge.vue 操作列', () => {
  beforeEach(() => {
    articleUpdate.mockClear()
  })

  it('点「编辑」打开弹窗，而不是去调更新接口', async () => {
    const wrapper = await mountPage()
    const s = setupState(wrapper)

    expect(buttonByText(wrapper, '编辑')).toBeTruthy()
    await buttonByText(wrapper, '编辑').trigger('click')
    await flushPromises()

    // 弹窗必须真的打开
    expect(s.dialogVisible).toBe(true)
    // 打开弹窗不该产生任何写请求（以前这里会误调 updateArticle）
    expect(articleUpdate).not.toHaveBeenCalled()
    // 当前文章要传下去，子组件才能判断是编辑模式并回填
    // setupState 是 proxyRefs 包过的，ref 已经解包，直接读值
    expect(s.currentArticle).toMatchObject({ id: 'a-1' })

    // 子组件收到的 prop 确实是编辑模式
    const dialog = wrapper.findComponent(ArticleDialog)
    expect(dialog.props('currentArticle')).toMatchObject({ id: 'a-1' })
    expect(dialog.props('modelValue')).toBe(true)
  })

  it('点「新增」也是打开弹窗，currentArticle 为空对象', async () => {
    const wrapper = await mountPage()
    const s = setupState(wrapper)

    await buttonByText(wrapper, '新增').trigger('click')
    await flushPromises()

    expect(s.dialogVisible).toBe(true)
    expect(s.currentArticle).toEqual({})
  })
})
