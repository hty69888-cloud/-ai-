import { ref, } from 'vue'
import { defineStore } from 'pinia'

export const useAdminStore = defineStore('admin', () => {
  const isCollapse = ref(false)

  // 切换侧边栏折叠状态
  const toggleCollapse = () => {
    isCollapse.value = !isCollapse.value
  }

  return { isCollapse, toggleCollapse }
})
