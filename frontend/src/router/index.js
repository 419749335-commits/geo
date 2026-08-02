import { createRouter, createWebHistory } from 'vue-router'
import BasicLayout from '@/layout/BasicLayout.vue'
import Login from '@/views/Login.vue'

const routes = [
  {
    path: '/login',
    name: 'login',
    component: Login,
    meta: { public: true }
  },
  {
    path: '/',
    component: BasicLayout,
    redirect: '/dashboard',
    children: [
      {
        path: 'dashboard',
        name: 'dashboard',
        component: () => import('@/views/dashboard/Dashboard.vue'),
        meta: { title: '首页' }
      },
      {
        path: 'identity',
        name: 'identity',
        component: () => import('@/views/identity/Identity.vue'),
        meta: { title: '立身份' }
      },
      {
        path: 'assets',
        name: 'assets',
        redirect: '/assets/marketing/keywords',
        meta: { title: '建资产' }
      },
      {
        path: 'assets/marketing/keywords',
        name: 'keywords',
        component: () => import('@/views/assets/Keywords.vue'),
        meta: { title: '关键词' }
      },
      {
        path: 'assets/marketing/brand-keywords',
        name: 'brandKeywords',
        component: () => import('@/views/assets/BrandKeywords.vue'),
        meta: { title: '品牌词' }
      },
      {
        path: 'assets/marketing/brand-keywords/edit',
        name: 'brandKeywordsEdit',
        component: () => import('@/views/assets/BrandKeywordsEdit.vue'),
        meta: { title: '品牌词编辑' }
      },
      {
        path: 'assets/marketing/focus-keywords',
        name: 'focusKeywords',
        component: () => import('@/views/assets/FocusKeywords.vue'),
        meta: { title: '重点词' }
      },
      {
        path: 'assets/marketing/focus-keywords/edit',
        name: 'focusKeywordsEdit',
        component: () => import('@/views/assets/FocusKeywordsEdit.vue'),
        meta: { title: '重点词编辑' }
      },
      {
        path: 'assets/marketing/knowledge',
        name: 'knowledge',
        component: () => import('@/views/assets/KnowledgeBase.vue'),
        meta: { title: '知识库' }
      },
      {
        path: 'assets/marketing/knowledge/edit',
        name: 'knowledgeEdit',
        component: () => import('@/views/assets/KnowledgeBaseEdit.vue'),
        meta: { title: '知识库编辑' }
      },
      {
        path: 'assets/marketing/goals',
        name: 'goals',
        component: () => import('@/views/assets/Goals.vue'),
        meta: { title: '营销目标' }
      },
      {
        path: 'assets/materials/images',
        name: 'images',
        component: () => import('@/views/assets/ImageMaterials.vue'),
        meta: { title: '图片素材' }
      },
      {
        path: 'assets/materials/videos',
        name: 'videos',
        component: () => import('@/views/assets/VideoMaterials.vue'),
        meta: { title: '视频素材' }
      },
      {
        path: 'content',
        name: 'content',
        redirect: '/content/articles/create',
        meta: { title: '创内容' }
      },
      {
        path: 'content/articles/template',
        name: 'articleTemplate',
        component: () => import('@/views/content/ArticleTemplate.vue'),
        meta: { title: '文章模版' }
      },
      {
        path: 'content/articles/batch',
        name: 'articleBatch',
        component: () => import('@/views/content/ArticleBatch.vue'),
        meta: { title: '文章批量创作' }
      },
      {
        path: 'content/articles/batch/detail',
        name: 'articleBatchDetail',
        component: () => import('@/views/content/ArticleBatchDetail.vue'),
        meta: { title: '任务详情' }
      },
      {
        path: 'content/articles/create',
        name: 'articleCreate',
        component: () => import('@/views/content/ArticleCreate.vue'),
        meta: { title: '文章创作' }
      },
      {
        path: 'content/articles/create-form',
        name: 'articleCreateForm',
        component: () => import('@/views/content/ArticleCreateForm.vue'),
        meta: { title: '新增文章' }
      },
      {
        path: 'content/articles/detail',
        name: 'articleDetail',
        component: () => import('@/views/content/ArticleDetail.vue'),
        meta: { title: '文章详情' }
      },
      {
        path: 'content/videos',
        name: 'videoManagement',
        component: () => import('@/views/content/VideoManagement.vue'),
        meta: { title: '视频管理' }
      },
      {
        path: 'publish',
        name: 'publish',
        redirect: '/publish/articles/records',
        meta: { title: '发全域' }
      },
      {
        path: 'publish/articles/auto',
        name: 'articleAutoPublish',
        component: () => import('@/views/publish/ArticleAutoPublish.vue'),
        meta: { title: '文章自动发布' }
      },
      {
        path: 'publish/articles/logs',
        name: 'articlePublishLogs',
        component: () => import('@/views/publish/ArticlePublishLogs.vue'),
        meta: { title: '文章发布日志' }
      },
      {
        path: 'publish/articles/tasks',
        name: 'articlePublishTasks',
        component: () => import('@/views/publish/ArticlePublishTasks.vue'),
        meta: { title: '文章发布任务' }
      },
      {
        path: 'publish/articles/records',
        name: 'articlePublishRecords',
        component: () => import('@/views/publish/ArticlePublishRecords.vue'),
        meta: { title: '文章发布记录' }
      },
      {
        path: 'publish/videos/records',
        name: 'videoPublishRecords',
        component: () => import('@/views/publish/VideoPublishRecords.vue'),
        meta: { title: '视频发布记录' }
      },
      {
        path: 'monitor',
        name: 'monitor',
        component: () => import('@/views/monitor/Monitor.vue'),
        meta: { title: '盯数据' }
      },
      {
        path: 'account',
        name: 'account',
        component: () => import('@/views/account/Account.vue'),
        meta: { title: '账户管理' }
      },
      {
        path: 'settings',
        name: 'settings',
        component: () => import('@/views/settings/Settings.vue'),
        meta: { title: '系统设置' }
      },
      {
        path: 'settings/certifications',
        name: 'certifications',
        component: () => import('@/views/settings/Certifications.vue'),
        meta: { title: '企业认证审核' }
      },
      {
        path: 'settings/models',
        name: 'models',
        component: () => import('@/views/settings/SettingsModels.vue'),
        meta: { title: '模型管理' }
      },
      {
        path: 'settings/sensitive',
        name: 'sensitive',
        component: () => import('@/views/settings/SettingsSensitive.vue'),
        meta: { title: '敏感词配置' }
      }
    ]
  },
  { path: '/:pathMatch(.*)*', redirect: '/dashboard' }
]

const router = createRouter({
  history: createWebHistory(),
  routes
})

router.beforeEach((to) => {
  const token = localStorage.getItem('geo_token')
  if (!to.meta.public && !token) {
    return '/login'
  }
  if (to.path === '/login' && token) {
    return '/dashboard'
  }
  // 普通企业用户禁止访问系统设置（仅管理员）
  const role = localStorage.getItem('geo_role')
  if (to.path.startsWith('/settings') && role !== 'admin') {
    return '/dashboard'
  }
  return true
})

export default router
