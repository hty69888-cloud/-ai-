import service from '@/utils/request'
import { BUSINESS_TYPE } from '@/config'

export function login(data) {
  return service.post('/user/login',data)
}

export function register(data) {
  return service.post('/user/register', data)
}

export function categoryTree() {
  return service.post('/knowledge/category/tree')
}

export function categoryList() {
  return service.post('/knowledge/category/list')
}

export function categorySave(data) {
  return service.post('/knowledge/category/save', data)
}

export function categoryUpdate(data) {
  return service.post('/knowledge/category/update', data)
}

export function categoryDelete(id) {
  return service.post('/knowledge/category/delete', { id })
}

export function articlePage(params) {
  return service.post('/knowledge/article/page',{params})
}

/** 新增文章。id 由后端生成，不要传 */
export function articleSave(data) {
  return service.post('/knowledge/article/save', data)
}

export function uploadFile(file, businessInfo = {}) {
  const formData = new FormData()
  formData.append('file', file)
  formData.append('businessId', businessInfo.businessId)
  // 业务类型/字段由调用方决定：封面传 cover，正文里插图传 content。
  // 写死成 cover 的话，编辑器插图会被当成封面记录进附件表
  formData.append('businessType', businessInfo.businessType || BUSINESS_TYPE)
  formData.append('businessField', businessInfo.businessField || 'cover')

  return service.post('/file/upload',formData,{
    headers: {
      'Content-Type': 'multipart/form-data'
    }
  })
}

/** 编辑保存文章。id 放在 body 里，和其他写接口保持一致 */
export function articleUpdate(data) {
  return service.post('/knowledge/article/update', data)
}

/** 文章详情。列表接口不返回 content，编辑回填正文时要单独取一次 */
export function articleDetail(id) {
  return service.post('/knowledge/article/detail', { id })
}


export function changeArticleStatus(id, status) {
  return service.post('/knowledge/article/status', { id, status })
}

export function deleteArticle(id) {
  return service.post('/knowledge/article/delete', { id })
}


export function getConsultationPage(params) {
  return service.post('/consult/session/page', { params })
}

export function getSessionDetail(id) {
  return service.post('/consult/session/detail', { id })
}

export function getEmotionalPage(params) {
  return service.post('/diary/page', { params })
}

/** 情绪识别打卡：写入一条情绪日记 */
export function saveDiary(data) {
  return service.post('/diary/save', data)
}

/** 数据看板：统计卡片 + 情绪趋势 + 情绪分布 + 风险预警 */
export function getDashboardOverview() {
  return service.post('/dashboard/overview')
}

/** 用户管理分页 */
export function getUserPage(params) {
  return service.post('/user/page', { params })
}

/** 启用 / 禁用用户 */
export function changeUserStatus(id, status) {
  return service.post('/user/status', { id, status })
}

/** 审核管理员申请：pass=true 通过并升级为管理员，false 拒绝 */
export function auditUser(id, pass) {
  return service.post('/user/audit', { id, pass })
}
