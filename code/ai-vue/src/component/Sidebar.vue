<template>
  <el-aside :width="isCollapse ? '76px' : '248px'" class="side-aside">
    <el-menu
      :collapse="isCollapse"
      :collapse-transition="false"
      router
      :default-active="$route.path"
      class="menu-style"
    >
      <div class="brand">
        <img :src="logoImg" alt="奶龙心理健康" class="brand-logo" />
        <div v-show="!isCollapse" class="info-card">
          <h1 class="brand-title">奶龙心理健康</h1>
          <div class="brand-subtitle">管理后台 · 陪你看见每一种情绪</div>
        </div>
      </div>

      <div v-if="!isCollapse" class="menu-caption">功能导航</div>

      <!-- 子路由的 path 是相对值（如 dashboard），而 $route.path 是 /back/dashboard，
           index 必须用完整路径，否则 el-menu 永远匹配不上、选中态不显示。 -->
      <el-menu-item
        v-for="item in menuRoutes"
        :key="item.path"
        :index="`/back/${item.path}`"
      >
        <el-icon><component :is="iconMap[item.meta.icon]" /></el-icon>
        <span>{{ item.meta.title }}</span>
      </el-menu-item>

      <div v-if="!isCollapse" class="side-foot">
        <span>🐲</span>
        <p>每一份情绪<br />都值得被认真对待</p>
      </div>
    </el-menu>
  </el-aside>
</template>

<script setup>
// 图片必须 import 进来再用 :src 绑定；直接写 src="@/img/xx.png"
// 编译器不会解析 @ 别名，浏览器会去请求一个真实不存在的目录。
// 温馨版矢量 logo（原来那张吐舌头的大眼黄色形象太诡异，已替换）
import logoImg from '@/img/image.png'
import { useRouter } from 'vue-router'
import {
  Odometer,
  ChatLineSquare,
  Message,
  TrendCharts,
  Camera,
  UserFilled,
} from '@element-plus/icons-vue'
import { computed } from 'vue'
import { useAdminStore } from '@/stores/admin'

const iconMap = { Odometer, ChatLineSquare, Message, TrendCharts, Camera, UserFilled }

const adminStore = useAdminStore()
const isCollapse = computed(() => adminStore.isCollapse)

const router = useRouter()
const menuRoutes = router.options.routes.find((r) => r.path === '/back').children

defineOptions({
  name: 'SideBar',
})
</script>

<style lang="scss" scoped>
$ink: #2b2a26;
$yellow: #ffd93b;
$line: #ece5d2;
$muted: #8a8577;

.side-aside {
  flex-shrink: 0;
  overflow: hidden;
  background: linear-gradient(165deg, #fff9e0 0%, #fffdf4 46%, #fff4cd 100%);
  border-right: 1px solid $line;
  transition: width 0.2s ease;
}

.menu-style {
  height: 100%;
  padding: 0 10px 12px;
  border-right: 0;
  background: transparent;

  --el-menu-bg-color: transparent;
  --el-menu-text-color: #5c5749;
  --el-menu-active-color: #{$ink};
  --el-menu-hover-bg-color: rgba(255, 217, 59, 0.28);
  --el-menu-item-height: 44px;

  /* 品牌区：与用户端 header 的 logo 完全同款 */
  .brand {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 16px 6px 18px;
    margin-bottom: 4px;
    border-bottom: 1px dashed rgba(43, 42, 38, 0.15);

    .brand-logo {
      flex-shrink: 0;
      width: 40px;
      height: 40px;
      border-radius: 12px;
      border: 2px solid $ink;
      background: $yellow;
      object-fit: cover;
    }

    .info-card {
      min-width: 0;

      .brand-title {
        margin: 0;
        font-size: 15px;
        font-weight: 800;
        color: $ink;
        line-height: 1.35;
        white-space: nowrap;
      }

      .brand-subtitle {
        margin-top: 3px;
        font-size: 10px;
        color: $muted;
        white-space: nowrap;
      }
    }
  }

  .menu-caption {
    padding: 16px 12px 8px;
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 1px;
    color: #b09a5a;
  }

  /* 菜单项做成胶囊，选中态与用户端导航一致：黄底深字 + 硬阴影 */
  :deep(.el-menu-item) {
    margin: 3px 0;
    padding: 0 14px !important;
    border-radius: 999px;
    font-size: 14px;
    color: #5c5749;
    transition: background 0.15s ease, color 0.15s ease;

    .el-icon {
      color: #a08b4a;
    }

    &:hover {
      background: rgba(255, 217, 59, 0.28);
      color: $ink;
    }

    &.is-active {
      background: $yellow;
      color: $ink;
      font-weight: 700;
      box-shadow: 0 2px 0 rgba(43, 42, 38, 0.9);

      .el-icon {
        color: $ink;
      }
    }
  }

  .side-foot {
    margin: 26px 8px 0;
    padding: 14px 12px;
    border: 1px dashed #e6cf6d;
    border-radius: 14px;
    background: rgba(255, 255, 255, 0.68);
    text-align: center;

    span {
      font-size: 24px;
    }

    p {
      margin: 6px 0 0;
      font-size: 11px;
      line-height: 1.7;
      color: #a0946b;
    }
  }
}

/* 折叠态：品牌只留 logo，胶囊收成圆形 */
:deep(.el-menu--collapse) {
  padding: 0 8px 12px;

  .brand {
    justify-content: center;
    padding: 16px 0 18px;
  }

  .el-menu-item {
    padding: 0 !important;
    justify-content: center;
    border-radius: 14px;

    &.is-active {
      box-shadow: 0 2px 0 rgba(43, 42, 38, 0.9);
    }

    .el-icon {
      margin: 0;
    }
  }
}
</style>
