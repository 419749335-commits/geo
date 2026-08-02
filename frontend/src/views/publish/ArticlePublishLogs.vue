<template>
  <div class="page-container">
    <div class="page-header">
      <div>
        <h2>文章发布日志</h2>
        <div class="sub">文章每次发布的执行明细与结果</div>
      </div>
    </div>

    <a-card class="content-card" :bordered="false">
      <div class="toolbar">
        <a-space>
          <a-button type="primary" class="primary-gradient" @click="openCreate">
            <template #icon><icon-plus /></template>
            记录日志
          </a-button>
        </a-space>
        <a-input
          v-model="search"
          placeholder="搜索日志标题"
          allow-clear
          class="search-input"
          style="width: 240px"
        >
          <template #prefix><icon-search /></template>
        </a-input>
      </div>

      <a-table :data="filtered" :loading="loading" :pagination="false" row-key="id" class="content-table">
        <template #columns>
          <a-table-column title="标题" data-index="title" />
          <a-table-column title="渠道" data-index="channel" width="160" />
          <a-table-column title="结果" data-index="status" width="120">
            <template #cell="{ record }">
              <span class="status-badge" :class="statusClass(record.status)">{{ record.status }}</span>
            </template>
          </a-table-column>
          <a-table-column title="说明" data-index="message" ellipsis />
          <a-table-column title="操作" width="120">
            <template #cell="{ record }">
              <a-button type="text" size="small" class="action-danger" @click="remove(record)">删除</a-button>
            </template>
          </a-table-column>
        </template>
      </a-table>
    </a-card>

    <a-modal
      v-model:visible="modalVisible"
      title="记录日志"
      @ok="submit"
      @cancel="modalVisible = false"
      :confirm-loading="submitting"
    >
      <a-form :model="form" layout="vertical">
        <a-form-item label="日志标题" required>
          <a-input v-model="form.title" placeholder="请输入日志标题" allow-clear />
        </a-form-item>
        <a-form-item label="渠道">
          <a-input v-model="form.channel" placeholder="发布渠道" allow-clear />
        </a-form-item>
        <a-form-item label="结果">
          <a-select v-model="form.status">
            <a-option value="成功">成功</a-option>
            <a-option value="失败">失败</a-option>
          </a-select>
        </a-form-item>
        <a-form-item label="说明">
          <a-textarea v-model="form.message" placeholder="执行说明" :auto-size="{ minRows: 3, maxRows: 6 }" allow-clear />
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

const loading = ref(false)
const all = ref([])
const search = ref('')

const filtered = computed(() => {
  if (!search.value) return all.value
  const kw = search.value.toLowerCase()
  return all.value.filter((v) => (v.title || '').toLowerCase().includes(kw))
})

function statusClass(s) {
  if (s === '成功') return 'status-success'
  if (s === '失败') return 'status-error'
  return 'status-info'
}

onMounted(async () => {
  loading.value = true
  try {
    all.value = await api.publishLogs('?kind=article')
  } finally {
    loading.value = false
  }
})

const modalVisible = ref(false)
const submitting = ref(false)
const form = ref({ title: '', channel: '', status: '成功', message: '' })

function openCreate() {
  form.value = { title: '', channel: '', status: '成功', message: '' }
  modalVisible.value = true
}

async function submit() {
  if (!form.value.title) {
    Message.error('日志标题必填')
    return
  }
  submitting.value = true
  try {
    await api.createPublishLog({ ...form.value, kind: 'article' })
    Message.success('已记录')
    modalVisible.value = false
    all.value = await api.publishLogs('?kind=article')
  } catch (e) {
    Message.error(e.message || '操作失败')
  } finally {
    submitting.value = false
  }
}

async function remove(record) {
  try {
    await api.deletePublishLog(record.id)
    Message.success('已删除')
    all.value = await api.publishLogs('?kind=article')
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
.action-danger { color: #f76560; padding: 0 4px; }
.action-danger:hover { color: #f76560; background: rgba(247, 101, 96, 0.1); }
</style>
