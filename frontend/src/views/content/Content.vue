<template>
  <div class="page-container">
    <div class="page-header">
      <div>
        <h2>创内容 · 文章管理</h2>
        <div class="sub">9 状态生命周期流转（PRD §3.4.4）</div>
      </div>
    </div>

    <a-card class="content-card" :bordered="false">
      <div class="toolbar">
        <a-space>
          <a-button type="primary" class="primary-gradient">
            <template #icon><icon-plus /></template>
            新增文章
          </a-button>
          <a-button>批量确认</a-button>
          <a-button>批量删除</a-button>
        </a-space>
        <a-input
          v-model="search"
          placeholder="搜索文章标题"
          allow-clear
          class="search-input"
          style="width: 240px"
        >
          <template #prefix>
            <icon-search />
          </template>
        </a-input>
      </div>

      <a-tabs v-model:active-key="activeTab" class="card-tabs" type="line" size="large" @change="onTabChange">
        <a-tab-pane v-for="t in tabs" :key="t.key" :title="`${t.label} (${t.count})`" />
      </a-tabs>

      <a-table :data="filtered" :loading="loading" :pagination="false" row-key="id" class="content-table">
        <template #columns>
          <a-table-column title="标题" data-index="title" />
          <a-table-column title="关键词" data-index="keyword" />
          <a-table-column title="任务类型" data-index="taskType" />
          <a-table-column title="状态" data-index="status">
            <template #cell="{ record }">
              <span class="status-badge" :class="statusClass(record.status)">
                {{ record.status }}
              </span>
            </template>
          </a-table-column>
          <a-table-column title="发布次数" data-index="publishCount" />
          <a-table-column title="创建人" data-index="creator" />
          <a-table-column title="操作" width="120">
            <template #cell>
              <a-space>
                <a-button type="text" size="small" class="action-text">详情</a-button>
                <a-button type="text" size="small" class="action-text">发布</a-button>
              </a-space>
            </template>
          </a-table-column>
        </template>
      </a-table>
    </a-card>
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { IconPlus, IconSearch } from '@arco-design/web-vue/es/icon'
import api from '@/api/index.js'

// 9 状态 Tab（全部文章 + 8 生命周期状态，对应 PRD §3.4.4）
const tabs = [
  { key: 'all', label: '全部文章', status: null },
  { key: 'pending_confirm', label: '待确认', status: '待确认' },
  { key: 'waiting', label: '等待', status: '等待' },
  { key: 'rejected', label: '取回驳回', status: '取回驳回' },
  { key: 'confirmed', label: '已确认', status: '已确认' },
  { key: 'ready', label: '待发布', status: '待发布' },
  { key: 'publishing', label: '发布中', status: '发布中' },
  { key: 'published', label: '已发布', status: '已发布' },
  { key: 'failed', label: '发布失败', status: '发布失败' }
]

const activeTab = ref('all')
const loading = ref(false)
const all = ref([])
const search = ref('')

const filtered = computed(() => {
  const t = tabs.find((x) => x.key === activeTab.value)
  let list = !t || !t.status ? all.value : all.value.filter((a) => a.status === t.status)
  if (search.value) {
    list = list.filter((a) => a.title.toLowerCase().includes(search.value.toLowerCase()))
  }
  return list
})

function countOf(tab) {
  if (!tab.status) return all.value.length
  return all.value.filter((a) => a.status === tab.status).length
}

onMounted(async () => {
  loading.value = true
  try {
    all.value = await api.articles()
    tabs.forEach((t) => (t.count = countOf(t)))
  } finally {
    loading.value = false
  }
})

function onTabChange() {
  tabs.forEach((t) => (t.count = countOf(t)))
}

function statusClass(s) {
  const map = {
    已发布: 'status-success',
    已确认: 'status-info',
    待确认: 'status-info',
    待发布: 'status-info',
    发布中: 'status-warning',
    发布失败: 'status-error',
    等待: 'status-info',
    取回驳回: 'status-error'
  }
  return map[s] || 'status-info'
}
</script>

<style scoped>
.content-card {
  overflow: hidden;
}
.toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16px 20px 12px;
  border-bottom: 1px solid var(--divider);
}
.content-table :deep(.arco-table-cell) {
  padding: 14px 16px;
}
.action-text {
  color: var(--text-3);
  padding: 0 4px;
}
.action-text:hover {
  color: var(--brand-cyan);
  background: transparent;
}
</style>
