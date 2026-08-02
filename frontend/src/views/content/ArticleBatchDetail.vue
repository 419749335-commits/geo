<template>
  <div class="page-container">
    <div class="page-header">
      <a-breadcrumb>
        <a-breadcrumb-item>
          <router-link to="/content/articles/batch">批量创作</router-link>
        </a-breadcrumb-item>
        <a-breadcrumb-item>任务详情</a-breadcrumb-item>
      </a-breadcrumb>
      <div class="header-row">
        <h2 style="margin: 12px 0 0">任务情况</h2>
        <a-space v-if="task">
          <a-button
            v-if="task.task_status === 0 || task.task_status === 4"
            type="primary"
            class="primary-gradient"
            :loading="acting"
            @click="startTask"
          >启动任务</a-button>
          <a-button
            v-if="task.task_status === 1"
            status="warning"
            :loading="acting"
            @click="pauseTask"
          >暂停任务</a-button>
        </a-space>
      </div>
    </div>

    <!-- 任务情况 -->
    <a-card class="content-card task-card" :bordered="false">
      <div v-if="task" class="task-overview">
        <div class="overview-row">
          <div class="overview-col">
            <div class="info-item">
              <span class="info-label">任务名称</span>
              <span class="info-value">{{ task.taskName }}</span>
            </div>
            <div class="info-item">
              <span class="info-label">文章提示词</span>
              <span class="info-value">{{ (task.prompts || []).join('、') || '-' }}</span>
            </div>
          </div>
          <div class="overview-col">
            <div class="info-item">
              <span class="info-label">关键词组</span>
              <span class="info-value">{{ task.keywordGroup || '-' }}</span>
            </div>
          </div>
        </div>

        <div class="overview-row">
          <div class="overview-col">
            <div class="info-item">
              <span class="info-label">是否引用时效词</span>
              <span class="info-value">{{ task.useTimeliness ? '是' : '否' }}</span>
            </div>
            <div class="info-item">
              <span class="info-label">保存后立即执行</span>
              <span class="info-value">{{ task.use_valid === 0 ? '是（自动调度）' : '否（等待触发）' }}</span>
            </div>
          </div>
          <div class="overview-col">
            <div class="info-item knowledge-item">
              <span class="info-label">库知识</span>
              <span class="info-value">{{ (task.knowledges || []).join('、') || '-' }}</span>
            </div>
          </div>
        </div>

        <div class="overview-row">
          <div class="overview-col">
            <div class="info-item">
              <span class="info-label">转化目标</span>
              <span class="info-value">
                <a-space v-if="(task.conversionGoals || []).length" wrap>
                  <a-tag v-for="(g, idx) in task.conversionGoals" :key="idx" color="cyan">{{ g }}</a-tag>
                </a-space>
                <span v-else>-</span>
              </span>
            </div>
          </div>
          <div class="overview-col">
            <div class="info-item">
              <span class="info-label">定时循环</span>
              <span class="info-value">
                {{ task.is_cycle_task === 1 ? '开启' : '关闭' }}
                <span v-if="task.is_cycle_task === 1 && task.cycle_cron" class="cron-text">{{ task.cycle_cron }}</span>
              </span>
            </div>
          </div>
        </div>

        <div class="overview-row">
          <div class="overview-col">
            <div class="info-item">
              <span class="info-label">图片集</span>
              <span class="info-value">{{ imageAlbumsText || '-' }}</span>
            </div>
          </div>
          <div class="overview-col">
            <div class="info-item">
              <span class="info-label">文章篇数</span>
              <span class="info-value">{{ task.generatedCount ?? task.finished_count ?? 0 }}/{{ task.articleCount ?? 0 }}</span>
            </div>
            <div class="info-item">
              <span class="info-label">模型选择</span>
              <span class="info-value">{{ task.modelName || '-' }}</span>
            </div>
          </div>
        </div>

        <div class="overview-row">
          <div class="overview-col">
            <div class="info-item">
              <span class="info-label">状态</span>
              <span class="status-badge" :class="statusClass(task.task_status)">{{ task.status }}</span>
            </div>
            <div class="info-item">
              <span class="info-label">创建时间</span>
              <span class="info-value">{{ task.createdAt || '-' }}</span>
            </div>
          </div>
          <div class="overview-col">
            <div class="info-item">
              <span class="info-label">创建人</span>
              <span class="info-value">{{ task.creator || currentCompany }}</span>
            </div>
            <div class="info-item">
              <span class="info-label">执行时间</span>
              <span class="info-value">
                {{ task.start_time || '-' }}<template v-if="task.start_time && task.end_time"> ~ {{ task.end_time }}</template>
              </span>
            </div>
          </div>
        </div>

        <div class="overview-row" v-if="task.fail_reason">
          <div class="overview-col" style="flex-basis: 100%">
            <div class="info-item">
              <span class="info-label">失败原因</span>
              <span class="info-value error-text">{{ task.fail_reason }}</span>
            </div>
          </div>
        </div>
      </div>
    </a-card>

    <!-- 文章列表 -->
    <h3 class="section-title">文章列表</h3>
    <a-card class="content-card" :bordered="false">
      <div class="filter-bar">
        <a-space :size="12">
          <a-input
            v-model="filters.title"
            placeholder="输入文章标题"
            allow-clear
            style="width: 240px"
          >
            <template #prefix>
              <icon-search />
            </template>
          </a-input>
          <a-range-picker
            v-model="filters.dateRange"
            style="width: 280px"
            placeholder="['开始日期', '结束日期']"
          />
        </a-space>
      </div>

      <a-table :data="filteredArticles" :loading="loading" :pagination="false" row-key="id" class="content-table">
        <template #columns>
          <a-table-column title="序号" width="70">
            <template #cell="{ rowIndex }">{{ rowIndex + 1 }}</template>
          </a-table-column>
          <a-table-column title="文章标题" data-index="title">
            <template #cell="{ record }">
              <a-link class="article-link" @click="openArticle(record)">{{ record.title }}</a-link>
            </template>
          </a-table-column>
          <a-table-column title="任务归属" data-index="taskBelong" />
          <a-table-column title="发布次数" data-index="publishCount" width="100" />
          <a-table-column title="创建时间" data-index="createdAt" width="170" />
          <a-table-column title="创造人" data-index="creator" width="160" />
          <a-table-column title="操作" width="80">
            <template #cell="{ record }">
              <a-button type="text" size="small" class="action-text" @click="openArticle(record)">
                <icon-eye />
              </a-button>
            </template>
          </a-table-column>
        </template>
      </a-table>
    </a-card>

    <!-- 执行日志 -->
    <h3 class="section-title">执行日志</h3>
    <a-card class="content-card" :bordered="false">
      <a-table :data="task?.logs || []" :loading="loading" :pagination="false" row-key="id" class="content-table">
        <template #columns>
          <a-table-column title="序号" width="70">
            <template #cell="{ rowIndex }">{{ rowIndex + 1 }}</template>
          </a-table-column>
          <a-table-column title="文章标题" data-index="title" />
          <a-table-column title="生成结果" width="120">
            <template #cell="{ record }">
              <span class="status-badge" :class="record.status === 'success' ? 'status-success' : 'status-warning'">
                {{ record.status === 'success' ? '成功' : '兜底生成' }}
              </span>
            </template>
          </a-table-column>
          <a-table-column title="耗时(ms)" data-index="durationMs" width="110" />
          <a-table-column title="失败原因" data-index="error" />
          <a-table-column title="生成时间" data-index="createdAt" width="170" />
        </template>
      </a-table>
    </a-card>
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { IconSearch, IconEye } from '@arco-design/web-vue/es/icon'
import { Message } from '@arco-design/web-vue'
import api from '@/api/index.js'

const route = useRoute()
const router = useRouter()

const loading = ref(false)
const acting = ref(false)
const task = ref(null)
const currentCompany = localStorage.getItem('geo_company') || localStorage.getItem('geo_name') || '-'
const filters = ref({
  title: '',
  dateRange: []
})

function formatDate(d) {
  if (!d) return ''
  const date = new Date(d)
  const p = (n) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())}`
}

function statusClass(s) {
  const map = {
    0: 'status-info',
    1: 'status-warning',
    2: 'status-success',
    3: 'status-error',
    4: 'status-muted'
  }
  return map[s] ?? 'status-info'
}

const imageAlbumsText = computed(() => {
  if (!task.value) return ''
  const albums = task.value.imageAlbums || []
  if (!albums.length) return ''
  return albums.map((name, idx) => `${idx + 1}. ${name}`).join('  ')
})

const filteredArticles = computed(() => {
  if (!task.value || !task.value.articles) return []
  let list = task.value.articles.map((a) => ({
    ...a,
    creator: a.creator || task.value.creator || currentCompany,
    taskBelong: task.value.taskName || task.value.keywordGroup || '-'
  }))
  if (filters.value.title) {
    const kw = filters.value.title.toLowerCase()
    list = list.filter((a) => (a.title || '').toLowerCase().includes(kw))
  }
  if (filters.value.dateRange && filters.value.dateRange.length === 2) {
    const start = formatDate(filters.value.dateRange[0])
    const end = formatDate(filters.value.dateRange[1])
    list = list.filter((a) => {
      const t = a.createdAt || ''
      if (start && t < start) return false
      if (end && t > end + ' 23:59:59') return false
      return true
    })
  }
  return list
})

async function loadDetail() {
  const id = route.query.id
  if (!id) {
    Message.error('缺少任务ID')
    return
  }
  loading.value = true
  try {
    task.value = await api.articleBatchTask(Number(id))
  } catch (e) {
    Message.error(e.message || '加载任务详情失败')
  } finally {
    loading.value = false
  }
}

async function startTask() {
  acting.value = true
  try {
    await api.startArticleBatchTask(task.value.id)
    Message.success('任务已启动')
    await loadDetail()
  } catch (e) {
    Message.error(e.message || '启动失败')
  } finally {
    acting.value = false
  }
}

async function pauseTask() {
  acting.value = true
  try {
    await api.pauseArticleBatchTask(task.value.id)
    Message.success('任务已暂停')
    await loadDetail()
  } catch (e) {
    Message.error(e.message || '暂停失败')
  } finally {
    acting.value = false
  }
}

function openArticle(record) {
  router.push(`/content/articles/detail?id=${record.id}`)
}

onMounted(loadDetail)
</script>

<style scoped>
.header-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.task-card {
  margin-bottom: 20px;
}
.task-overview {
  padding: 8px 4px;
}
.overview-row {
  display: flex;
  flex-wrap: wrap;
  gap: 24px;
  margin-bottom: 18px;
}
.overview-row:last-child {
  margin-bottom: 0;
}
.overview-col {
  flex: 1 1 45%;
  min-width: 300px;
  display: flex;
  gap: 40px;
}
.info-item {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  line-height: 22px;
}
.knowledge-item {
  align-items: flex-start;
}
.knowledge-item .info-value {
  line-height: 22px;
}
.info-label {
  color: var(--text-3);
  font-size: 13px;
  white-space: nowrap;
  flex-shrink: 0;
}
.info-value {
  color: var(--text);
  font-size: 14px;
  word-break: break-all;
}
.cron-text {
  margin-left: 8px;
  color: var(--brand-cyan);
  font-family: monospace;
}
.error-text {
  color: #f87171;
}
.section-title {
  margin: 0 0 14px;
  font-size: 18px;
  font-weight: 600;
  color: var(--text);
}
.filter-bar {
  display: flex;
  justify-content: flex-start;
  align-items: center;
  padding: 16px 20px 12px;
  border-bottom: 1px solid var(--divider);
  flex-wrap: wrap;
  gap: 12px;
}
.content-table :deep(.arco-table-cell) {
  padding: 14px 16px;
}
.action-text {
  color: var(--brand-cyan);
  padding: 0 4px;
}
.action-text:hover {
  color: var(--brand-cyan);
  background: rgba(34, 211, 238, 0.1);
}
.article-link {
  color: var(--brand-cyan);
  cursor: pointer;
}
.article-link:hover {
  color: #67e8f9;
}
</style>
