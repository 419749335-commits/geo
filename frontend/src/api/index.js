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
  article: (id) => request(`/v1/articles/${id}`),
  createArticle: (payload) =>
    request('/v1/articles', { method: 'POST', body: JSON.stringify(payload) }),
  updateArticle: (id, payload) =>
    request(`/v1/articles/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteArticle: (id) => request(`/v1/articles/${id}`, { method: 'DELETE' }),
  batchConfirmArticles: (ids) =>
    request('/v1/articles/batch-confirm', { method: 'POST', body: JSON.stringify({ ids }) }),
  publishArticle: (id, channelIds) =>
    request(`/v1/articles/${id}/publish`, { method: 'POST', body: JSON.stringify({ channelIds }) }),

  // 文章批量创作任务
  articleBatchTasks: (params = {}) => {
    const qs = new URLSearchParams()
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') qs.append(k, v)
    })
    const query = qs.toString()
    return request(`/v1/article-batch-tasks${query ? '?' + query : ''}`)
  },
  articleBatchTask: (id) => request(`/v1/article-batch-tasks/${id}`),
  createArticleBatchTask: (payload) =>
    request('/v1/article-batch-tasks', { method: 'POST', body: JSON.stringify(payload) }),
  deleteArticleBatchTask: (id) => request(`/v1/article-batch-tasks/${id}`, { method: 'DELETE' }),
  startArticleBatchTask: (id) =>
    request(`/v1/article-batch-tasks/${id}/start`, { method: 'POST' }),
  pauseArticleBatchTask: (id) =>
    request(`/v1/article-batch-tasks/${id}/pause`, { method: 'POST' }),
  terminateArticleBatchTask: (id) =>
    request(`/v1/article-batch-tasks/${id}/terminate`, { method: 'POST' }),
  cloneArticleBatchTask: (id) =>
    request(`/v1/article-batch-tasks/${id}/clone`, { method: 'POST' }),

  // 文章模版
  articleTemplates: (params = '') => request(`/v1/article-templates${params}`),
  articleTemplateLibraries: () => request('/v1/article-templates/libraries'),
  createArticleTemplate: (payload) =>
    request('/v1/article-templates', { method: 'POST', body: JSON.stringify(payload) }),
  updateArticleTemplate: (id, payload) =>
    request(`/v1/article-templates/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteArticleTemplate: (id) =>
    request(`/v1/article-templates/${id}`, { method: 'DELETE' }),

  // 视频管理
  videos: () => request('/v1/videos'),
  createVideo: (payload) =>
    request('/v1/videos', { method: 'POST', body: JSON.stringify(payload) }),
  updateVideo: (id, payload) =>
    request(`/v1/videos/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteVideo: (id) => request(`/v1/videos/${id}`, { method: 'DELETE' }),

  // 发全域 / 发布任务
  publishTasks: (params = '') => request(`/v1/publish/tasks${params}`),
  createPublishTask: (payload) =>
    request('/v1/publish/tasks', { method: 'POST', body: JSON.stringify(payload) }),
  updatePublishTask: (id, payload) =>
    request(`/v1/publish/tasks/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deletePublishTask: (id) => request(`/v1/publish/tasks/${id}`, { method: 'DELETE' }),

  // 发全域 / 发布日志
  publishLogs: (params = '') => request(`/v1/publish/logs${params}`),
  createPublishLog: (payload) =>
    request('/v1/publish/logs', { method: 'POST', body: JSON.stringify(payload) }),
  deletePublishLog: (id) => request(`/v1/publish/logs/${id}`, { method: 'DELETE' }),

  // 发全域 / 自动发布规则
  autoPublishRules: () => request('/v1/auto-publish/rules'),
  createAutoPublishRule: (payload) =>
    request('/v1/auto-publish/rules', { method: 'POST', body: JSON.stringify(payload) }),
  updateAutoPublishRule: (id, payload) =>
    request(`/v1/auto-publish/rules/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteAutoPublishRule: (id) => request(`/v1/auto-publish/rules/${id}`, { method: 'DELETE' }),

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
  keywordGroupsByType: (type) => request(`/v1/assets/keyword-groups?type=${encodeURIComponent(type)}`),
  createKeywordGroup: (payload) =>
    request('/v1/assets/keyword-groups', { method: 'POST', body: JSON.stringify(payload) }),
  updateKeywordGroup: (id, payload) =>
    request(`/v1/assets/keyword-groups/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteKeywordGroup: (id) =>
    request(`/v1/assets/keyword-groups/${id}`, { method: 'DELETE' }),
  trainKeywordGroup: (id) =>
    request(`/v1/assets/keyword-groups/${id}/train`, { method: 'POST' }),

  // 系统设置 / 敏感词配置（仅管理员）
  sensitiveWords: () => request('/v1/settings/sensitive-words'),
  saveSensitiveWords: (words) =>
    request('/v1/settings/sensitive-words', { method: 'PUT', body: JSON.stringify({ words }) }),

  // 建资产 / 知识库
  knowledges: (status = 'active') => request(`/v1/assets/knowledges?status=${encodeURIComponent(status)}`),
  knowledge: (id) => request(`/v1/assets/knowledges/${id}`),
  createKnowledge: (payload) =>
    request('/v1/assets/knowledges', { method: 'POST', body: JSON.stringify(payload) }),
  updateKnowledge: (id, payload) =>
    request(`/v1/assets/knowledges/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteKnowledge: (id) => request(`/v1/assets/knowledges/${id}`, { method: 'DELETE' }),
  reviewKnowledge: (id, payload) =>
    request(`/v1/assets/knowledges/${id}/status`, { method: 'PUT', body: JSON.stringify(payload) }),

  // 建资产 / 营销目标
  marketingGoals: (status = 'active') =>
    request(`/v1/assets/marketing-goals?status=${encodeURIComponent(status)}`),
  marketingGoal: (id) => request(`/v1/assets/marketing-goals/${id}`),
  createMarketingGoal: (payload) =>
    request('/v1/assets/marketing-goals', { method: 'POST', body: JSON.stringify(payload) }),
  updateMarketingGoal: (id, payload) =>
    request(`/v1/assets/marketing-goals/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteMarketingGoal: (id) => request(`/v1/assets/marketing-goals/${id}`, { method: 'DELETE' }),
  reviewMarketingGoal: (id, payload) =>
    request(`/v1/assets/marketing-goals/${id}/status`, { method: 'PUT', body: JSON.stringify(payload) }),

  // 建资产 / 图片素材
  imageAlbums: () => request('/v1/assets/image-albums'),
  createImageAlbum: (payload) =>
    request('/v1/assets/image-albums', { method: 'POST', body: JSON.stringify(payload) }),
  updateImageAlbum: (id, payload) =>
    request(`/v1/assets/image-albums/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteImageAlbum: (id) => request(`/v1/assets/image-albums/${id}`, { method: 'DELETE' }),
  imageMaterials: (params = {}) => {
    const qs = new URLSearchParams()
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') qs.append(k, v)
    })
    const query = qs.toString()
    return request(`/v1/assets/image-materials${query ? '?' + query : ''}`)
  },
  createImageMaterial: (payload) =>
    request('/v1/assets/image-materials', { method: 'POST', body: JSON.stringify(payload) }),
  deleteImageMaterial: (id) => request(`/v1/assets/image-materials/${id}`, { method: 'DELETE' }),

  // 建资产 / 视频素材
  videoAlbums: () => request('/v1/assets/video-albums'),
  createVideoAlbum: (payload) =>
    request('/v1/assets/video-albums', { method: 'POST', body: JSON.stringify(payload) }),
  updateVideoAlbum: (id, payload) =>
    request(`/v1/assets/video-albums/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteVideoAlbum: (id) => request(`/v1/assets/video-albums/${id}`, { method: 'DELETE' }),
  videoMaterials: (params = {}) => {
    const qs = new URLSearchParams()
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') qs.append(k, v)
    })
    const query = qs.toString()
    return request(`/v1/assets/video-materials${query ? '?' + query : ''}`)
  },
  createVideoMaterial: (payload) =>
    request('/v1/assets/video-materials', { method: 'POST', body: JSON.stringify(payload) }),
  deleteVideoMaterial: (id) => request(`/v1/assets/video-materials/${id}`, { method: 'DELETE' })
}

export default api
