<template>
  <!-- 奶龙头像：纯 CSS 手绘，不依赖图片资源，图标含义交给父级的 aria-hidden 处理 -->
  <div class="nailong-avatar" aria-hidden="true">
    <span class="horn horn-left"></span>
    <span class="horn horn-right"></span>
    <span class="eye eye-left"></span>
    <span class="eye eye-right"></span>
    <span class="blush blush-left"></span>
    <span class="blush blush-right"></span>
    <span class="mouth"></span>
  </div>
</template>

<script setup>
// 纯展示组件，没有逻辑
</script>

<style lang="scss" scoped>
/* 奶龙配色 */
$nl-yellow: #ffd93b;
$nl-ink: #2b2a26;
$nl-green: #9bc98a;

.nailong-avatar {
  position: relative;
  width: 78px;
  height: 78px;
  margin: 16px 0;
  border: 3px solid $nl-ink;
  border-radius: 50%;
  background: radial-gradient(circle at 34% 26%, #ffe98a 0%, $nl-yellow 58%, #f2be24 100%);
  box-shadow: 4px 4px 0 rgba(43, 42, 38, 0.85);
  animation: nailong-bob 3s ease-in-out infinite;

  /* 龙角：只露出头顶一小截，底部不留描边免得和头部接缝处多一条线 */
  .horn {
    position: absolute;
    top: -9px;
    width: 15px;
    height: 11px;
    background-color: $nl-yellow;
    border: 2.5px solid $nl-ink;
    border-bottom: none;
    border-radius: 50% 50% 0 0;
  }

  .horn-left {
    left: 11px;
  }

  .horn-right {
    right: 11px;
  }

  .eye {
    position: absolute;
    top: 25px;
    width: 16px;
    height: 18px;
    background-color: $nl-green;
    border: 2.5px solid $nl-ink;
    border-radius: 50%;

    /* 瞳孔 */
    &::after {
      content: '';
      position: absolute;
      bottom: 1px;
      left: 50%;
      width: 7px;
      height: 8px;
      background-color: $nl-ink;
      border-radius: 50%;
      transform: translateX(-50%);
    }
  }

  .eye-left {
    left: 12px;
  }

  .eye-right {
    right: 12px;
  }

  .blush {
    position: absolute;
    top: 44px;
    width: 13px;
    height: 7px;
    background-color: rgba(255, 159, 69, 0.7);
    border-radius: 50%;
  }

  .blush-left {
    left: 7px;
  }

  .blush-right {
    right: 7px;
  }

  .mouth {
    position: absolute;
    bottom: 14px;
    left: 50%;
    width: 20px;
    height: 10px;
    border: 2.5px solid $nl-ink;
    border-top: none;
    border-radius: 0 0 20px 20px;
    transform: translateX(-50%);
  }
}

@keyframes nailong-bob {
  0%,
  100% {
    transform: translateY(0);
  }

  50% {
    transform: translateY(-4px);
  }
}
</style>
