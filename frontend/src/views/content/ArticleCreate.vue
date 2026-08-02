<template>
  <div class="page-container">
    <div class="page-header">
      <div>
        <h2>文章创作</h2>
        <div class="sub">基于已训练关键词生成文章，支持 9 状态生命周期流转</div>
      </div>
    </div>

    <a-card class="content-card" :bordered="false">
      <div class="toolbar">
        <a-space>
          <a-button type="primary" class="primary-gradient" @click="$router.push('/content/articles/create-form')">
            <template #icon><icon-plus /></template>
            新增文章
          </a-button>
          <template v-if="confirmMode">
            <a-button
              type="primary"
              class="primary-gradient"
              :disabled="selectedIds.length === 0"
              @click="confirmSelected"
            >
              确认 ({{ selectedIds.length }})
            </a-button>
            <a-button @click="cancelConfirmMode">取消</a-button>
          </template>
          <template v-else>
            <a-button @click="enterConfirmMode">批量确认</a-button>
            <a-button>批量删除</a-button>
          </template>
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
          <a-table-column v-if="confirmMode" title="#" width="56">
            <template #cell="{ record }">
              <a-checkbox
                :model-value="selectedIds.includes(record.id)"
                :disabled="record.status !== '待确认'"
                @change="(checked) => toggleSelect(record.id, checked)"
              />
            </template>
          </a-table-column>
          <a-table-column title="标题" data-index="title">
            <template #cell="{ record }">
              <span class="title-link" @click="goDetail(record)">{{ record.title }}</span>
            </template>
          </a-table-column>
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
          <a-table-column v-if="!confirmMode" title="操作" width="160">
            <template #cell="{ record }">
              <a-space>
                <a-button type="text" size="small" class="action-text" @click="openEdit(record)">编辑</a-button>
                <a-button type="text" size="small" class="action-text" @click="openPublish(record)">发布</a-button>
                <a-button type="text" size="small" class="action-danger" @click="remove(record)">删除</a-button>
              </a-space>
            </template>
          </a-table-column>
        </template>
      </a-table>
    </a-card>

    <a-modal
      v-model:visible="publishModalVisible"
      title="选择发布渠道"
      @ok="doPublish"
      @cancel="publishModalVisible = false"
      :confirm-loading="publishing"
    >
      <div v-if="publishChannels.length === 0" class="empty-tip">
        暂无已授权的发布渠道，请先到「立身份 → 媒体渠道」绑定平台账号。
      </div>
      <a-checkbox-group
        v-else
        v-model="selectedChannelIds"
        direction="vertical"
        class="channel-group"
      >
        <a-checkbox v-for="ch in publishChannels" :key="ch.id" :value="ch.id">
          <span class="channel-platform">{{ ch.platform }}</span>
          <span class="channel-name">{{ ch.accountName }}</span>
          <span v-if="ch.remark" class="channel-remark">({{ ch.remark }})</span>
        </a-checkbox>
      </a-checkbox-group>
    </a-modal>
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { IconPlus, IconSearch } from '@arco-design/web-vue/es/icon'
import { Message, Modal } from '@arco-design/web-vue'
import api from '@/api/index.js'

const router = useRouter()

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
    const kw = search.value.toLowerCase()
    list = list.filter((a) => (a.title || '').toLowerCase().includes(kw))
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

function openEdit(record) {
  router.push(`/content/articles/create-form?id=${record.id}`)
}

async function remove(record) {
  try {
    await api.deleteArticle(record.id)
    Message.success('已删除')
    all.value = await api.articles()
    tabs.forEach((t) => (t.count = countOf(t)))
  } catch (e) {
    Message.error(e.message || '删除失败')
  }
}

// 批量确认
const confirmMode = ref(false)
const selectedIds = ref([])

function enterConfirmMode() {
  confirmMode.value = true
  selectedIds.value = []
}
function cancelConfirmMode() {
  confirmMode.value = false
  selectedIds.value = []
}
function toggleSelect(id, checked) {
  if (checked) {
    if (!selectedIds.value.includes(id)) selectedIds.value.push(id)
  } else {
    selectedIds.value = selectedIds.value.filter((x) => x !== id)
  }
}
function goDetail(record) {
  router.push(`/content/articles/detail?id=${record.id}`)
}
async function confirmSelected() {
  if (selectedIds.value.length === 0) return
  Modal.confirm({
    title: '确认批量确认',
    content: `已选择 ${selectedIds.value.length} 篇待确认文章，确认后将变为「已确认」状态。`,
    async onOk() {
      try {
        await api.batchConfirmArticles(selectedIds.value)
        Message.success('批量确认成功')
        confirmMode.value = false
        selectedIds.value = []
        all.value = await api.articles()
        tabs.forEach((t) => (t.count = countOf(t)))
      } catch (e) {
        Message.error(e.message || '批量确认失败')
      }
    }
  })
}

// 发布
const publishModalVisible = ref(false)
const publishing = ref(false)
const currentPublishRecord = ref(null)
const publishChannels = ref([])
const selectedChannelIds = ref([])

async function openPublish(record) {
  currentPublishRecord.value = record
  selectedChannelIds.value = []
  publishModalVisible.value = true
  try {
    const res = await api.mediaAccounts()
    publishChannels.value = (res.list || []).filter((a) => a.authStatus === 'authorized')
    if (publishChannels.value.length === 0) publishChannels.value = res.list || []
  } catch (e) {
    Message.error(e.message || '加载渠道失败')
  }
}

async function doPublish() {
  if (!currentPublishRecord.value) return
  if (selectedChannelIds.value.length === 0) {
    Message.error('请选择至少一个发布渠道')
    return
  }
  publishing.value = true
  try {
    const res = await api.publishArticle(currentPublishRecord.value.id, selectedChannelIds.value)
    const results = res.results || []
    const okList = results.filter((r) => r.ok)
    const failList = results.filter((r) => !r.ok)
    const simulatedList = okList.filter((r) => r.simulated)

    let msg = `成功 ${okList.length} 个渠道`
    if (simulatedList.length > 0) {
      msg += `（其中 ${simulatedList.length} 个为模拟发布，平台真实 API 未接入）`
    }
    if (failList.length > 0) {
      msg += `，失败 ${failList.length} 个`
    }

    if (failList.length === 0) {
      Message.success(msg)
    } else if (okList.length === 0) {
      Message.error(msg)
    } else {
      Message.warning(msg)
    }

    publishModalVisible.value = false
    all.value = await api.articles()
    tabs.forEach((t) => (t.count = countOf(t)))
  } catch (e) {
    Message.error(e.message || '发布失败')
  } finally {
    publishing.value = false
  }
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
.action-danger {
  color: #f76560;
  padding: 0 4px;
}
.action-danger:hover {
  color: #f76560;
  background: rgba(247, 101, 96, 0.1);
}
.title-link {
  color: var(--brand-cyan);
  cursor: pointer;
}
.title-link:hover {
  text-decoration: underline;
}
.empty-tip {
  color: var(--text-3);
  text-align: center;
  padding: 24px 0;
}
.channel-group {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 8px 0;
}
.channel-platform {
  display: inline-block;
  min-width: 88px;
  font-weight: 600;
  color: var(--brand-cyan);
}
.channel-name {
  color: var(--text);
}
.channel-remark {
  color: var(--text-3);
  margin-left: 4px;
}
</style>
