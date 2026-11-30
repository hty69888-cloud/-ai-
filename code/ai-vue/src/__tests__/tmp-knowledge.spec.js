import { describe, it, expect, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import ElementPlus from 'element-plus'
import TableSearch from '../component/TableSearch.vue'
import KnowledgePage from '../views/knowledge.vue'

const categoryTree = vi.fn(() =>
  Promise.resolve([
    { id: 2, parentId: 0, categoryName: '情绪管理', sortOrder: 40, status: 1, children: [] },
    { id: 1, parentId: 0, categoryName: '心理健康基础', sortOrder: 30, status: 1, children: [] },
  ]),
)
const articlePage = vi.fn(() =>
  Promise.resolve({
    records: [{ id: 'a1', title: '如何识别和管理焦虑情绪' }],
    total: 7,
    currentPage: 1,
    size: 10,
  }),
)

vi.mock('@/api/admin', () => ({
  categoryTree: (...a) => categoryTree(...a),
  articlePage: (...a) => articlePage(...a),
}))

const mountPage = async () => {
  const wrapper = mount(KnowledgePage, { global: { plugins: [ElementPlus] } })
  await flushPromises()
  await flushPromises()
  return wrapper
}

describe('knowledge.vue 修复验证', () => {
  it('onMounted 真的会调分类接口（原来箭头函数套箭头函数，根本没执行）', async () => {
    await mountPage()
    expect(categoryTree).toHaveBeenCalled()
  })

  it('分类下拉拿到了 options', async () => {
    const wrapper = await mountPage()
    // 注意 findComponent 要能定位到 TableSearch
    const search = wrapper.findComponent(TableSearch)
    const categoryItem = search.props('formItem')[1]
    expect(categoryItem.prop).toBe('categoryId')
    expect(categoryItem.options).toEqual([
      { label: '情绪管理', value: 2 },
      { label: '心理健康基础', value: 1 },
    ])
  })

  it('表格绑定的 data 有值，渲染出文章行', async () => {
    const wrapper = await mountPage()
    expect(articlePage).toHaveBeenCalled()
    expect(wrapper.findAll('.el-table__row').length).toBe(1)
    expect(wrapper.text()).toContain('如何识别和管理焦虑情绪')
  })

  it('标题前的图标渲染成 svg（原来 <time /> 是原生标签，是空元素）', async () => {
    const wrapper = await mountPage()
    expect(wrapper.find('.el-icon').exists()).toBe(true)
    expect(wrapper.find('.el-icon svg').exists()).toBe(true)
  })

  it('搜索参数带上了分页字段', async () => {
    await mountPage()
    const passed = articlePage.mock.calls.at(-1)[0]
    expect(passed).toMatchObject({ currentPage: 1, size: 10 })
  })
})
