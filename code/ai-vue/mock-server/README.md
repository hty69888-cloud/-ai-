# 登录接口文档（Mock 后端）

> 📖 **完整接口文档见 [API.md](./API.md)** —— 覆盖全部 9 张数据表（用户、知识分类、知识文章、
> 收藏、情绪日记、AI 分析任务、咨询会话/消息、系统文件），逐字段对照 `mental_health_assistant.sql`。
> 本文件只讲登录和一个 Mock 后端的通用约定，那两条约定在 [API.md](./API.md) 里同样适用。

这是 `ai-vue` 开发阶段使用的 Mock 后端，**零依赖**，只用 Node 内置模块。

## 启动

```bash
# 在 ai-vue 目录下
node mock-server/server.js
```

看到下面的输出就说明起来了：

```
  奶龙心理健康 Mock 后端已启动
  地址: http://localhost:3000

  测试账号:
    admin / 123456   (userType=2)
    user / 123456   (userType=1)
```

改端口：`PORT=3001 node mock-server/server.js`（同时要改 [vite.config.js](../vite.config.js) 里的 proxy target）。

## 测试账号

| 用户名 | 密码 | userType | 登录后行为 |
|---|---|---|---|
| `admin` | `123456` | `2` | 跳转 `/back/dashboard` 后台 |
| `user` | `123456` | `1` | **前端暂无跳转逻辑**，见下文「已知前端缺口」 |

> `userType === 2` 视为管理员/后台角色，`1` 视为普通用户。

---

## 请求是怎么走到后端的

```
login.vue
  └─ login(form)                       src/api/admin.js
      └─ service.post('/user/login')   src/utils/request.js，baseURL = '/api'
          └─ 浏览器发出 POST /api/user/login
              └─ vite 代理转发 → http://localhost:3000/api/user/login
```

[vite.config.js](../vite.config.js) 的代理**没有配 `rewrite`**，所以 `/api` 前缀会原样带给后端。Mock 后端会自动剥掉 `/api` 再匹配路由，因此下面两种 URL 都能访问：

- `POST /api/user/login` ← 前端实际发的
- `POST /user/login`

---

## 一、登录

**`POST /api/user/login`**

请求体：

```json
{
  "username": "admin",
  "password": "123456"
}
```

成功响应（HTTP 200）：

```json
{
  "code": 200,
  "data": {
    "token": "2ce54147-d527-417b-a1ab-cfb5c9a6a91b",
    "userinfo": {
      "id": 1,
      "username": "admin",
      "nickname": "奶龙管理员",
      "userType": 2
    }
  }
}
```

失败响应（HTTP 200，注意 code 是**字符串**）：

```json
{
  "code": "-1",
  "msg": "用户名或密码错误"
}
```

可能的 `msg`：`用户名和密码不能为空`、`用户名或密码错误`。

## 二、获取当前用户

**`GET /api/user/info`**，请求头带 `token`。

```bash
curl http://localhost:3000/api/user/info -H "token: <你的token>"
```

成功：

```json
{ "code": 200, "data": { "id": 1, "username": "admin", "nickname": "奶龙管理员", "userType": 2 } }
```

失败：

```json
{ "code": "-1", "msg": "登录已过期，请重新登录" }
```

可用于刷新页面后恢复登录态（前端目前还没接）。

## 三、健康检查

**`GET /api/health`** → `{ "code": 200, "data": { "status": "ok", "users": 2 } }`

用来确认服务活着。登录不通时先跑这个，能区分「后端没起来」和「登录逻辑有问题」。

---

## 响应格式的两条硬约定

这两条**不是随意定的**，是由 [src/utils/request.js](../src/utils/request.js) 的响应拦截器决定的，改动前请先看那份代码。

### 1. 成功必须是 `{ code: 200, data: {...} }`

拦截器里：

```js
if (data.code === 200) {
  return data.data          // 只把 data 这一层返回给调用方
}
```

所以 [login.vue](../src/views/login.vue) 里写的 `data.token`，对应的是 **JSON 最外层的 `data.data.token`**。如果后端少包一层，`data.token` 就是 `undefined`，登录会静默失败。

### 2. 失败时 `code` 必须写成字符串 `"-1"`

拦截器里是**严格相等**：

```js
else if (data.code === '-1') {        // 字符串比较
  ElMessage.error(data.msg || '登录过期，请重新登录')
  ...
}
```

如果后端返回数字 `-1`，`-1 === '-1'` 为 `false`，判断直接落空。后果是：**用户点了登录，界面上没有任何反应**，只在 F12 控制台留一行红字。

这就是 Mock 后端故意返回 `"code": "-1"` 的原因 —— 为了在当前前端代码下也能弹出错误提示。

> ⚠️ 等真正的后端上线时，这里要么让后端返回字符串 `"-1"`，要么把 request.js 改成 `data.code === -1`。**两者必须对齐**，否则错误提示会集体消失。

### 3. 失败也用 HTTP 200

拦截器只看 body 里的 `code`，不看 HTTP 状态码。如果失败时返回 HTTP 400/500，axios 会直接走 reject 分支，前端的 `ElMessage` 提示逻辑就被绕过了。

---

## 已知前端缺口（不在 Mock 后端范围内）

这些是前端自身的问题，Mock 后端无法修复，按需处理：

| 位置 | 问题 | 影响 |
|---|---|---|
| [login.vue:72](../src/views/login.vue#L72) | `login(form).then(...)` 没有 `.catch()` | 后端未启动时页面无任何反应 |
| [login.vue:74](../src/views/login.vue#L74) | 失败分支只有 `console.error`，没有 `ElMessage` | 用户看不到失败原因 |
| [login.vue:19](../src/views/login.vue#L19) | `el-form-item` 漏写 `prop="username"` | 表单 `rules` 校验不生效，空值也能提交 |
| [login.vue:80](../src/views/login.vue#L80) | 直接取 `data.userinfo.userType` | 后端字段若改名 `userInfo`，会抛 TypeError |
| [login.vue:49](../src/views/login.vue#L49) | 清 `'userInfo'`，但 [:77](../src/views/login.vue#L77) 存的是 `'userinfo'` | 大小写不一致，「登录过期」时清不掉 token |
| [login.vue:83-85](../src/views/login.vue#L83-L85) | `userType !== 2` 的分支是空的 | **用 `user` 账号登录会停在登录页**，看着像登录失败 |
| [request.js:49](../src/utils/request.js#L49) | 同上，删的是 `'userInfo'` | 同上 |
| [router/index.js](../src/router/index.js) | 没有任何路由守卫 | 不登录也能直接访问 `/back/dashboard` |
| [register.vue:39](../src/views/register.vue#L39) | 注册按钮没接逻辑 | 注册功能不可用 |

---

## 排错顺序

登录不通时按这个顺序查：

1. **`curl http://localhost:3000/api/health`** —— 连不上说明 Mock 后端没启动
2. **看 Mock 后端的终端日志** —— 每次请求都会打印 `[时间] POST /api/user/login -> 200`。没有日志 = 请求没到后端，是代理或前端的问题
3. **F12 → Network → 点登录** —— 看 `/api/user/login` 的状态码和响应体
4. **F12 → Console** —— 前端把很多错误吞进了 console

## 说明

- 用户数据存在内存里，**重启服务即重置**，登录拿到的 token 也会失效
- 密码是明文比对，token 是 `randomUUID()`，都**仅用于开发调试**，不能用于生产
- 需要新增接口时，在 [server.js](./server.js) 的 `routes` 对象里加一条 `'METHOD /path'` 即可
