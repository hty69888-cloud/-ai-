
<template>

  <router-view />
</template>

<style>
/* 撑满视口并去掉浏览器默认外边距，登录页才能铺满整屏 */
html,
body,
#app {
  height: 100%;
  margin: 0;
}

/* 全局基础字体：正常黑色文字 + 常用中文字体栈 */
body {
  font-family:
    'Helvetica Neue',
    Helvetica,
    'PingFang SC',
    'Hiragino Sans GB',
    'Microsoft YaHei',
    Arial,
    sans-serif;
  color: #303133;
  -webkit-font-smoothing: antialiased;
}
</style>
