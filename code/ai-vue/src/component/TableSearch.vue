<template>
  <el-form ref="formEl" :model="formData">
    <el-row :gutter="24">
      <template
        v-for="item in formItemAttrs"
        :key="item.prop"
      >
      <!-- 列 -->
      <el-col v-bind="item.cpl">
        <el-form-item :label="item.label" :prop="item.prop">
          <component
            :is="isComp(item.comp)"
            v-model="formData[item.prop]"
            :placeholder="item.placeholder"
            :type="item.comp === 'date' ? 'daterange' : undefined"
            :start-placeholder="item.comp === 'date' ? '开始日期' : undefined"
            :end-placeholder="item.comp === 'date' ? '结束日期' : undefined"
            :value-format="item.comp === 'date' ? 'YYYY-MM-DD' : undefined"
            clearable
            style="width: 100%"
          >
            <template v-if="item.comp === 'select'">
              <el-option label="全部" value="" />
              <el-option
                v-for="opt in item.options"
                :key="opt.value"
                :label="opt.label"
                :value="opt.value"
              />
            </template>
          </component>
        </el-form-item>
        </el-col>
      </template>
      <el-col v-bind="defaultCpl">
        <el-form-item>
          <el-button type="primary" round @click="handleSearch">搜索</el-button>
          <el-button round @click="handleReset">重置</el-button>
        </el-form-item>
      </el-col>
    </el-row>
  </el-form>
</template>

<script setup>
import { reactive, computed, ref, watch } from 'vue'
// 表单配置项
const props = defineProps({
  formItem: {
    type: Array,
    default: () => [],
  },
})

// 默认列配置
const defaultCpl = {
  xs: 24,
  sm: 12,
  md: 8,
  lg: 6,
  xl: 6,
}

// 根据配置初始化表单字段，保证 v-model 绑定的 key 存在且可直接编辑。
// 用 watch 而不是只跑一次 forEach：父组件异步补 options / 新增字段时也能补上 key。
const formData = reactive({})
const initFormData = (items) => {
  items.forEach((item) => {
    if (!(item.prop in formData)) {
      formData[item.prop] = item.defaultValue ?? (item.comp === 'date' ? [] : '')
    }
  })
}
initFormData(props.formItem)
watch(() => props.formItem, initFormData, { deep: true })

const isComp = (comp) => {
  return {
    input: 'el-input',
    select: 'el-select',
    date: 'el-date-picker',
  }[comp]
}

// 查询事件
const emit = defineEmits(['search'])
// 表单实例
const formEl = ref(null)
// 查询
const handleSearch = () => {
  emit('search', { ...formData })
}
// 重置
const handleReset = () => {
  // 先重置表单字段，在触发查询事件
  if (!formEl.value) return
  formEl.value.resetFields()
  handleSearch()
}
// 计算表单配置项，添加列属性cpl
const formItemAttrs= computed(()=>{
  const {formItem} = props
  return formItem.map((item) => ({
    ...item,
    cpl: item.cpl || defaultCpl,
  }))
})

</script>

<style lang="scss" scoped>
/* 搜索区做成淡黄小卡，和白底表格拉开层次（与用户端 u-card 同族） */
.el-form {
  padding: 16px 18px 2px;
  background: linear-gradient(120deg, #fff8e0 0%, #fffdf4 72%);
  border: 1px solid #f0e4bd;
  border-radius: 16px;

  :deep(.el-form-item) {
    margin-bottom: 14px;
  }

  :deep(.el-form-item__content) {
    gap: 8px;
  }
}
</style>
