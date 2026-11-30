# 奶龙心理健康 · 管理后台服务端

Spring Boot 3 + MyBatis-Plus + MySQL，为 `code/ai-vue` 后台前端提供接口。
接口路径、请求体、返回体与仓库里的 Mock 服务（`code/ai-vue/mock-server`）完全一致，
前端把 Vite 代理指到本服务即可切换，无需改一行代码。

## 技术栈

| 组件 | 版本 |
| --- | --- |
| JDK | 21 |
| Spring Boot | 3.2.5 |
| MyBatis-Plus | 3.5.7（spring-boot3 starter） |
| MySQL | 8.0 |
| 密码加密 | spring-security-crypto（BCrypt） |

## 快速启动

1. 导入数据库（项目根目录的 `sql-master/sql-master/mental_health_assistant.sql`）：

   ```bash
   mysql -uroot -p -e "CREATE DATABASE mental_health_assistant DEFAULT CHARSET utf8mb4"
   mysql -uroot -p mental_health_assistant < mental_health_assistant.sql
   ```

2. 修改连接信息（不配就走默认值 `root / 123456`）：

   ```bash
   export DB_USERNAME=root
   export DB_PASSWORD=123456
   # 可选：export DB_URL="jdbc:mysql://localhost:3306/mental_health_assistant?..."
   #      export SERVER_PORT=3000
   ```

3. 启动：

   ```bash
   mvn spring-boot:run
   # 或打包后运行
   mvn -DskipTests package
   java -jar target/mental-health-backend-1.0.0.jar
   ```

4. 验证：<http://localhost:3000/api/health> 返回 `{"code":200,...}`。

> 端口默认 3000，和前端 Vite 代理（`vite.config.js` 里的 `/api`、`/files`）一致。
> 启动本服务前请先停掉 Mock 服务，两者不能同时占用 3000。

演示账号（来自 SQL 种子数据）：

| 账号 | 密码 | 角色 |
| --- | --- | --- |
| admin | 123456 | 管理员（可进后台） |
| test | 123456 | 普通用户 |

## 返回约定

```jsonc
// 成功
{ "code": 200, "data": { ... } }
// 业务失败（HTTP 状态码仍是 200，前端才能弹出 msg）
{ "code": "-1", "msg": "用户名或密码错误" }
```

分页请求体：`{ "params": { "currentPage": 1, "size": 10, ... } }`，
分页返回：`{ "records": [], "total": 0, "currentPage": 1, "size": 10 }`。

认证：登录后把 `data.token` 放进请求头 `token`（不是 `Authorization`）。
未登录返回 HTTP 401，前端会自动跳登录页；非管理员访问管理接口返回 HTTP 403。

### 账号状态（`user.status`）

| 值 | 含义 | 能否登录 |
| --- | --- | --- |
| 0 | 已禁用 | 否 |
| 1 | 正常 | 是 |
| 2 | 申请管理员待审核 | 否，需管理员在「用户管理」里审核 |

注册接口不接受前端指定角色：想要管理员权限只能在注册时提交申请（`applyAdmin: true`），
账号进入 `status = 2`，由管理员调用 `/api/user/audit` 通过后升级为 `user_type = 2` 并恢复登录；
拒绝则把账号置为禁用（之后可由管理员「启用」成普通用户）。

## 接口清单

| 方法 | 路径 | 说明 | 权限 |
| --- | --- | --- | --- |
| GET | `/api/health` | 健康检查 | 公开 |
| POST | `/api/user/login` | 登录 | 公开 |
| POST | `/api/user/register` | 注册（普通用户；带 `applyAdmin:true` 则进入待审核） | 公开 |
| GET | `/api/user/info` | 当前登录用户 | 登录 |
| POST | `/api/user/logout` | 退出登录 | 登录 |
| POST | `/api/user/page` | 用户分页 | 管理员 |
| POST | `/api/user/status` | 启用 / 禁用用户 | 管理员 |
| POST | `/api/user/audit` | 审核管理员申请（`pass:true/false`） | 管理员 |
| POST | `/api/knowledge/category/tree` | 分类树 | 登录 |
| POST | `/api/knowledge/category/list` | 分类平铺列表 | 登录 |
| POST | `/api/knowledge/category/save` | 新增分类 | 管理员 |
| POST | `/api/knowledge/category/update` | 修改分类 | 管理员 |
| POST | `/api/knowledge/category/delete` | 删除分类 | 管理员 |
| POST | `/api/knowledge/article/page` | 文章分页（不含正文） | 登录 |
| POST | `/api/knowledge/article/detail` | 文章详情（阅读量 +1） | 登录 |
| POST | `/api/knowledge/article/save` | 新增文章 | 管理员 |
| POST | `/api/knowledge/article/update` | 编辑文章 | 管理员 |
| POST | `/api/knowledge/article/status` | 发布 / 下线 | 管理员 |
| POST | `/api/knowledge/article/delete` | 删除文章 | 管理员 |
| POST | `/api/consult/session/page` | AI 问答会话分页 | 管理员 |
| POST | `/api/consult/session/detail` | 会话详情 + 聊天记录 | 管理员 |
| POST | `/api/consult/session/my` | 我的会话列表 | 登录 |
| POST | `/api/consult/chat/history` | 我的会话消息（校验归属） | 登录 |
| POST | `/api/consult/chat` | 发送消息，返回小暖回复 + 情绪分析 | 登录 |
| POST | `/api/diary/page` | 情绪日记分页 | 管理员 |
| POST | `/api/diary/my` | 我的情绪日记 | 登录 |
| POST | `/api/diary/save` | 保存当天日记（同日覆盖） | 登录 |
| POST | `/api/dashboard/overview` | 数据看板聚合 | 管理员 |
| POST | `/api/file/upload` | 图片上传（multipart） | 登录 |
| GET | `/files/**` | 上传文件访问 | 公开 |

## 目录结构

```
src/main/java/com/nailong/mentalhealth
├── common/      统一返回 R、分页 PageResult、异常、Token、JSON 工具
├── config/      登录拦截器、CORS、MyBatis-Plus 分页插件
├── controller/  REST 接口 + 静态图片访问
├── entity/      与 SQL 表一一对应
├── mapper/      MyBatis-Plus BaseMapper
└── service/     业务逻辑
```

## 实现说明

- **登录态**：`TokenStore` 用内存 `ConcurrentHashMap` 保存 token → userId，重启即失效。
  适合课程设计 / 演示；生产建议换 JWT 或 Redis（`TokenStore` 是唯一需要改的地方）。
- **密码**：注册使用 BCrypt；登录同时兼容历史明文密码，避免种子数据里的老账号登不进来。
- **JSON 字段**：`ai_emotion_analysis`、`last_emotion_analysis` 在库里是 JSON 文本，
  接口输出时由 `JsonUtil` 转成对象，单条脏数据不会打挂整页。
- **风险等级筛选**：`riskLevel` 存在 JSON 里，用 MySQL `JSON_EXTRACT` 下推到 SQL，
  保证分页的 `total` 正确。
- **图片访问**：`StaticFileController` 处理 `/files/**`；文件不存在时返回奶龙 SVG 占位图，
  和 Mock 行为一致，避免种子数据里的历史头像造成大片破图。
- **文件上传**：仅允许图片扩展名，按业务类型存到 `uploads/bussiness/{user_avatar|article}/`，
  目录名沿用 SQL 里的 `bussiness` 拼写，和历史路径保持一致。
- **小暖助手**：`ChatEngine` 用关键词规则做本地情绪识别与陪伴式回复，
  输出情绪标签、风险等级（0–3）和改善建议，高风险回复会给出 12356 热线。
  它是可替换的：`ChatEngine.respond()` 的入参 / 出参就是接入真实大模型时要实现的契约。

## 已知限制

- 单机内存 token，多实例部署需要换成共享存储。
- 管理端未做操作审计日志。
- 小暖助手是规则引擎，不是真正的语言模型，回复质量与覆盖面有限；
  接入大模型后仍需保留高风险识别与热线兜底。
