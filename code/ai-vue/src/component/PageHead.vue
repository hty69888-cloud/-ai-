<template>
  <div class="page-head">
    <p class="page-title">{{ props.title }}</p>
    <div class="action-btn">
      <!-- 插槽 -->
      <slot name="buttons"></slot>
    </div>
  </div>
</template>

<script setup>
const props = defineProps({
  title: {
    type: String,
    default: '页面标题',
  },
})
</script>

<style lang="scss" scoped>
.page-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 18px;
  padding-bottom: 14px;
  border-bottom: 1px dashed #ece5d2;

  .page-title {
    display: flex;
    align-items: center;
    gap: 10px;
    margin: 0;
    font-size: 19px;
    font-weight: 800;
    color: #2b2a26;
    letter-spacing: 0.3px;

    /* 与用户端一致的奶龙黄小竖条 */
    &::before {
      content: '';
      width: 6px;
      height: 19px;
      border-radius: 999px;
      background: linear-gradient(180deg, #ffe066, #ffd93b);
      box-shadow: 2px 2px 0 rgba(43, 42, 38, 0.8);
    }
  }

  .action-btn {
    display: flex;
    align-items: center;
    gap: 8px;
  }
}
</style>
