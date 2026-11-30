# 心理健康助手 —— 接口文档

本文件**逐字段对照**数据库文件 `mental_health_assistant.sql`（MySQL 8.0，schema `mental_health_assistant`）编写。
每个接口都注明它读写了哪张表、哪些列，后端照着这份文档实现即可，字段名不用再猜。

> 登录相关接口的既有约定见 [README.md](./README.md)。本文件是它的超集，两者不冲突。

---

## 0. 全局约定

### 0.1 请求

| 项 | 值 |
|---|---|
| 基础路径 | `/api`（[vite.config.js](../vite.config.js) 代理到 `http://localhost:3000`，**没有 rewrite**，`/api` 前缀原样转发） |
| 请求头 | `token: <登录返回的 token>`（[request.js:21](../src/utils/request.js#L21) 写入，注意**不是** `Authorization`） |
| Content-Type | `application/json` |

### 0.2 响应

**成功** —— HTTP 200：

```json
{ "code": 200, "data": { } }
```

[request.js:37-39](../src/utils/request.js#L37-L39) 里 `if (data.code === 200) return data.data`，
所以前端拿到的直接是 `data` 这一层。**下面所有「响应」小节写的都是 `data` 内部的结构**，不是完整报文。

**失败** —— 也是 HTTP 200：

```json
{ "code": "-1", "msg": "错误原因" }
```

两个坑，改动前务必看 [README.md 的响应格式约定](./README.md#响应格式的两条硬约定)：

1. `code` 必须是**字符串** `"-1"`。request.js:40 写的是 `data.code === '-1'`，严格相等，返回数字 `-1` 会判断落空 → 界面毫无反应。
2. 失败也必须用 **HTTP 200**。返回 400/500 会走 axios 的 reject 分支，绕过前端的 `ElMessage` 提示。

### 0.3 分页参数与返回

所有 `/page` 结尾的接口，请求体统一包一层 `params`（[admin.js:12](../src/api/admin.js#L12) 的既有写法）：

```json
{ "params": { "currentPage": 1, "size": 10 } }
```

> ⚠️ 这层 `params` 包裹是历史包袱。若后端不接受，需要同步改 [admin.js](../src/api/admin.js)，
> 把 `service.post(url, { params })` 换成 `service.post(url, params)`。

分页返回：

```json
{
  "records": [],
  "total": 7,
  "currentPage": 1,
  "size": 10
}
```

`records` 是当前页数据，`total` 是**满足筛选条件的总条数**（不是当前页条数，el-pagination 要靠它算页数）。

### 0.4 命名转换

数据库是 `snake_case`，接口统一输出 `camelCase`。转换规则：

| 数据库列 | 接口字段 |
|---|---|
| `category_name` | `categoryName` |
| `user_type` | `userType` |
| `diary_date` | `diaryDate` |
| `created_at` | `createdAt` |

**例外（不要转换）**：`knowledge_article.id` 是 UUID 字符串，直接原样返回。

---

## 一、用户模块

对应表：**`user`**

| 列 | 类型 | 说明 |
|---|---|---|
| `id` | bigint PK | 用户ID |
| `username` | varchar(50) UNIQUE | 用户名 |
| `email` | varchar(100) UNIQUE | 邮箱 |
| `phone` | varchar(20) UNIQUE | 手机号 |
| `password` | varchar(255) | 密码（**BCrypt 密文**，库里存的是 `$2a$10$...`） |
| `nickname` | varchar(100) | 昵称 |
| `avatar` | varchar(500) | 头像URL，指向 `sys_file_info.file_path` |
| `gender` | tinyint | 0:未知 1:男 2:女 |
| `birthday` | date | 生日 |
| `user_type` | tinyint | **1:普通用户 2:管理员** |
| `status` | tinyint | 0:禁用 1:正常 |
| `created_at` / `updated_at` | datetime | |

---

### 1.1 登录

`POST /api/user/login`

请求体：

```json
{ "username": "admin", "password": "123456" }
```

响应：

```json
{
  "token": "2ce54147-d527-417b-a1ab-cfb5c9a6a91b",
  "userinfo": {
    "id": 1,
    "username": "admin",
    "nickname": "系统管理员",
    "avatar": "/files/bussiness/user_avatar/1757687320361.jpg",
    "userType": 2
  }
}
```

- 前端取的是 `data.token` 和 `data.userinfo.userType`（[login.vue:80](../src/views/login.vue#L80)）
- `userinfo` 字段名是**全小写** `userinfo`，不是 `userInfo`
- 必须剔除 `password`
- 失败 `msg`：`用户名和密码不能为空` / `用户名或密码错误`

> 库里的 `password` 是 BCrypt 密文，明文是 `123456` 的哈希。
> Mock 后端用明文比对是**故意的**（见 [server.js:19-22](./server.js#L19-L22)），真后端必须走 `BCrypt.matches()`。

### 1.2 获取当前用户

`GET /api/user/info`　请求头带 `token`

响应：同 1.1 的 `userinfo` 对象。失败 `msg`：`登录已过期，请重新登录`。

### 1.3 注册

`POST /api/user/register`

请求体：

```json
{
  "username": "test2",
  "password": "123456",
  "email": "test2@qq.com",
  "phone": "13100000000",
  "nickname": "新用户"
}
```

响应：同 1.1（注册成功直接返回 token，免二次登录）。

校验（都要在写库前做，`username`/`email`/`phone` 三列都有 UNIQUE 索引）：

- `username` 已存在 → `msg: 用户名已存在`
- `email` 已存在 → `msg: 邮箱已被注册`
- `phone` 已存在 → `msg: 手机号已被注册`

写入时 `user_type` 固定为 `1`，`status` 固定为 `1`，`password` 需 BCrypt 加密。

> [register.vue:39](../src/views/register.vue#L39) 目前**没接这个接口**，注册按钮点了没反应。

### 1.4 用户分页

`POST /api/user/page`　请求体：

```json
{ "params": { "currentPage": 1, "size": 10, "username": "", "userType": "", "status": "" } }
```

筛选：`username` 走 LIKE `%值%`，`userType` / `status` 精确匹配，空串视为不筛选。

响应 `records[]` 字段：`id`、`username`、`email`、`phone`、`nickname`、`avatar`、`gender`、`birthday`、`userType`、`status`、`createdAt`。

### 1.5 更新资料

`POST /api/user/update`

请求体（只传要改的字段，`id` 必传）：

```json
{ "id": 2, "nickname": "tyest", "gender": 1, "birthday": "2002-08-01", "avatar": "/files/bussiness/user_avatar/1757816752928.jpg" }
```

**不允许通过此接口改 `username`、`user_type`、`status`、`password`** —— 越权风险，改密码走独立接口。

### 1.6 重置密码

`POST /api/user/password`

```json
{ "id": 2, "oldPassword": "123456", "newPassword": "abcdef" }
```

`oldPassword` 与库中密文比对，不符返回 `msg: 原密码错误`。

---

## 二、知识分类模块

对应表：**`knowledge_category`**

| 列 | 类型 | 说明 |
|---|---|---|
| `id` | bigint PK | 分类ID |
| `parent_id` | bigint | 父分类ID，**`0` 表示顶级**（不是 NULL） |
| `category_name` | varchar(100) | 分类名称 |
| `category_code` | varchar(50) UNIQUE | 分类代码，**可为 NULL**（现有 4 条数据都是 NULL） |
| `description` | text | 分类描述 |
| `sort_order` | int | 排序，**倒序展示**（现有数据 30/40/20/10） |
| `status` | tinyint | 0:禁用 1:启用 |
| `created_at` / `updated_at` | datetime | |

现有数据（4 条，全部 `parent_id = 0`，即**当前没有真正的树形层级**）：

| id | category_name | description | sort_order |
|---|---|---|---|
| 1 | 心理健康基础 | 心理健康基础知识和概念. | 30 |
| 2 | 情绪管理 | 情绪识别、调节和管理技巧 | 40 |
| 3 | 压力缓解 | 压力来源分析和缓解方法 | 20 |
| 4 | 人际关系 | 人际交往和关系处理 | 10 |

---

### 2.1 分类树　⭐ 前端已调用

`POST /api/knowledge/category/tree`　无请求体。

响应（递归结构，`children` 无子节点时返回 `[]`）：

```json
[
  {
    "id": 2,
    "parentId": 0,
    "categoryName": "情绪管理",
    "categoryCode": null,
    "description": "情绪识别、调节和管理技巧",
    "sortOrder": 40,
    "status": 1,
    "children": []
  }
]
```

实现要点：

- **只返回 `status = 1`** 的分类
- 同层按 `sort_order` **倒序**排列
- 用 `parent_id` 自关联组装；`parent_id = 0` 或 `parent_id` 在结果集中找不到的，都当作顶级节点（防止脏数据丢节点）
- 前端消费：[knowledge.vue:70-76](../src/views/knowledge.vue#L70-L76) 只读 `item.id` 和 `item.categoryName`，**注意那段代码有 bug，见文末**

### 2.2 分类平铺列表

`POST /api/knowledge/category/list`

响应：不分页的扁平数组，字段同 2.1 但没有 `children`。

用于那种「需要全部 id 做映射，但不关心层级」的场景。

### 2.3 新增分类

`POST /api/knowledge/category/save`

```json
{ "parentId": 0, "categoryName": "睡眠健康", "categoryCode": "SLEEP", "description": "睡眠相关", "sortOrder": 50, "status": 1 }
```

- `parentId` 不传默认 `0`
- `sortOrder` 不传默认 `0`，`status` 不传默认 `1`
- `categoryCode` 有 UNIQUE 索引，重复返回 `msg: 分类代码已存在`（NULL 不受 UNIQUE 约束，可重复）

### 2.4 修改分类

`POST /api/knowledge/category/update`　请求体带 `id`，其余同上。

**`parentId` 不能设为自己的子孙节点**，否则树会成环、2.1 递归时死循环。后端要做这个校验。

### 2.5 删除分类

`POST /api/knowledge/category/delete`　`{ "id": 3 }`

删除前校验，两种情况要拦：

1. 有子分类（`knowledge_category.parent_id = 3`）→ `msg: 该分类下还有子分类，无法删除`
2. 有文章（`knowledge_article.category_id = 3`）→ `msg: 该分类下还有文章，无法删除`

> 数据库层面 `knowledge_article_ibfk_1` 是 `ON DELETE RESTRICT`，即使不校验也会被外键挡住，
> 但那样报的是数据库异常，前端弹不出人话。

---

## 三、知识文章模块

对应表：**`knowledge_article`**

| 列 | 类型 | 说明 |
|---|---|---|
| `id` | varchar(36) PK | **文章ID，UUID 字符串**（如 `550e8400-e29b-41d4-a716-446655440001`） |
| `category_id` | bigint FK | → `knowledge_category.id` |
| `title` | varchar(200) | 标题 |
| `summary` | text | 摘要 |
| `content` | longtext | 正文，**存的是 HTML 片段**（含 `<p>` `<h3>` `<ul>`） |
| `cover_image` | varchar(500) | 封面图，现有 7 条**全是空串 `''`**，不是 NULL |
| `tags` | varchar(500) | 标签，**英文逗号分隔的字符串**（不是数组、不是 JSON） |
| `author_id` | bigint FK | → `user.id` |
| `read_count` | int | 阅读次数 |
| `status` | tinyint | **0:草稿 1:已发布 2:已下线** ⚠️ 见下方说明 |
| `published_at` | datetime | 发布时间 |
| `created_at` / `updated_at` | datetime | |

> ⚠️ **`status` 的语义冲突，必须先在真实库里确认。**
> `knowledge_article.status` 的列注释只写了「状态 1:已发布」，但前端 [knowledge.vue:35-45](../src/views/knowledge.vue#L35-L45)
> 的下拉框写的是 **0:草稿 / 1:已发布 / 2:已下线**。
> 现有 7 条数据 `status` 全是 `1`（已发布），无法从数据反推 `2` 的含义。
> 上面按前端的三态写；如果后端确认只有两态（0:下线 1:发布），前端那个下拉框要改。

---

### 3.1 文章分页　⭐ 前端已调用

`POST /api/knowledge/article/page`

请求体：

```json
{
  "params": {
    "currentPage": 1,
    "size": 10,
    "title": "",
    "categoryId": "",
    "status": ""
  }
}
```

筛选规则：

| 参数 | 对应列 | 规则 |
|---|---|---|
| `title` | `title` | LIKE `%值%` |
| `categoryId` | `category_id` | 精确匹配 |
| `status` | `status` | 精确匹配 |

**三个筛选值都是空串 `""` 时要视为「不筛选」。** 这是坑：前端下拉框「全部」选项的 value 就是空串
（[TableSearch.vue:19](../src/component/TableSearch.vue#L19)），`status = ''` 直接拼进 SQL 会报类型错，
用 `Number('') → 0` 又会错筛成「草稿」。

响应：

```json
{
  "records": [
    {
      "id": "550e8400-e29b-41d4-a716-446655440001",
      "categoryId": 1,
      "categoryName": "心理健康基础",
      "title": "如何识别和管理焦虑情绪",
      "summary": "焦虑是现代生活中常见的情绪反应，学会识别和管理焦虑对心理健康至关重要。",
      "coverImage": "",
      "tags": "焦虑,情绪管理,心理健康",
      "authorId": 1,
      "authorName": "系统管理员",
      "readCount": 15,
      "status": 1,
      "publishedAt": "2025-09-01 10:00:00",
      "createdAt": "2025-09-01 10:00:00",
      "updatedAt": "2025-09-01 10:00:00"
    }
  ],
  "total": 7,
  "currentPage": 1,
  "size": 10
}
```

要点：

- **`records` 里不返回 `content`**。正文是 longtext，列表页用不上，全查出来会白白撑大响应体。详情走 3.2。
- `categoryName` / `authorName` 是 JOIN 出来的，分别来自 `knowledge_category.category_name`、`user.nickname`
- 排序：`status = 1` 的按 `published_at DESC`；`published_at` 为 NULL 的（草稿）按 `created_at DESC`
- `tags` 原样返回逗号分隔字符串；前端要数组就自己 `split(',')`

### 3.2 文章详情

`POST /api/knowledge/article/detail`

```json
{ "id": "550e8400-e29b-41d4-a716-446655440001" }
```

响应：3.1 的字段 + `content`（完整 HTML）。

**副作用：`read_count` 自增 1。** 用 `UPDATE ... SET read_count = read_count + 1`，不要先查再写（并发会丢更新）。

### 3.3 新增文章

`POST /api/knowledge/article/save`

```json
{
  "categoryId": 1,
  "title": "新文章标题",
  "summary": "摘要",
  "content": "<p>正文HTML</p>",
  "coverImage": "/files/bussiness/article/xxx.jpg",
  "tags": "标签1,标签2",
  "status": 1
}
```

- `id` **由后端生成 UUID**，不接受前端传入
- `authorId` 从 `token` 解出的当前用户取，**不接受前端传入**（否则可以伪造作者）
- `status = 1` 时 `publishedAt` 填当前时间；`status = 0`（草稿）时 `publishedAt` 传 NULL
- `readCount` 初始化为 `0`

### 3.4 修改文章

`POST /api/knowledge/article/update`　请求体带 `id`，其余同上。

状态从非发布 → 发布时，补 `publishedAt`；从发布 → 下线时，`publishedAt` **保留**（清掉会丢历史发布时间）。

### 3.5 删除文章

`POST /api/knowledge/article/delete`　`{ "id": "550e8400-..." }`

> `user_favorite_ibfk_2` 是 `ON DELETE CASCADE`，删文章会**连带删掉收藏记录**。
> 如果要保留收藏数据，得改成软删除，或先手动清理关联。

### 3.6 上下架

`POST /api/knowledge/article/status`

```json
{ "id": "550e8400-e29b-41d4-a716-446655440001", "status": 2 }
```

比走 3.4 全量更新轻，列表页的开关按钮用这个。

### 3.7 文件上传

`POST /api/file/upload`　`Content-Type: multipart/form-data`

| 参数 | 说明 |
|---|---|
| `file` | 文件本体 |
| `businessType` | 业务类型，文章封面传 `ARTICLE` |
| `businessId` | 关联业务主键，文章传文章 UUID（新建时还没有 id，可先传 `null`） |
| `businessField` | 业务字段名，文章封面传 `cover` |

响应：

```json
{ "id": 56, "filePath": "/files/bussiness/article/1762908097203.jpg", "originalName": "封面.jpg" }
```

落库到 `sys_file_info`，对照现有数据（见第二节末的现有记录）：

- `file_type`：`IMG` / `PDF` / `TXT` / `DOC` / `XLS`
- `business_type`：`ARTICLE`（文章封面）、`USER_AVATAR`（头像）
- `business_field`：`cover`（封面）、`avatar`（头像）
- `is_temp` 传 `0`、`status` 传 `1`
- 返回的 `filePath` 回填到 `knowledge_article.cover_image` 或 `user.avatar`

> ⚠️ 现有数据里 `sys_file_info.business_id` 是 **char(255) 字符串**，不是 bigint。
> 上传头像时 `business_id` 存的是 `'2'` 这种**字符串形式的用户ID**（见第 55 条记录），做 JOIN 时记得类型转换。

---

## 四、用户收藏模块

对应表：**`user_favorite`**

| 列 | 类型 | 说明 |
|---|---|---|
| `id` | bigint PK | 收藏ID |
| `user_id` | bigint FK | → `user.id` |
| `article_id` | varchar(36) FK | → `knowledge_article.id` |
| `created_at` | datetime | 收藏时间 |

`(user_id, article_id)` 有 UNIQUE 索引 —— **重复收藏要在应用层拦住**，别让它抛数据库异常。

---

### 4.1 我的收藏分页

`POST /api/favorite/page`

```json
{ "params": { "currentPage": 1, "size": 10 } }
```

`user_id` 从 token 取。响应是文章对象（字段同 3.1）+ `favoriteId`、`favoritedAt`。

### 4.2 收藏 / 取消收藏

`POST /api/favorite/toggle`

```json
{ "articleId": "550e8400-e29b-41d4-a716-446655440007" }
```

响应：

```json
{ "favorited": true }
```

已收藏则删除记录返回 `false`，未收藏则插入返回 `true`。前端按 `favorited` 切图标。

### 4.3 收藏状态查询

`POST /api/favorite/check`

```json
{ "articleId": "550e8400-e29b-41d4-a716-446655440007" }
```

响应：`{ "favorited": true }`。文章详情页进页面时调一次。

---

## 五、情绪日记模块

对应表：**`emotion_diary`**

| 列 | 类型 | 说明 |
|---|---|---|
| `id` | bigint PK | 日记ID |
| `user_id` | bigint FK | → `user.id` |
| `diary_date` | date | 日记日期 |
| `mood_score` | tinyint | **情绪评分 1-10**（10 最好） |
| `dominant_emotion` | varchar(50) | 主要情绪，中文（`愉快`/`平静`/`焦虑`/`疲惫`…） |
| `emotion_triggers` | text | 情绪触发因素 |
| `diary_content` | text | 日记正文 |
| `sleep_quality` | tinyint | 睡眠质量 1-5 |
| `stress_level` | tinyint | 压力水平 1-5 |
| `ai_emotion_analysis` | text | AI 分析结果，**JSON 字符串** |
| `ai_analysis_updated_at` | datetime | AI 分析更新时间 |
| `created_at` / `updated_at` | datetime | |

`(user_id, diary_date)` 有 UNIQUE 索引 —— **一个用户一天只能写一篇**。

`ai_emotion_analysis` 内层结构（从库中真实数据反推）：

```json
{
  "primaryEmotion": "焦虑",
  "emotionScore": 75,
  "isNegative": true,
  "riskLevel": 2,
  "keywords": ["朋友", "矛盾", "焦虑", "压力", "睡眠"],
  "suggestion": "和朋友之间的矛盾让你焦虑，试着冷静下来沟通",
  "icon": "😰",
  "label": "焦虑",
  "riskDescription": "需要心理疏导",
  "improvementSuggestions": ["深呼吸放松心情", "和朋友坦诚沟通", "改善睡眠环境", "适当运动缓解压力"],
  "timestamp": 1719216000000
}
```

> `riskLevel` 是**风险等级**：`0` 正常 / `1` 需要关注 / `2` 需要心理疏导。
> 这是全项目唯一的高危信号，**`riskLevel >= 2` 的数据后端要单独能查出来**（见 5.5）。

---

### 5.1 日记分页

`POST /api/diary/page`

```json
{ "params": { "currentPage": 1, "size": 10, "startDate": "", "endDate": "", "dominantEmotion": "", "riskLevel": "" } }
```

`user_id` 从 token 取。

- `startDate` / `endDate` 过滤 `diary_date` 区间
- `dominantEmotion` 精确匹配 `dominant_emotion`
- `riskLevel` 精确匹配 `ai_emotion_analysis` 里的 `riskLevel` —— 数据库没单独建列，
  MySQL 里用 `JSON_EXTRACT(ai_emotion_analysis, '$.riskLevel')`；
  若这个筛选用得多，建议加一列 `risk_level` 冗余存储并建索引

响应 `records[]`：`id`、`userId`、`diaryDate`、`moodScore`、`dominantEmotion`、`emotionTriggers`、`diaryContent`、`sleepQuality`、`stressLevel`、`aiEmotionAnalysis`（**对象，不是字符串**）、`aiAnalysisUpdatedAt`、`createdAt`。

排序：`diary_date DESC`。

### 5.2 日记详情

`POST /api/diary/detail`　`{ "id": 8 }`

响应同 5.1 单条。**校验 `user_id` 归属**，不能让 A 用户读到 B 用户的日记。

### 5.3 新增 / 修改日记

`POST /api/diary/save`

```json
{
  "diaryDate": "2025-09-14",
  "moodScore": 3,
  "dominantEmotion": "焦虑",
  "emotionTriggers": "和朋友闹矛盾",
  "diaryContent": "和朋友闹矛盾，很难过",
  "sleepQuality": 2,
  "stressLevel": 4
}
```

> **同一天重复提交要报错** `msg: 当天已存在日记`，而不是让 UNIQUE 索引抛异常。
> 前端如果要支持「编辑当天日记」，应该是先查出来带上 `id` 走 update。

保存成功后**触发异步 AI 分析任务** —— 往 `ai_analysis_task` 插一条 `task_type = 'AUTO'` 的记录（见第六节），
分析完成后把结果回填到 `ai_emotion_analysis` 和 `ai_analysis_updated_at`。

### 5.4 删除日记

`POST /api/diary/delete`　`{ "id": 8 }`

> `fk_ai_task_diary` 是 `ON DELETE CASCADE`，删日记会连带删掉它的分析任务记录。

### 5.5 风险趋势统计　（对应 `dashboard.vue` / `emotional.vue`）

`POST /api/diary/statistics`

```json
{ "params": { "startDate": "2025-09-01", "endDate": "2025-09-30" } }
```

响应：

```json
{
  "totalCount": 12,
  "avgMoodScore": 5.8,
  "emotionDistribution": [
    { "emotion": "开心", "count": 4 },
    { "emotion": "焦虑", "count": 3 }
  ],
  "riskDistribution": [
    { "riskLevel": 0, "count": 6 },
    { "riskLevel": 1, "count": 4 },
    { "riskLevel": 2, "count": 2 }
  ],
  "trend": [
    { "date": "2025-09-08", "moodScore": 7, "stressLevel": 2 }
  ]
}
```

`trend` 按 `diary_date` 升序，供折线图使用。

---

## 六、AI 分析任务模块

对应表：**`ai_analysis_task`**

| 列 | 类型 | 说明 |
|---|---|---|
| `id` | bigint PK | 任务ID |
| `diary_id` | bigint FK | → `emotion_diary.id` |
| `user_id` | bigint FK | → `user.id` |
| `status` | varchar(20) | `PENDING` / `PROCESSING` / `COMPLETED` / `FAILED` |
| `task_type` | varchar(20) | `AUTO` / `MANUAL` / `ADMIN` / `BATCH` |
| `priority` | int | 1:低 2:正常 3:高 4:紧急（默认 2） |
| `retry_count` | int | 已重试次数（默认 0） |
| `max_retry_count` | int | 最大重试次数（默认 3） |
| `error_message` | text | 错误信息 |
| `started_at` / `completed_at` | datetime | 处理开始 / 完成时间 |
| `created_at` / `updated_at` | datetime | |

> 注意 `status`、`task_type`、`priority` 都是**字符串/数字混排的枚举**，
> 其中 `status` 和 `task_type` 在库里是 `varchar`，**不是** MySQL 的 ENUM 类型，后端要做白名单校验。
>
> 现有数据全是 `status = 'COMPLETED'`，`retry_count = 0`。

---

### 6.1 任务分页

`POST /api/analysis/task/page`

```json
{ "params": { "currentPage": 1, "size": 10, "status": "", "taskType": "", "diaryId": "" } }
```

> ⚠️ 这里的 `status` 是 `'PENDING'` 这种字符串，**和文章模块的 `status`（数字）语义完全不同**，前端传参时别串了。

排序：`priority DESC, created_at DESC`（高优先级、新的在前）。

响应 `records[]`：`id`、`diaryId`、`userId`、`status`、`taskType`、`priority`、`retryCount`、`maxRetryCount`、`errorMessage`、`startedAt`、`completedAt`、`createdAt`、`updatedAt`。

### 6.2 手动触发分析

`POST /api/analysis/task/submit`

```json
{ "diaryId": 26, "taskType": "ADMIN", "priority": 3 }
```

`taskType` 只能是 `MANUAL` / `ADMIN` / `BATCH` —— `AUTO` 是系统内部触发的，**不接受前端指定**。

响应：`{ "taskId": 46, "status": "PENDING" }`

### 6.3 重试失败任务

`POST /api/analysis/task/retry`　`{ "id": 46 }`

校验：只有 `status = 'FAILED'` 且 `retry_count < max_retry_count` 才能重试。

- 超次数 → `msg: 已超过最大重试次数`
- 状态不对 → `msg: 只有失败的任务才能重试`

重试时 `retry_count` 加 1，`status` 置回 `PENDING`，`error_message` 清空。

### 6.4 任务状态查询

`GET /api/analysis/task/status?id=46`

响应：`{ "id": 46, "status": "COMPLETED", "completedAt": "2025-09-14 09:42:44" }`

前端轮询用（日记保存后每隔几秒查一次，直到 `COMPLETED` 或 `FAILED` 就停）。

---

## 七、咨询会话与消息模块

对应表：**`consultation_session`** + **`consultation_message`**

### `consultation_session`

| 列 | 类型 | 说明 |
|---|---|---|
| `id` | bigint PK | 会话ID |
| `user_id` | bigint FK | → `user.id` |
| `session_title` | varchar(200) | 会话标题，格式如 `小暖助手 - 2025/11/10 12:57:39` |
| `started_at` | datetime | 开始时间 |
| `last_emotion_analysis` | **json** | 最后一次情绪分析（结构同 `emotion_diary.ai_emotion_analysis`） |
| `last_emotion_updated_at` | datetime | 最后一次情绪分析更新时间 |

> `last_emotion_analysis` 是**真正的 JSON 列类型**（不是 text），MySQL 会自动格式化存储。
> 而 `emotion_diary.ai_emotion_analysis` 是 `text`。两张表同样的数据、不同的列类型，
> 写代码时序列化方式要注意区分。

### `consultation_message`

| 列 | 类型 | 说明 |
|---|---|---|
| `id` | bigint PK | 消息ID |
| `session_id` | bigint FK | → `consultation_session.id` |
| `sender_type` | tinyint | **1:用户 2:AI助手** |
| `message_type` | tinyint | 1:文本（默认） |
| `content` | text | 消息内容 |
| `emotion_tag` | varchar(50) | 情绪标签，**现有用户消息全是 NULL** |
| `ai_model` | varchar(50) | 使用的AI模型（现有值是 `openai`） |
| `created_at` | datetime | |

---

### 7.1 会话分页

`POST /api/consult/session/page`

```json
{ "params": { "currentPage": 1, "size": 10, "sessionTitle": "", "startDate": "", "endDate": "" } }
```

`user_id` 从 token 取。排序 `started_at DESC`。

响应 `records[]`：`id`、`userId`、`sessionTitle`、`startedAt`、`lastEmotionAnalysis`（对象）、`lastEmotionUpdatedAt`、`messageCount`（子查询统计消息条数）、`lastMessageContent` / `lastMessageTime`（该会话最后一条消息的正文和时间，列表页「情绪标签」列展示用）。

> 列表页**不返回全部消息**，只返回 `messageCount`。消息走 7.2。

### 7.2 会话消息列表

`POST /api/consult/message/list`

```json
{ "sessionId": 17 }
```

响应：按 `created_at` 升序的消息数组：

```json
[
  { "id": 98, "sessionId": 17, "senderType": 1, "messageType": 1, "content": "你好，我叫小明", "emotionTag": null, "aiModel": null, "createdAt": "2025-09-14 14:11:53" },
  { "id": 99, "sessionId": 17, "senderType": 2, "messageType": 1, "content": "你好呀小明！😊...", "emotionTag": null, "aiModel": "openai", "createdAt": "2025-09-14 14:11:58" }
]
```

**必须校验 `session.user_id` 归属当前用户**，否则改个 `sessionId` 就能读别人的咨询记录。

### 7.3 新建会话

`POST /api/consult/session/create`

```json
{ "sessionTitle": "小暖助手 - 2025/11/12 08:34:20" }
```

`user_id` 从 token 取，`started_at` 取当前时间。

响应：`{ "sessionId": 22 }`

### 7.4 发送消息

`POST /api/consult/message/send`

```json
{ "sessionId": 17, "content": "我考上研究生了，但是很迷茫" }
```

处理流程：

1. 插入用户消息（`sender_type = 1`，`ai_model = null`）
2. 调 AI 生成回复
3. 插入 AI 消息（`sender_type = 2`，`ai_model = 'openai'`）
4. 更新 `consultation_session.last_emotion_analysis` 和 `last_emotion_updated_at`

响应（一次返回两条，前端直接追加到列表）：

```json
{
  "userMessage": { "id": 111, "senderType": 1, "content": "我考上研究生了，但是很迷茫", "createdAt": "2025-11-12 08:34:20" },
  "aiMessage": { "id": 112, "senderType": 2, "content": "恭喜你考上研究生呀...", "aiModel": "openai", "createdAt": "2025-11-12 08:34:27" }
}
```

> ⚠️ **响应超时**：AI 生成通常要几秒，但 [request.js:8](../src/utils/request.js#L8) 的超时是 **5000ms**。
> 长回复大概率会超时。两个方案选一个：
> 1. 前端把 timeout 调大（或对聊天接口单独设一个更长的实例）
> 2. 改成异步：`send` 立刻返回用户消息 id，AI 回复通过轮询 7.2 获取
>
> 库里有回复耗时 20 秒的记录（`id=99` → `id=101` 间隔），方案 1 需要把超时放到 30s 以上。

### 7.5 删除会话

`POST /api/consult/session/delete`　`{ "id": 17 }`

> `consultation_message_ibfk_1` 是 `ON DELETE CASCADE`，会连带删掉该会话下所有消息。

---

## 八、系统文件模块

对应表：**`sys_file_info`**

| 列 | 类型 | 说明 |
|---|---|---|
| `id` | bigint PK | 文件ID |
| `original_name` | varchar(255) | 原始文件名 |
| `file_path` | varchar(500) | 访问路径（如 `/files/bussiness/article/1762908097203.jpg`） |
| `file_size` | bigint | 字节数 |
| `file_type` | varchar(20) | `IMG` / `PDF` / `TXT` / `DOC` / `XLS` |
| `business_type` | varchar(50) | `ARTICLE` / `USER_AVATAR` / `document` / `attachment` |
| `business_id` | **char(255)** | 业务对象ID，**字符串** |
| `business_field` | varchar(50) | 业务字段名，如 `cover` / `avatar` |
| `upload_user_id` | bigint | 上传用户ID |
| `is_temp` | tinyint(1) | 0:正式 1:临时 |
| `status` | tinyint(1) | 0:删除 1:正常 |
| `create_time` | datetime | 创建时间 |
| `expire_time` | datetime | 过期时间（**仅临时文件有效**） |

> 注意这表的列名是 `create_time`，**不是**其它表的 `created_at`；也没有 `updated_at`。写 SQL 时容易顺手写错。

---

### 8.1 文件上传

见 **3.7**（文章封面、用户头像共用同一个接口）。

### 8.2 文件分页

`POST /api/file/page`

```json
{ "params": { "currentPage": 1, "size": 10, "businessType": "", "fileType": "", "originalName": "" } }
```

响应 `records[]`：`id`、`originalName`、`filePath`、`fileSize`、`fileType`、`businessType`、`businessId`、`businessField`、`uploadUserId`、`isTemp`、`status`、`createTime`、`expireTime`。

排序 `create_time DESC`。

### 8.3 删除文件

`POST /api/file/delete`　`{ "id": 54 }`

**软删除**：`status` 置 `0`，不物理删记录，也不删磁盘文件。物理删除走运维。

### 8.4 清理临时文件（定时任务）

不是接口。把 `is_temp = 1 AND expire_time < NOW() AND status = 1` 的记录 `status` 置 `0`。

现有数据里 id 50/51/52 三条就是这样被标记的（`status = 0`，`business_id = '1'`），
说明**已经有过一轮清理**。`business_id` 存字符串用户ID 这一点在 3.7 已经提过。

---

## 九、接口与数据表对照总表

| 模块 | 接口前缀 | 主表 | 关联表 |
|---|---|---|---|
| 用户 | `/user/*` | `user` | `sys_file_info`（头像） |
| 知识分类 | `/knowledge/category/*` | `knowledge_category` | — |
| 知识文章 | `/knowledge/article/*` | `knowledge_article` | `knowledge_category`、`user` |
| 收藏 | `/favorite/*` | `user_favorite` | `knowledge_article` |
| 情绪日记 | `/diary/*` | `emotion_diary` | `user` |
| AI 分析 | `/analysis/task/*` | `ai_analysis_task` | `emotion_diary`、`user` |
| 咨询 | `/consult/*` | `consultation_session` | `consultation_message`、`user` |
| 文件 | `/file/*` | `sys_file_info` | — |

### 前端已调用但 Mock 尚未实现的接口

| 接口 | 调用位置 | 状态 |
|---|---|---|
| `POST /knowledge/category/tree` | [knowledge.vue:69](../src/views/knowledge.vue#L69) | ⛔ 404 |
| `POST /knowledge/article/page` | [knowledge.vue:61](../src/views/knowledge.vue#L61) | ⛔ 404 |

其余接口前端尚未接入（`dashboard.vue`、`consult.vue`、`emotional.vue` 目前没有 API 调用）。

---

## 十、前端已存在的 bug（与接口无关，但会让接口看起来"没生效"）

这些在 [README.md](./README.md#已知前端缺口不在-mock-后端范围内) 里列过一部分，以下是这批接口相关的：

1. **[knowledge.vue:68](../src/views/knowledge.vue#L68) `onMounted` 用错了**
   ```js
   onMounted(() => async () => { ... })   // ❌ 箭头函数套箭头函数，外层回调什么都没做
   ```
   应该是 `onMounted(async () => { ... })`。现在**分类接口根本不会被调用**。

2. **[knowledge.vue:65](../src/views/knowledge.vue#L65) `categoryMap` 声明成了数组，却当对象用**
   ```js
   const categoryMap = reactive([])
   categoryMap.value = ...      // ❌ reactive([]) 没有 .value，这是 ref 的用法
   ```
   应该是 `const categoryMap = ref({})`，赋值用 `categoryMap.value = {...}`。

3. **[knowledge.vue:10](../src/views/knowledge.vue#L10) 表格绑定的 `data` 未定义**
   `:data="data"` 里的 `data` 在 `<script setup>` 里没有声明，表格永远是空的。
   应该建一个 `const data = ref([])`，在 `handleSearch` 里 `data.value = res.records`。

4. **[knowledge.vue:83](../src/views/knowledge.vue#L83) `handleSearch({})` 在 setup 顶层直接调用**
   此时组件还没挂载，且与 `onMounted` 里的加载逻辑重复。应统一挪进 `onMounted`。

5. **[knowledge.vue:59](../src/views/knowledge.vue#L59) 页码参数名不一致**
   前端传 `currentPage`，但 `handleSearch` 里展开的是 `pageination`（还拼错了，应为 `pagination`），
   而 `TableSearch` 的 `handleReset` 也会触发搜索 —— 需要确认 `currentPage` 这个名字后端是否接受。
   本文档统一按 `currentPage` 写，若后端用 `pageNum`，两边要对齐。
