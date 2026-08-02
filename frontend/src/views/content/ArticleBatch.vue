<template>
  <div class="page-container">
    <div class="page-header">
      <div>
        <h2>批量创作</h2>
        <div class="sub">按关键词词组批量生成文章草稿，支持异步调度、断点续跑与定时循环</div>
      </div>
    </div>

    <a-card class="content-card" :bordered="false">
      <div class="filter-bar">
        <a-space :size="12" wrap>
          <a-input
            v-model="filters.taskName"
            placeholder="输入任务名称"
            allow-clear
            style="width: 200px"
          />
          <a-select
            v-model="filters.keyword"
            placeholder="请选择关键词"
            allow-clear
            style="width: 200px"
          >
            <a-option v-for="g in groups" :key="g.id" :value="g.name">{{ g.name }}</a-option>
          </a-select>
          <a-select
            v-model="filters.status"
            placeholder="任务状态"
            allow-clear
            style="width: 150px"
          >
            <a-option v-for="s in statusFilterOptions" :key="s.value" :value="s.value">{{ s.label }}</a-option>
          </a-select>
          <a-range-picker
            v-model="filters.dateRange"
            style="width: 280px"
            placeholder="['开始日期', '结束日期']"
          />
        </a-space>
        <a-button type="primary" class="primary-gradient" @click="openCreate">
          <template #icon><icon-plus /></template>
          新建任务
        </a-button>
      </div>

      <a-table :data="filtered" :loading="loading" :pagination="false" row-key="id" class="content-table">
        <template #columns>
          <a-table-column title="任务编号" data-index="taskId" width="110" />
          <a-table-column title="任务名称" data-index="taskName" />
          <a-table-column title="任务类型" data-index="taskType" width="110" />
          <a-table-column title="发布方式" data-index="publishMethod" width="110" />
          <a-table-column title="引用词组" data-index="keywordGroup" />
          <a-table-column title="进度" width="120">
            <template #cell="{ record }">
              <span class="progress-text">{{ record.generatedCount || 0 }}/{{ record.articleCount || 0 }}</span>
            </template>
          </a-table-column>
          <a-table-column title="状态" data-index="task_status" width="120">
            <template #cell="{ record }">
              <span class="status-badge" :class="statusClass(record.task_status)">{{ record.status }}</span>
            </template>
          </a-table-column>
          <a-table-column title="操作" width="240">
            <template #cell="{ record }">
              <a-space>
                <a-button
                  v-if="record.task_status === 0 || record.task_status === 4"
                  type="text"
                  size="small"
                  class="action-text"
                  @click="startTask(record)"
                >启动</a-button>
                <a-button
                  v-if="record.task_status === 1"
                  type="text"
                  size="small"
                  class="action-warn"
                  @click="pauseTask(record)"
                >暂停</a-button>
                <a-button type="text" size="small" class="action-text" @click="openDetail(record)">详情</a-button>
                <a-button type="text" size="small" class="action-text" @click="cloneTask(record)">复制</a-button>
                <a-button type="text" size="small" class="action-danger" @click="remove(record)">删除</a-button>
              </a-space>
            </template>
          </a-table-column>
        </template>
      </a-table>
    </a-card>

    <!-- 新建任务 -->
    <a-modal
      v-model:visible="createVisible"
      title="新建批量任务"
      @ok="submitCreate"
      @cancel="createVisible = false"
      :confirm-loading="submitting"
      width="900px"
      :align-center="false"
    >
      <a-form :model="form" layout="vertical">
        <a-grid :cols="2" :col-gap="24">
          <a-grid-item>
            <a-form-item label="任务名称" required>
              <a-input v-model="form.taskName" placeholder="请输入任务名称" allow-clear :max-length="30" show-word-limit />
            </a-form-item>

            <a-form-item label="发布方式" required>
              <a-select v-model="form.publishMethod" placeholder="请选择发布方式" allow-clear>
                <a-option value="媒体发布">媒体发布</a-option>
                <a-option value="平台发布">平台发布</a-option>
              </a-select>
            </a-form-item>

            <a-form-item label="是否使用时效" required>
              <a-select v-model="form.useTimeliness" placeholder="请选择" allow-clear>
                <a-option :value="true">是</a-option>
                <a-option :value="false">否</a-option>
              </a-select>
            </a-form-item>

            <a-form-item label="营销目标">
              <a-select
                v-model="form.conversionGoals"
                placeholder="请选择营销目标"
                multiple
                allow-clear
                :max-tag-count="3"
              >
                <a-option v-for="g in marketingGoals" :key="g.id" :value="g.name">{{ g.name }}</a-option>
              </a-select>
            </a-form-item>

            <a-form-item label="企业知识库">
              <a-select
                v-model="form.knowledges"
                placeholder="请选择知识库"
                multiple
                allow-clear
                :max-tag-count="12"
                class="tall-select"
              >
                <a-option v-for="k in knowledges" :key="k.id" :value="k.name">{{ k.name }}</a-option>
              </a-select>
            </a-form-item>

            <a-form-item label="AI大模型选择" required>
              <a-select v-model="form.modelId" placeholder="请选择大模型" allow-clear>
                <a-option v-for="m in models" :key="m.id" :value="m.id">{{ m.name }}</a-option>
              </a-select>
            </a-form-item>

            <a-form-item label="保存后" required>
              <a-select v-model="form.useValid" placeholder="请选择" allow-clear>
                <a-option :value="0">立即执行</a-option>
                <a-option :value="1">等待触发</a-option>
              </a-select>
              <div class="form-hint">立即执行：保存后系统自动调度生成；等待触发：仅落库，需手动启动或定时触发</div>
            </a-form-item>
          </a-grid-item>

          <a-grid-item>
            <a-form-item label="引用关键词组" required>
              <a-select v-model="form.keywordGroupId" placeholder="请选择类型" allow-clear>
                <a-option v-for="g in groups" :key="g.id" :value="g.id">{{ g.name }}</a-option>
              </a-select>
            </a-form-item>

            <a-form-item label="文章提示词" required>
              <a-select
                v-model="form.prompts"
                placeholder="请选择文章提示词"
                multiple
                allow-clear
                :max-tag-count="2"
              >
                <a-option v-for="t in filteredTemplates" :key="t.id" :value="t.title">{{ t.title }}</a-option>
              </a-select>
            </a-form-item>

            <a-form-item label="是否标题优化" required>
              <a-select v-model="form.titleOptimize" placeholder="请选择" allow-clear>
                <a-option :value="true">是</a-option>
                <a-option :value="false">否</a-option>
              </a-select>
            </a-form-item>

            <a-form-item label="引用图片">
              <a-select
                v-model="form.imageAlbumIds"
                placeholder="选择图片库"
                multiple
                allow-clear
                :max-tag-count="2"
              >
                <a-option v-for="album in imageAlbums" :key="album.id" :value="album.id">{{ album.name }}</a-option>
              </a-select>
            </a-form-item>

            <a-form-item label="生成文章数" required>
              <a-input-number v-model="form.articleCount" :min="1" :max="200" style="width: 100%">
                <template #append>篇</template>
              </a-input-number>
              <div class="form-hint">请输入1-200以内的数字</div>
            </a-form-item>

            <a-form-item label="定时循环">
              <a-select v-model="form.isCycleTask" placeholder="请选择" allow-clear>
                <a-option :value="0">关闭</a-option>
                <a-option :value="1">开启</a-option>
              </a-select>
            </a-form-item>

            <a-form-item v-if="form.isCycleTask === 1" label="循环 Cron 表达式">
              <a-input v-model="form.cycleCron" placeholder="如：0 */1 * * *（每分钟）" allow-clear />
              <div class="form-hint">标准 5 段 cron：分 时 日 月 周，* 通配</div>
            </a-form-item>
          </a-grid-item>
        </a-grid>
      </a-form>
    </a-modal>
  </div>
</template>

<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { IconPlus } from '@arco-design/web-vue/es/icon'
import { Message } from '@arco-design/web-vue'
import api from '@/api/index.js'

const router = useRouter()

const statusFilterOptions = [
  { label: '待启动', value: 0 },
  { label: '执行中', value: 1 },
  { label: '执行完成', value: 2 },
  { label: '执行失败', value: 3 },
  { label: '暂停', value: 4 }
]

const loading = ref(false)
const all = ref([])
const groups = ref([])
const marketingGoals = ref([])
const knowledges = ref([])
const models = ref([])
const templates = ref([])
const imageAlbums = ref([])

const filters = ref({
  taskName: '',
  keyword: '',
  status: '',
  dateRange: []
})

function formatDate(d) {
  if (!d) return ''
  const date = new Date(d)
  const p = (n) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())}`
}

function defaultTaskName() {
  const d = new Date()
  const p = (n) => String(n).padStart(2, '0')
  return `任务-${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`
}

const filtered = computed(() => {
  let list = all.value
  if (filters.value.taskName) {
    const kw = filters.value.taskName.toLowerCase()
    list = list.filter((r) => (r.taskName || '').toLowerCase().includes(kw))
  }
  if (filters.value.keyword) {
    list = list.filter((r) => r.keywordGroup === filters.value.keyword)
  }
  if (filters.value.status !== '' && filters.value.status !== null && filters.value.status !== undefined) {
    list = list.filter((r) => r.task_status === Number(filters.value.status))
  }
  if (filters.value.dateRange && filters.value.dateRange.length === 2) {
    const start = formatDate(filters.value.dateRange[0])
    const end = formatDate(filters.value.dateRange[1])
    list = list.filter((r) => {
      const t = r.createdAt || ''
      if (start && t < start) return false
      if (end && t > end + ' 23:59:59') return false
      return true
    })
  }
  return list
})

const filteredTemplates = computed(() => {
  const lib = form.value.publishMethod === '媒体发布' ? '媒体发布指令' : '平台发布指令'
  return templates.value.filter((t) => t.library === lib)
})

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

async function loadData() {
  loading.value = true
  try {
    const [tasks, groupList, goalList, knowledgeList, modelList, templateList, albumList] = await Promise.all([
      api.articleBatchTasks(),
      api.keywordGroups(),
      api.marketingGoals('active').catch(() => []),
      api.knowledges('all').catch(() => []),
      api.models().catch(() => []),
      api.articleTemplates().catch(() => []),
      api.imageAlbums().catch(() => [])
    ])
    all.value = tasks
    groups.value = groupList
    marketingGoals.value = goalList
    knowledges.value = knowledgeList
    models.value = (modelList || []).filter((m) => m.enabled !== false)
    templates.value = templateList
    imageAlbums.value = albumList
  } catch (e) {
    Message.error(e.message || '加载失败')
  } finally {
    loading.value = false
  }
}

onMounted(loadData)

// 新建任务
const createVisible = ref(false)
const submitting = ref(false)
const form = ref({
  taskName: '',
  publishMethod: '平台发布',
  useTimeliness: true,
  titleOptimize: true,
  conversionGoals: [],
  knowledges: [],
  modelId: null,
  keywordGroupId: null,
  prompts: [],
  imageAlbumIds: [],
  articleCount: 5,
  useValid: 0,
  isCycleTask: 0,
  cycleCron: ''
})

watch(() => form.value.publishMethod, () => {
  form.value.prompts = []
})

function openCreate() {
  form.value = {
    taskName: defaultTaskName(),
    publishMethod: '平台发布',
    useTimeliness: true,
    titleOptimize: true,
    conversionGoals: marketingGoals.value.map((g) => g.name),
    knowledges: knowledges.value.map((k) => k.name),
    modelId: models.value.length ? models.value[0].id : null,
    keywordGroupId: null,
    prompts: [],
    imageAlbumIds: [],
    articleCount: 5,
    useValid: 0,
    isCycleTask: 0,
    cycleCron: ''
  }
  createVisible.value = true
}

async function submitCreate() {
  if (!form.value.taskName) {
    Message.error('任务名称必填')
    return
  }
  if (!form.value.keywordGroupId) {
    Message.error('请选择引用关键词组')
    return
  }
  if (!form.value.modelId) {
    Message.error('请选择AI大模型')
    return
  }
  if (!form.value.prompts || !form.value.prompts.length) {
    Message.error('请选择文章提示词')
    return
  }
  const count = Number(form.value.articleCount)
  if (Number.isNaN(count) || count < 1 || count > 200) {
    Message.error('生成文章数需为 1~200')
    return
  }
  if (form.value.isCycleTask === 1 && !form.value.cycleCron) {
    Message.error('开启定时循环需填写 Cron 表达式')
    return
  }

  const group = groups.value.find((g) => g.id === form.value.keywordGroupId)
  const model = models.value.find((m) => m.id === form.value.modelId)
  const selectedAlbums = imageAlbums.value.filter((a) => form.value.imageAlbumIds.includes(a.id))

  submitting.value = true
  try {
    await api.createArticleBatchTask({
      taskName: form.value.taskName,
      publishMethod: form.value.publishMethod,
      useTimeliness: form.value.useTimeliness,
      titleOptimize: form.value.titleOptimize,
      conversionGoals: form.value.conversionGoals,
      knowledges: form.value.knowledges,
      modelId: form.value.modelId,
      modelName: model ? model.name : '',
      keywordGroupId: form.value.keywordGroupId,
      keywordGroup: group ? group.name : '',
      prompts: form.value.prompts,
      imageAlbumIds: form.value.imageAlbumIds,
      imageAlbums: selectedAlbums.map((a) => a.name),
      articleCount: count,
      useValid: Number(form.value.useValid),
      isCycleTask: Number(form.value.isCycleTask),
      cycleCron: form.value.cycleCron
    })
    Message.success('任务已保存')
    createVisible.value = false
    await loadData()
  } catch (e) {
    Message.error(e.message || '创建失败')
  } finally {
    submitting.value = false
  }
}

async function startTask(record) {
  try {
    await api.startArticleBatchTask(record.id)
    Message.success('任务已启动')
    await loadData()
  } catch (e) {
    Message.error(e.message || '启动失败')
  }
}

async function pauseTask(record) {
  try {
    await api.pauseArticleBatchTask(record.id)
    Message.success('任务已暂停')
    await loadData()
  } catch (e) {
    Message.error(e.message || '暂停失败')
  }
}

async function cloneTask(record) {
  try {
    await api.cloneArticleBatchTask(record.id)
    Message.success('已复制任务')
    await loadData()
  } catch (e) {
    Message.error(e.message || '复制失败')
  }
}

async function remove(record) {
  try {
    await api.deleteArticleBatchTask(record.id)
    Message.success('已删除')
    await loadData()
  } catch (e) {
    Message.error(e.message || '删除失败')
  }
}

function openDetail(record) {
  router.push(`/content/articles/batch/detail?id=${record.id}`)
}
</script>

<style scoped>
.content-card {
  overflow: hidden;
}
.filter-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16px 20px 12px;
  border-bottom: 1px solid var(--divider);
  flex-wrap: wrap;
  gap: 12px;
}
.content-table :deep(.arco-table-cell) {
  padding: 14px 16px;
}
.progress-text {
  color: var(--brand-cyan);
  font-weight: 600;
}
.action-text {
  color: var(--text-3);
  padding: 0 4px;
}
.action-text:hover {
  color: var(--brand-cyan);
  background: transparent;
}
.action-warn {
  color: var(--brand-orange);
  padding: 0 4px;
}
.action-warn:hover {
  color: var(--brand-orange);
  background: rgba(251, 146, 60, 0.1);
}
.action-danger {
  color: #f76560;
  padding: 0 4px;
}
.action-danger:hover {
  color: #f76560;
  background: rgba(247, 101, 96, 0.1);
}
.form-hint {
  color: var(--text-3);
  font-size: 12px;
  margin-top: 6px;
}
.tall-select :deep(.arco-select-view),
.tall-select :deep(.arco-select-view-inner) {
  min-height: 88px;
}
.tall-select :deep(.arco-select-view) {
  align-items: flex-start;
  padding-top: 6px;
  padding-bottom: 6px;
  overflow-y: auto;
}
.tall-select :deep(.arco-select-view-inner) {
  align-items: flex-start;
  flex-wrap: wrap;
  gap: 4px;
}
</style>
