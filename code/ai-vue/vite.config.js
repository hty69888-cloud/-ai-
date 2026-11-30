import { fileURLToPath, URL } from 'node:url'

import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import vueJsx from '@vitejs/plugin-vue-jsx'
import vueDevTools from 'vite-plugin-vue-devtools'

// 内网穿透（X Tunnel / 火星隧道）分配的域名。
// Vite 默认只接受 localhost 的 Host 头，其它域名会直接返回 403「Blocked request」，
// 这里放开该域名后缀（前面的点表示允许其所有子域名）。
const TUNNEL_HOSTS = ['.mars-tunnel.ccwu.cc']

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    vue(),
    vueJsx(),
    vueDevTools(),
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    // 开发服务器（npm run dev，默认 5173）
    allowedHosts: TUNNEL_HOSTS,
    proxy: {
      '/api': {
        target: 'http://localhost:3000',
        changeOrigin: true,
      },
      // 上传后的图片（/files/...）也由 Mock 后端提供静态访问
      '/files': {
        target: 'http://localhost:3000',
        changeOrigin: true,
      },
    },
  },
  // 预览服务器（npm run build 后 npm run preview，默认 4173）也要放开
  preview: {
    allowedHosts: TUNNEL_HOSTS,
  },
})
