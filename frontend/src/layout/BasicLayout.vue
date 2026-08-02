<template>
  <a-layout class="layout">
  <a-layout-sider
    :width="236"
    :collapsed="false"
    :trigger="null"
    class="sider"
  >
      <div class="logo">
        <img src="/logo.png" alt="GEO智擎" class="logo-img" />
        <div v-if="!collapsed" class="logo-text-wrap">
          <div class="logo-title">GEO智擎</div>
          <div class="logo-sub">生成式引擎优化营销平台</div>
        </div>
      </div>

      <a-menu
        theme="dark"
        :selected-keys="selectedKeys"
        :default-open-keys="['/assets', '/assets/marketing', '/assets/materials', '/content', '/content/articles', '/publish', '/publish/articles', '/publish/videos', '/settings']"
        class="side-menu"
        @menu-item-click="onMenuClick"
      >
        <template v-for="item in menus" :key="item.key">
          <a-sub-menu v-if="item.children" :key="item.key">
            <template #icon><component :is="item.icon" /></template>
            <template #title>{{ item.title }}</template>
            <template v-for="sub in item.children" :key="sub.key">
              <a-sub-menu v-if="sub.children" :key="sub.key">
                <template #title>{{ sub.title }}</template>
                <a-menu-item v-for="leaf in sub.children" :key="leaf.key">
                  {{ leaf.title }}
                </a-menu-item>
              </a-sub-menu>
              <a-menu-item v-else :key="sub.key">
                {{ sub.title }}
              </a-menu-item>
            </template>
          </a-sub-menu>
          <a-menu-item v-else :key="item.key">
            <template #icon><component :is="item.icon" /></template>
            {{ item.title }}
          </a-menu-item>
        </template>
      </a-menu>

      <div v-if="!collapsed" class="sider-foot">
        <div class="sider-foot-icon">
          <icon-robot />
        </div>
        <div>
          <div class="sider-foot-title">AI 引擎驱动</div>
          <div class="sider-foot-desc">让品牌被 AI 理解 · 被引用 · 被推荐</div>
        </div>
      </div>
    </a-layout-sider>

    <a-layout>
      <a-layout-header class="header">
        <div class="header-left">
          <a-breadcrumb>
            <a-breadcrumb-item>GEO智擎</a-breadcrumb-item>
            <a-breadcrumb-item v-for="(t, i) in titleChain" :key="i">{{ t }}</a-breadcrumb-item>
          </a-breadcrumb>
        </div>
        <div class="header-right">
          <a-tag class="role-tag" :color="role === 'admin' ? 'arcoblue' : 'green'">{{ role === 'admin' ? '管理员' : '企业账号' }}</a-tag>
          <a-dropdown trigger="click">
            <a-button type="text" class="user-btn">
              <a-avatar :size="26" class="user-avatar">{{ company.charAt(0) }}</a-avatar>
              {{ company }}
              <icon-down />
            </a-button>
            <template #content>
              <a-doption @click="logout">退出登录</a-doption>
            </template>
          </a-dropdown>
        </div>
      </a-layout-header>

      <a-layout-content class="content">
        <router-view />
      </a-layout-content>
    </a-layout>
  </a-layout>
</template>

<script setup>
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  IconDashboard,
  IconUser,
  IconFolder,
  IconEdit,
  IconSend,
  IconEye,
  IconSettings,
  IconDown,
  IconRobot
} from '@arco-design/web-vue/es/icon'

const router = useRouter()
const route = useRoute()

const role = localStorage.getItem('geo_role') || 'enterprise'
const company = localStorage.getItem('geo_company') || '企业用户'

// 普通企业用户不展示「系统设置」（仅管理员可见）
const allMenus = [
  { key: '/dashboard', title: '首页', icon: IconDashboard },
  { key: '/identity', title: '立身份', icon: IconUser },
  {
    key: '/assets',
    title: '建资产',
    icon: IconFolder,
        children: [
          {
            key: '/assets/marketing',
            title: '营销库',
            children: [
              { key: '/assets/marketing/keywords', title: '关键词' },
              { key: '/assets/marketing/knowledge', title: '知识库' },
              { key: '/assets/marketing/goals', title: '营销目标' }
            ]
          },
      {
        key: '/assets/materials',
        title: '素材库',
        children: [
          { key: '/assets/materials/images', title: '图片素材' },
          { key: '/assets/materials/videos', title: '视频素材' }
        ]
      }
    ]
  },
  {
    key: '/content',
    title: '创内容',
    icon: IconEdit,
    children: [
      {
        key: '/content/articles',
        title: '文章管理',
        children: [
          { key: '/content/articles/template', title: '文章模版' },
          { key: '/content/articles/batch', title: '文章批量创作' },
          { key: '/content/articles/create', title: '文章创作' }
        ]
      },
      { key: '/content/videos', title: '视频管理' }
    ]
  },
  {
    key: '/publish',
    title: '发全域',
    icon: IconSend,
    children: [
      {
        key: '/publish/articles',
        title: '文章发布',
        children: [
          { key: '/publish/articles/auto', title: '文章自动发布' },
          { key: '/publish/articles/logs', title: '文章发布日志' },
          { key: '/publish/articles/tasks', title: '文章发布任务' },
          { key: '/publish/articles/records', title: '文章发布记录' }
        ]
      },
      {
        key: '/publish/videos',
        title: '视频发布',
        children: [
          { key: '/publish/videos/records', title: '视频发布记录' }
        ]
      }
    ]
  },
  { key: '/monitor', title: '盯数据', icon: IconEye },
  { key: '/account', title: '账户管理', icon: IconUser },
  {
    key: '/settings',
    title: '系统设置',
    icon: IconSettings,
    adminOnly: true,
    children: [
      { key: '/settings', title: '监测平台' },
      { key: '/settings/certifications', title: '企业认证审核' },
      { key: '/settings/models', title: '模型管理' },
      { key: '/settings/sensitive', title: '敏感词配置' }
    ]
  }
]
const menus = allMenus.filter((m) => !m.adminOnly || role === 'admin')

// 关键词相关子页面（品牌词/重点词编辑等）统一高亮「关键词」菜单
function menuKeyForPath(path) {
  if (path === '/assets/marketing/brand-keywords' || path.startsWith('/assets/marketing/brand-keywords/')) {
    return '/assets/marketing/keywords'
  }
  if (path === '/assets/marketing/focus-keywords' || path.startsWith('/assets/marketing/focus-keywords/')) {
    return '/assets/marketing/keywords'
  }
  // 文章详情/新增等子页面统一高亮「文章创作」菜单
  if (path === '/content/articles/detail' || path === '/content/articles/create-form') {
    return '/content/articles/create'
  }
  return path
}
const selectedKeys = computed(() => [menuKeyForPath(route.path)])

function findChain(path) {
  for (const m of menus) {
    if (m.key === path) return [m.title]
    if (m.children) {
      for (const sub of m.children) {
        if (sub.key === path) return [m.title, sub.title]
        if (sub.children) {
          const leaf = sub.children.find((l) => l.key === path)
          if (leaf) return [m.title, sub.title, leaf.title]
        }
      }
    }
  }
  return ['首页']
}
const titleChain = computed(() => findChain(menuKeyForPath(route.path)))

function onMenuClick(key) {
  router.push(key)
}

function logout() {
  localStorage.removeItem('geo_token')
  localStorage.removeItem('geo_role')
  localStorage.removeItem('geo_name')
  localStorage.removeItem('geo_company')
  router.push('/login')
}
</script>

<style scoped>
.layout {
  height: 100vh;
  background: var(--bg);
}
.sider {
  background: linear-gradient(180deg, #090d18 0%, #0d1322 100%);
  border-right: 1px solid var(--card-border);
  box-shadow: 4px 0 30px -10px rgba(0, 0, 0, 0.6);
}

/* logo 区 */
.logo {
  height: 72px;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 0 18px;
  color: #fff;
  border-bottom: 1px solid var(--card-border);
}
.logo-img {
  width: 38px;
  height: 38px;
  border-radius: 10px;
  object-fit: contain;
  background: rgba(255, 255, 255, 0.08);
  padding: 4px;
  box-shadow: 0 0 18px rgba(34, 211, 238, 0.25);
}
.logo-title {
  font-size: 17px;
  font-weight: 700;
  letter-spacing: 0.6px;
  line-height: 1.2;
}
.logo-sub {
  font-size: 10px;
  color: var(--text-3);
  transform: scale(0.92);
  transform-origin: left center;
  line-height: 1.2;
  margin-top: 2px;
}

/* 菜单 */
.side-menu {
  background: transparent !important;
  padding: 14px 10px;
  border-right: none !important;
}
.side-menu :deep(.arco-menu-dark) {
  background: transparent;
}
.side-menu :deep(.arco-menu-item) {
  border-radius: 10px;
  margin-bottom: 6px;
  color: var(--text-2);
  height: 44px;
  line-height: 44px;
  font-size: 14px;
  transition: all 0.2s ease;
}
.side-menu :deep(.arco-menu-item:hover) {
  background: rgba(59, 108, 255, 0.12);
  color: #fff;
}
.side-menu :deep(.arco-menu-pop-sub-menu-title),
.side-menu :deep(.arco-menu-sub-menu-title),
.side-menu :deep(.arco-menu-pop-header),
.side-menu :deep(.arco-menu-inline-header) {
  border-radius: 10px;
  margin-bottom: 6px;
  color: var(--text-2);
  height: 44px;
  line-height: 44px;
  font-size: 14px;
  transition: all 0.2s ease;
}
.side-menu :deep(.arco-menu-sub-menu-title:hover),
.side-menu :deep(.arco-menu-pop-header:hover),
.side-menu :deep(.arco-menu-inline-header:hover) {
  background: rgba(59, 108, 255, 0.12);
  color: #fff;
}
.side-menu :deep(.arco-menu-inline .arco-menu-item) {
  margin-bottom: 4px;
}
.side-menu :deep(.arco-menu-item.arco-menu-selected),
.side-menu :deep(.arco-menu-pop-header.arco-menu-selected),
.side-menu :deep(.arco-menu-inline-header.arco-menu-selected) {
  background: linear-gradient(90deg, rgba(59, 108, 255, 0.22) 0%, rgba(34, 211, 238, 0.12) 100%);
  color: #fff;
  font-weight: 600;
  box-shadow: inset 3px 0 0 var(--brand-cyan), 0 0 18px rgba(34, 211, 238, 0.18);
}
.side-menu :deep(.arco-menu-icon) {
  margin-right: 10px;
  font-size: 18px;
  width: 18px;
  height: 18px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

/* 侧边栏底部 */
.sider-foot {
  margin: auto 16px 20px;
  padding: 16px;
  border-radius: var(--radius);
  background: linear-gradient(135deg, rgba(59, 108, 255, 0.12), rgba(34, 211, 238, 0.08));
  border: 1px solid var(--card-border);
  display: flex;
  gap: 12px;
  align-items: flex-start;
}
.sider-foot-icon {
  width: 36px;
  height: 36px;
  border-radius: 10px;
  background: var(--brand-gradient);
  display: flex;
  align-items: center;
  justify-content: center;
  color: #fff;
  font-size: 18px;
  box-shadow: 0 6px 18px -4px rgba(59, 108, 255, 0.45);
}
.sider-foot-title {
  font-weight: 700;
  color: var(--text);
  margin-bottom: 4px;
}
.sider-foot-desc {
  font-size: 11px;
  color: var(--text-3);
  line-height: 1.4;
}

/* 顶栏 */
.header {
  height: 64px;
  background: rgba(9, 13, 24, 0.85);
  backdrop-filter: blur(12px);
  border-bottom: 1px solid var(--card-border);
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 24px;
}
.header-left :deep(.arco-breadcrumb-item),
.header-left :deep(.arco-breadcrumb-item a) {
  color: var(--text-3);
  font-size: 13px;
}
.header-left :deep(.arco-breadcrumb-item:last-child) {
  color: var(--text);
  font-weight: 600;
}
.header-right {
  display: flex;
  align-items: center;
  gap: 16px;
}
.role-tag {
  border-radius: 999px;
  padding: 0 10px;
}
.user-btn {
  color: var(--text-2);
  display: inline-flex;
  align-items: center;
  gap: 8px;
}
.user-avatar {
  background: var(--brand-gradient);
  color: #fff;
  font-weight: 600;
}
.content {
  padding: 0;
  overflow: auto;
  background: var(--bg);
}
</style>
