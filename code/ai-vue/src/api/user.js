import service from '@/utils/request'

/* ---------------- AI 问答 ---------------- */

/** 奶龙记住的用户情绪状态 + 带记忆的开场白 */
export function getMyState() {
  return service.post('/consult/state')
}

/** 我的会话列表 */
export function getMySessions(params) {
  return service.post('/consult/session/my', { params })
}

/** 会话历史消息 */
export function getChatHistory(sessionId) {
  return service.post('/consult/chat/history', { sessionId })
}

/** 发送消息，返回小暖的回复 + 情绪分析 */
export function sendChat(data) {
  return service.post('/consult/chat', data)
}

/* ---------------- 情绪日记 ---------------- */

/** 我的日记分页 */
export function getMyDiaries(params) {
  return service.post('/diary/my', { params })
}

/** 保存 / 覆盖当天日记 */
export function saveMyDiary(data) {
  return service.post('/diary/save', data)
}

/* ---------------- 知识文章 ---------------- */

export function getArticlePage(params) {
  return service.post('/knowledge/article/page', { params })
}

export function getArticleDetail(id) {
  return service.post('/knowledge/article/detail', { id })
}

export function getCategoryList() {
  return service.post('/knowledge/category/list')
}

/* ---------------- 用户 ---------------- */

export function getMyInfo() {
  return service.get('/user/info')
}
