// 真实后端请求封装：所有数据来自 /api（后端 Express 服务）
// 已移除本地 mock 兜底，接口不可用时会抛出错误交由页面处理
async function request(path, options = {}) {
  const token = localStorage.getItem('geo_token')
  const res = await fetch(`/api${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    },
    ...options
  })
  if (!res.ok) {
    let msg = `请求失败 (${res.status})`
    try {
      const e = await res.json()
      if (e && e.message) msg = e.message
    } catch {
      // ignore
    }
    throw new Error(msg)
  }
  return res.json()
}

export const api = {
  // 鉴权
  login: (phone, password) =>
    request('/v1/user/login', {
      method: 'POST',
      body: JSON.stringify({ phone_number: phone, password })
    }),

  // 看板
  dashboardOverview: () => request('/v1/dashboard/overview'),

  // 文章
  articles: () => request('/v1/articles'),
  createArticle: (payload) =>
    request('/v1/articles', { method: 'POST', body: JSON.stringify(payload) }),
  updateArticle: (id, payload) =>
    request(`/v1/articles/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteArticle: (id) => request(`/v1/articles/${id}`, { method: 'DELETE' }),

  // 账户 / 权益
  benefits: () => request('/v1/account/benefits'),
  benefitFlow: () => request('/v1/account/benefit-flow'),

  // 系统设置 / 监测平台
  monitorPlatforms: () => request('/v1/settings/monitor-platforms'),
  updateMonitorPlatform: (id, payload) =>
    request(`/v1/settings/monitor-platforms/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload)
    }),

  // 系统设置 / 模型管理
  models: () => request('/v1/settings/models'),
  createModel: (payload) =>
    request('/v1/settings/models', { method: 'POST', body: JSON.stringify(payload) }),
  updateModel: (id, payload) =>
    request(`/v1/settings/models/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteModel: (id) =>
    request(`/v1/settings/models/${id}`, { method: 'DELETE' }),
  testModel: (id) =>
    request(`/v1/settings/models/${id}/test`, { method: 'POST' }),
  testModelConfig: (payload) =>
    request('/v1/settings/models/test', { method: 'POST', body: JSON.stringify(payload) }),

  // 立身份 / 企业认证
  certification: () => request('/v1/identity/certification'),
  submitCertification: (payload) =>
    request('/v1/identity/certification', { method: 'POST', body: JSON.stringify(payload) }),
  certifications: () => request('/v1/identity/certifications'),
  reviewCertification: (id, payload) =>
    request(`/v1/identity/certification/${id}/status`, {
      method: 'PUT',
      body: JSON.stringify(payload)
    }),

  // 立身份 / 媒体渠道（授权平台账号）
  mediaAccounts: (params = {}) => {
    const qs = new URLSearchParams()
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') qs.append(k, v)
    })
    const query = qs.toString()
    return request(`/v1/identity/media-accounts${query ? '?' + query : ''}`)
  },
  createMediaAccount: (payload) =>
    request('/v1/identity/media-accounts', { method: 'POST', body: JSON.stringify(payload) }),
  updateMediaAccount: (id, payload) =>
    request(`/v1/identity/media-accounts/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteMediaAccount: (id) =>
    request(`/v1/identity/media-accounts/${id}`, { method: 'DELETE' }),
  checkMediaAccountAuth: (ids) =>
    request('/v1/identity/media-accounts/check-auth', {
      method: 'POST',
      body: JSON.stringify({ ids })
    }),

  // 采集结果
  collectionResults: () => request('/v1/collection/results'),
  createCollectionResult: (payload) =>
    request('/v1/collection/results', { method: 'POST', body: JSON.stringify(payload) }),

  // 建资产 / 关键词营销定位
  keywordGroups: () => request('/v1/assets/keyword-groups'),
  createKeywordGroup: (payload) =>
    request('/v1/assets/keyword-groups', { method: 'POST', body: JSON.stringify(payload) }),
  updateKeywordGroup: (id, payload) =>
    request(`/v1/assets/keyword-groups/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteKeywordGroup: (id) =>
    request(`/v1/assets/keyword-groups/${id}`, { method: 'DELETE' }),
  trainKeywordGroup: (id) =>
    request(`/v1/assets/keyword-groups/${id}/train`, { method: 'POST' })
}

export default api
