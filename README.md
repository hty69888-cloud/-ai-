# 奶龙心理健康 · 情绪陪伴与管理系统

一个面向普通用户的心理健康陪伴站点：不登录也能看到首页介绍，登录后可以使用 AI 情绪疏导、情绪识别、
情绪日记和心理知识文章；另有一套管理后台用于数据看板、内容维护和账号审核。

- 前端：Vue 3 + Vite + Element Plus（`code/ai-vue`）
- 后端：Spring Boot 3 + MyBatis-Plus + MySQL（`后端代码/mental-health-backend`）
- 数据库脚本：`sql-master/sql-master/mental_health_assistant.sql`

## 目录结构

```
.
├── code/ai-vue/                     前端（Vue 3 + Vite）
│   ├── src/views/Landing.vue        公开首页（未登录可访问）
│   ├── src/views/login.vue          登录（用户 / 管理员两个入口）
│   ├── src/views/register.vue       注册（可勾选「申请管理员」，需审核）
│   ├── src/views/users.vue          后台用户管理（含管理员申请审核）
│   ├── src/router/index.js          路由与登录守卫
│   └── mock-server/                 零依赖 Mock 服务（前端可单独跑起来）
├── 后端代码/mental-health-backend/   Spring Boot 服务端
└── sql-master/                      数据库结构 + 种子数据
```

## 访问规则

| 地址 | 是否需要登录 | 说明 |
| --- | --- | --- |
| `/` | 否 | 公开首页，介绍功能，提供登录 / 注册入口 |
| `/auth/login`、`/auth/register` | 否 | 登录、注册 |
| `/user/**` | 是 | 用户端全部功能，未登录会跳登录页并带上原地址 |
| `/back/**` | 是（管理员） | 管理后台，非管理员一律拒绝 |

账号体系：

1. 注册默认是普通用户，注册完即可登录使用。
2. 勾选「申请管理员权限」后注册，账号进入**待审核**状态（`user.status = 2`），审核期间不能登录。
3. 管理员在「用户管理 → 待审核」里点「通过」后，账号升级为管理员并可登录后台；点「拒绝」则账号被禁用。

## 本地运行

### 1. 数据库

```bash
mysql -uroot -p -e "CREATE DATABASE mental_health_assistant DEFAULT CHARSET utf8mb4"
mysql -uroot -p mental_health_assistant < sql-master/sql-master/mental_health_assistant.sql
```

### 2. 后端

```bash
cd 后端代码/mental-health-backend
export DB_USERNAME=root DB_PASSWORD=你的数据库密码   # 不设则用 application.yml 里的默认值
mvn spring-boot:run                            # 默认 3000 端口
```

健康检查：<http://localhost:3000/api/health>

### 3. 前端

```bash
cd code/ai-vue
npm install
npm run dev        # 需要后端在 3000 端口（vite.config.js 里的代理）
npm run mock       # 想脱离后端时用这份 Mock 服务，同样占 3000 端口
```

构建产物：`npm run build` 输出到 `code/ai-vue/dist`。

## 上线部署

1. **后端**：`mvn -DskipTests package`，把 `target/mental-health-backend-1.0.0.jar` 传到服务器，
   `java -jar xxx.jar`（用 `SERVER_PORT`、`DB_URL`、`DB_USERNAME`、`DB_PASSWORD` 环境变量覆盖配置）。
2. **前端**：`npm run build`，把 `dist/` 放到 Nginx 目录，并把 `/api`、`/files` 反代到后端：

```nginx
server {
    listen 80;
    server_name your-domain.com;
    root /var/www/mental-health/dist;

    # history 路由：任何路径都回落到 index.html
    location / {
        try_files $uri $uri/ /index.html;
    }

    location /api/ {
        proxy_pass http://127.0.0.1:3000/api/;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }

    location /files/ {
        proxy_pass http://127.0.0.1:3000/files/;
    }
}
```

3. **MySQL**：导入 SQL 后务必修改默认管理员密码，并不要把数据库密码写进仓库。

## 说明

站点提供的是情绪陪伴与自助记录，不构成医疗诊断；页面内已提示紧急情况拨打 12356 心理援助热线。
