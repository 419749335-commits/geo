<template>
  <div class="page-container">
    <div class="page-header">
      <div>
        <h2>文章发布任务</h2>
        <div class="sub">管理待发布 / 发布中的文章任务，支持手动执行</div>
      </div>
    </div>

    <a-card class="content-card" :bordered="false">
      <div class="toolbar">
        <a-space>
          <a-button type="primary" class="primary-gradient" @click="openCreate">
            <template #icon><icon-plus /></template>
            新建任务
          </a-button>
        </a-space>
        <a-input
          v-model="search"
          placeholder="搜索任务名称"
          allow-clear
          class="search-input"
          style="width: 240px"
        >
          <template #prefix><icon-search /></template>
        </a-input>
      </div>

      <a-table :data="filtered" :loading="loading" :pagination="false" row-key="id" class="content-table">
        <template #columns>
          <a-table-column title="任务名称" data-index="title" />
          <a-table-column title="发布渠道" data-index="channel" />
          <a-table-column title="状态" data-index="status" width="130">
            <template #cell="{ record }">
              <span class="status-badge" :class="statusClass(record.status)">{{ record.status }}</span>
            </template>
          </a-table-column>
          <a-table-column title="创建人" data-index="creator" width="120" />
          <a-table-column title="操作" width="200">
            <template #cell="{ record }">
              <a-space>
                <a-button type="text" size="small" class="action-text" @click="runTask(record)">执行</a-button>
                <a-button type="text" size="small" class="action-text" @click="openEdit(record)">编辑</a-button>
                <a-button type="text" size="small" class="action-danger" @click="remove(record)">删除</a-button>
              </a-space>
            </template>
          </a-table-column>
        </template>
      </a-table>
    </a-card>

    <a-modal
      v-model:visible="modalVisible"
      :title="editingId ? '编辑任务' : '新建任务'"
      @ok="submit"
      @cancel="modalVisible = false"
      :confirm-loading="submitting"
    >
      <a-form :model="form" layout="vertical">
        <a-form-item label="任务名称" required>
          <a-input v-model="form.title" placeholder="请输入任务名称" allow-clear />
        </a-form-item>
        <a-form-item label="发布渠道">
          <a-input v-model="form.channel" placeholder="如：官网 / 知乎 / 微信公众号" allow-clear />
        </a-form-item>
        <a-form-item label="状态">
          <a-select v-model="form.status">
            <a-option v-for="s in statusOptions" :key="s" :value="s">{{ s }}</a-option>
          </a-select>
        </a-form-item>
        <a-form-item label="创建人">
          <a-input v-model="form.creator" placeholder="创建人" allow-clear />
        </a-form-item>
      </a-form>
    </a-modal>
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { IconPlus, IconSearch } from '@arco-design/web-vue/es/icon'
import { Message } from '@arco-design/web-vue'
import api from '@/api/index.js'

const statusOptions = ['待发布', '发布中', '已发布', '发布失败']

const loading = ref(false)
const all = ref([])
const search = ref('')

const filtered = computed(() => {
  if (!search.value) return all.value
  const kw = search.value.toLowerCase()
  return all.value.filter((v) => (v.title || '').toLowerCase().includes(kw))
})

function statusClass(s) {
  const map = {
    已发布: 'status-success',
    发布中: 'status-warning',
    待发布: 'status-info',
    发布失败: 'status-error'
  }
  return map[s] || 'status-info'
}

onMounted(async () => {
  loading.value = true
  try {
    all.value = await api.publishTasks('?kind=article')
  } finally {
    loading.value = false
  }
})

const modalVisible = ref(false)
const submitting = ref(false)
const editingId = ref(null)
const form = ref({ title: '', channel: '', status: '待发布', creator: '系统' })

function openCreate() {
  editingId.value = null
  form.value = { title: '', channel: '', status: '待发布', creator: '系统' }
  modalVisible.value = true
}

function openEdit(record) {
  editingId.value = record.id
  form.value = {
    title: record.title,
    channel: record.channel || '',
    status: record.status || '待发布',
    creator: record.creator || '系统'
  }
  modalVisible.value = true
}

async function submit() {
  if (!form.value.title) {
    Message.error('任务名称必填')
    return
  }
  submitting.value = true
  try {
    const payload = { ...form.value, kind: 'article' }
    if (editingId.value) {
      await api.updatePublishTask(editingId.value, payload)
      Message.success('已更新')
    } else {
      await api.createPublishTask(payload)
      Message.success('已创建')
    }
    modalVisible.value = false
    all.value = await api.publishTasks('?kind=article')
  } catch (e) {
    Message.error(e.message || '操作失败')
  } finally {
    submitting.value = false
  }
}

async function runTask(record) {
  try {
    await api.updatePublishTask(record.id, { status: '已发布' })
    Message.success('任务已执行')
    all.value = await api.publishTasks('?kind=article')
  } catch (e) {
    Message.error(e.message || '执行失败')
  }
}

async function remove(record) {
  try {
    await api.deletePublishTask(record.id)
    Message.success('已删除')
    all.value = await api.publishTasks('?kind=article')
  } catch (e) {
    Message.error(e.message || '删除失败')
  }
}
</script>

<style scoped>
.content-card { overflow: hidden; }
.toolbar {
  display: flex; justify-content: space-between; align-items: center;
  padding: 16px 20px 12px; border-bottom: 1px solid var(--divider);
}
.content-table :deep(.arco-table-cell) { padding: 14px 16px; }
.action-text { color: var(--text-3); padding: 0 4px; }
.action-text:hover { color: var(--brand-cyan); background: transparent; }
.action-danger { color: #f76560; padding: 0 4px; }
.action-danger:hover { color: #f76560; background: rgba(247, 101, 96, 0.1); }
</style>
