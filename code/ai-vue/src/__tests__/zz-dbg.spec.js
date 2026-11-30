import { describe, it, expect, vi } from 'vitest'
import fs from 'node:fs'
import { mount, flushPromises } from '@vue/test-utils'
import ElementPlus from 'element-plus'
import ArticleDialog from '../component/ArticleDialog.vue'

vi.mock('@/api/admin', () => ({ articleSave: vi.fn().mockResolvedValue({ id: 'x' }), uploadFile: vi.fn() }))
vi.mock('@wangeditor/editor-for-vue', () => ({
  Editor: { name: 'Editor', props: ['modelValue'], template: '<div class="editor-stub" />' },
  Toolbar: { name: 'Toolbar', template: '<div />' },
}))
vi.mock('@wangeditor/editor/dist/css/style.css', () => ({}))

const log = []

describe('dbg', () => {
  it('inspect form', async () => {
    const wrapper = mount(ArticleDialog, {
      props: { modelValue: true, categories: [{ label: 'a', value: 1 }] },
      global: { plugins: [ElementPlus] },
      attachTo: document.body,
    })
    await flushPromises()
    const s = wrapper.vm.$.setupState
    const form = s.formRef
    log.push('formRef type = ' + (form && form.$options?.name) + ' isVue=' + !!form?.$)
    log.push('fields = ' + JSON.stringify(form?.fields?.length))
    log.push('form items in dom = ' + document.querySelectorAll('.el-form-item').length)
    log.push('rules keys = ' + JSON.stringify(Object.keys(s.rules || {})))
    for (const f of form.fields) {
      let rules
      try { rules = JSON.stringify(f._rules ?? f.rules) } catch (e) { rules = 'err ' + e.message }
      log.push('field prop=' + JSON.stringify(f.prop) + ' rules=' + rules)
    }
    log.push('formItem value title = ' + JSON.stringify(form.fields.find(f => f.prop === 'title')?.fieldValue))
    log.push('form.$props.rules = ' + JSON.stringify(form.$props.rules))
    log.push('setupState.rules.title = ' + JSON.stringify(s.rules?.title))
    const titleField = form.fields.find((f) => f.prop === 'title')
    log.push('titleField key names = ' + JSON.stringify(Object.keys(titleField || {}).slice(0, 40)))
    try {
      const r = await titleField.validate('')
      log.push('FIELD validate RESOLVED ' + JSON.stringify(r))
    } catch (e) {
      log.push('FIELD validate REJECTED ' + JSON.stringify(e))
    }
    try {
      await titleField.resetField()
    } catch (e) {
      log.push('resetField err ' + e)
    }
    try {
      await titleField.validate('')
      log.push('FIELD2 validate RESOLVED')
    } catch (e) {
      log.push('FIELD2 rejected typeof=' + typeof e + ' keys=' + JSON.stringify(Object.keys(e || {})) + ' stringify=' + String(JSON.stringify(e)))
    }
    try {
      const r = await form.validate()
      log.push('VALIDATE RESOLVED ' + JSON.stringify(r))
    } catch (e) {
      log.push('VALIDATE REJECTED ' + JSON.stringify(e))
    }
    fs.writeFileSync('dbg-out.txt', log.join('\n'))
    expect(true).toBe(true)
  })
})

describe('trace', () => {
  it('dump trace', () => {
    fs.writeFileSync('trace-out.txt', (globalThis.__trace || []).join('\n'))
    expect(true).toBe(true)
  })
})
