<template>
  <div class="u-page recognition-page">
    <RecognitionView />
  </div>
</template>

<script setup>
// 复用后台已实现的实时识别页，只在外层套上用户端的间距与最大宽度
import RecognitionView from '@/views/recognition.vue'
</script>

<style lang="scss" scoped>
@use '@/styles/user.scss';

.recognition-page {
  max-width: 1240px;
}
</style>
