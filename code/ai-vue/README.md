# 奶龙心理健康 · 前端

Vue 3 + Vite + Element Plus 实现的用户端与后台管理端。

## 页面与路由

| 路由 | 说明 | 权限 |
| --- | --- | --- |
| `/` | 公开首页（Landing），未登录可见 | 公开 |
| `/auth/login` | 登录，`?type=user` / `?type=admin` 切换身份 | 公开 |
| `/auth/register` | 注册，可勾选「申请管理员」 | 公开 |
| `/user/home` | 用户首页 | 登录 |
| `/user/chat` | AI 情绪疏导对话 | 登录 |
| `/user/diary` | 情绪日记 | 登录 |
| `/user/articles` | 心理知识文章 | 登录 |
| `/user/recognition` | 情绪识别（摄像头） | 登录 |
| `/user/profile` | 个人中心 | 登录 |
| `/back/**` | 管理后台（看板 / 问答记录 / 内容 / 用户） | 管理员 |

路由守卫在 `src/router/index.js`：未登录访问 `/user/**` 或 `/back/**` 会跳到登录页并带上 `redirect`，
登录成功后回到原来的页面。

## 开发

```bash
npm install
npm run dev        # 需要后端在 3000 端口
npm run mock       # 或者启动内置 Mock 服务（同样占 3000 端口）
npm run dev:all    # Mock + 前端一起跑
```

## 构建

```bash
npm run build      # 产物在 dist/
npm run preview    # 本地预览构建结果
```

> 构建产物是单页应用，部署时服务器需要把未知路径回落到 `index.html`（Nginx 用 `try_files $uri /index.html`）。

## 目录约定

```
src/
├── api/          接口封装（admin.js 后台 / user.js 用户端）
├── component/    布局与通用组件
├── config/       业务常量
├── router/       路由与登录守卫
├── styles/       公共样式（奶龙黄主题）
├── utils/        axios 封装（token 放请求头 token）
└── views/        页面
```

接口约定见 `../后端代码/mental-health-backend/README.md`，Mock 服务说明见 `mock-server/API.md`。
