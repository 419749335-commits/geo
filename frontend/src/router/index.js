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
        path: 'assets/marketing/knowledge',
        name: 'knowledge',
        component: () => import('@/views/assets/KnowledgeBase.vue'),
        meta: { title: '知识库' }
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
        component: () => import('@/views/content/Content.vue'),
        meta: { title: '创内容' }
      },
      {
        path: 'publish',
        name: 'publish',
        component: () => import('@/views/publish/Publish.vue'),
        meta: { title: '发全域' }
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
