<template>
  <div class="backend-layout">
    <el-container class="main-container">
      <Sidebar />
      <el-container direction="vertical" class="right-container">
        <el-header class="top-header">
          <Navbar />
        </el-header>
        <el-main class="main-content">
          <router-view class="content-container" />
        </el-main>
      </el-container>
    </el-container>
  </div>
</template>

<script setup>
import Sidebar from './Sidebar.vue'
import Navbar from './Navbar.vue'
</script>

<style lang="scss" scoped>
$cream: #fffdf4;
$line: #ece5d2;

.backend-layout {
  height: 100vh;
  /* 与用户端 .user-shell 完全相同的奶油黄底 + 左上黄色光晕 */
  background:
    radial-gradient(circle at 12% 0%, rgba(255, 217, 59, 0.18), transparent 34%),
    $cream;
}

.main-container {
  height: 100%;

  .top-header {
    height: 68px !important;
    padding: 0;
    background: rgba(255, 253, 244, 0.92);
    backdrop-filter: blur(10px);
    border-bottom: 1px solid $line;
  }

  .right-container {
    min-width: 0;
  }

  .main-content {
    padding: 22px 24px 34px;
    overflow-y: auto;
  }
}

/* router-view 的 class 会落到每个页面组件的根元素上，
   所以在这里统一成用户端 .u-card 的白卡外观。 */
.content-container {
  padding: 24px 26px 30px;
  background: #fff;
  border: 1px solid $line;
  border-radius: 20px;
  box-shadow: 0 6px 18px rgba(74, 60, 20, 0.05);
  min-height: calc(100vh - 160px);
}

/* 数据看板 / 情绪识别内部已有自己的 hero + panel 卡片体系，
   外层再套一张白卡会「白卡套白卡」，这里改成淡黄画布。 */
.content-container:where(.dashboard, .recognition) {
  padding: 4px 4px 20px;
  background: transparent;
  border: 0;
  box-shadow: none;
}

@media (max-width: 900px) {
  .main-content {
    padding: 14px;
  }

  .content-container {
    padding: 16px;
    border-radius: 16px;
  }
}
</style>
