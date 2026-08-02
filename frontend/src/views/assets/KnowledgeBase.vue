<template>
  <div class="page-container">
    <a-card class="assets-card" :bordered="false">
      <div class="page-header">
        <div class="page-title">企业知识库</div>
        <a-button type="primary" class="primary-gradient" @click="goCreate">
          <template #icon><icon-plus /></template>
          新增知识
        </a-button>
      </div>

      <a-tabs v-model:active-key="activeTab" type="rounded" class="knowledge-tabs" @change="onTabChange">
        <a-tab-pane key="active" title="已生效" />
        <a-tab-pane key="pending" title="待生效" />
      </a-tabs>

      <div v-if="activeTab === 'pending'" class="pending-notice">
        <div class="notice-icon">
          <icon-exclamation-circle />
        </div>
        <div class="notice-body">
          <div class="notice-title">审核说明</div>
          <div class="notice-content">
            您提交的新增或编辑知识操作，需经过总部风控系统审核。正常情况，工作人员将在工作日内2小时内完成审核。审核通过后相关内容方可生效。如有特殊情况，可联系客服协助审核。
          </div>
        </div>
      </div>

      <div class="toolbar">
        <a-input
          v-model="search"
          placeholder="请输入知识名称"
          allow-clear
          class="search-input"
          style="width: 260px"
        >
          <template #prefix>
            <icon-search />
          </template>
        </a-input>
      </div>

      <a-table
        :data="filteredList"
        :pagination="pagination"
        row-key="id"
        class="assets-table"
        @page-change="onPageChange"
        @page-size-change="onPageSizeChange"
      >
        <template #columns>
          <a-table-column title="知识ID" data-index="id" width="90" />
          <a-table-column title="知识名称" data-index="name" :width="activeTab === 'pending' ? 160 : 200">
            <template #cell="{ record }">
              <span class="name-cell" :title="record.name">{{ record.name }}</span>
            </template>
          </a-table-column>
          <a-table-column
            v-if="activeTab === 'pending'"
            title="原因ID"
            data-index="id"
            width="90"
          >
            <template #cell="{ record }">
              <span class="reason-id">{{ record.id }}</span>
            </template>
          </a-table-column>
          <a-table-column title="知识内容" data-index="content">
            <template #cell="{ record }">
              <span class="content-cell" :title="record.content">{{ record.content }}</span>
            </template>
          </a-table-column>
          <a-table-column title="知识类型" data-index="type" width="110">
            <template #cell="{ record }">
              <a-tag size="small" class="type-tag">{{ record.type }}</a-tag>
            </template>
          </a-table-column>
          <a-table-column
            :title="activeTab === 'pending' ? '提交时间' : '创建时间'"
            data-index="createdAt"
            width="170"
          />
          <a-table-column
            v-if="activeTab === 'active'"
            title="更新时间"
            data-index="updatedAt"
            width="170"
          />
          <a-table-column
            v-if="activeTab === 'pending'"
            title="对比前状态"
            data-index="compareStatus"
            width="110"
          >
            <template #cell="{ record }">
              <span class="compare-status">{{ record.compareStatus || '-' }}</span>
            </template>
          </a-table-column>
          <a-table-column title="操作" :width="activeTab === 'pending' ? 300 : 220">
            <template #cell="{ record }">
              <a-space>
                <a-button type="text" class="action-link" @click="goEdit(record)">编辑</a-button>
                <a-button type="text" class="action-link" @click="goDetail(record)">详情</a-button>
                <template v-if="activeTab === 'pending'">
                  <a-button type="text" class="action-link approve" @click="onApprove(record)">通过</a-button>
                  <a-button type="text" class="action-link danger" @click="onReject(record)">驳回</a-button>
                </template>
                <a-button type="text" class="action-link danger" @click="onDelete(record)">删除</a-button>
              </a-space>
            </template>
          </a-table-column>
        </template>
      </a-table>

      <a-modal
        v-model:visible="rejectModalVisible"
        title="驳回知识"
        :on-before-ok="confirmReject"
        @cancel="rejectModalVisible = false"
      >
        <p class="reject-tip">请填写驳回原因，提交后该知识将进入「已失效」状态。</p>
        <a-textarea
          v-model="rejectReason"
          placeholder="请输入驳回原因，如内容不完整、含敏感信息等"
          :auto-size="{ minRows: 3, maxRows: 6 }"
        />
      </a-modal>
    </a-card>
  </div>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { IconSearch, IconPlus, IconExclamationCircle } from '@arco-design/web-vue/es/icon'
import { Modal, Message } from '@arco-design/web-vue'
import api from '@/api/index.js'

const router = useRouter()
const list = ref([])
const search = ref('')
const activeTab = ref('active')
const rejectModalVisible = ref(false)
const rejectReason = ref('')
const rejectTarget = ref(null)

const pagination = reactive({
  total: 0,
  current: 1,
  pageSize: 10,
  showTotal: true,
  showJumper: true,
  showPageSize: true,
  pageSizeOptions: [10, 20, 50]
})

async function refresh() {
  try {
    const rows = await api.knowledges(activeTab.value)
    list.value = rows
    pagination.total = rows.length
    pagination.current = 1
  } catch (e) {
    Message.error(e.message || '加载失败')
  }
}

onMounted(refresh)

function onTabChange() {
  search.value = ''
  refresh()
}

function goCreate() {
  router.push('/assets/marketing/knowledge/edit')
}
function goEdit(record) {
  router.push(`/assets/marketing/knowledge/edit?id=${record.id}&mode=edit`)
}
function goDetail(record) {
  router.push(`/assets/marketing/knowledge/edit?id=${record.id}&mode=detail`)
}

async function onApprove(record) {
  try {
    await api.reviewKnowledge(record.id, { status: 'active' })
    Message.success(`知识「${record.name}」已通过审核，生效`)
    await refresh()
  } catch (e) {
    Message.error(e.message || '审核失败')
  }
}
function onReject(record) {
  rejectTarget.value = record
  rejectReason.value = ''
  rejectModalVisible.value = true
}
async function confirmReject() {
  if (!rejectTarget.value) return false
  try {
    await api.reviewKnowledge(rejectTarget.value.id, {
      status: 'rejected',
      reason: rejectReason.value || '审核不通过'
    })
    Message.success(`知识「${rejectTarget.value.name}」已驳回`)
    rejectModalVisible.value = false
    await refresh()
    return true
  } catch (e) {
    Message.error(e.message || '驳回失败')
    return false
  }
}

function onDelete(record) {
  Modal.confirm({
    title: '确认删除',
    content: `确定删除知识「${record.name}」吗？`,
    okText: '删除',
    cancelText: '取消',
    onOk: async () => {
      try {
        await api.deleteKnowledge(record.id)
        Message.success('已删除')
        await refresh()
      } catch (e) {
        Message.error(e.message || '删除失败')
      }
    }
  })
}

const filteredList = computed(() => {
  const filtered = list.value.filter((item) => {
    const hitSearch = !search.value || item.name.toLowerCase().includes(search.value.toLowerCase())
    return hitSearch
  })
  pagination.total = filtered.length
  const start = (pagination.current - 1) * pagination.pageSize
  return filtered.slice(start, start + pagination.pageSize)
})

function onPageChange(page) {
  pagination.current = page
}
function onPageSizeChange(size) {
  pagination.pageSize = size
  pagination.current = 1
}
</script>

<style scoped>
.assets-card {
  overflow: hidden;
}
.page-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16px 20px;
  border-bottom: 1px solid var(--divider);
}
.page-title {
  font-size: 16px;
  font-weight: 600;
  color: var(--text);
}

.knowledge-tabs {
  padding: 12px 20px 0;
}
.knowledge-tabs :deep(.arco-tabs-nav) {
  margin-bottom: 0;
}

.pending-notice {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  margin: 12px 20px 0;
  padding: 14px 16px;
  border-radius: 8px;
  background: rgba(255, 125, 0, 0.08);
  border: 1px solid rgba(255, 125, 0, 0.22);
}
.notice-icon {
  flex-shrink: 0;
  width: 20px;
  height: 20px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #ff7d00;
  font-size: 18px;
}
.notice-body {
  flex: 1;
  min-width: 0;
}
.notice-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--text);
  margin-bottom: 6px;
  line-height: 1.4;
}
.notice-content {
  font-size: 13px;
  color: var(--text-2);
  line-height: 1.7;
}

.toolbar {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 14px 20px;
  border-bottom: 1px solid var(--divider);
}

.assets-table {
  --table-padding: 20px;
}
.assets-table :deep(.arco-table-cell) {
  padding: 14px 16px;
}
.assets-table :deep(.arco-table-th) {
  background: transparent;
  font-weight: 600;
}
.assets-table :deep(.arco-table-border .arco-table-container) {
  border: none;
}
.assets-table :deep(.arco-table-td),
.assets-table :deep(.arco-table-tr) {
  background: transparent;
}

.name-cell {
  font-weight: 500;
  color: var(--text);
}
.content-cell {
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  text-overflow: ellipsis;
  color: var(--text-2);
  line-height: 1.5;
  max-width: 420px;
}
.type-tag {
  background: rgba(22, 93, 255, 0.12);
  color: #165dff;
  border: none;
}
.reason-id {
  color: var(--text-2);
}
.compare-status {
  color: var(--text-2);
}

.action-link {
  padding: 0 4px;
  color: #165dff;
}
.action-link.approve {
  color: #00b42a;
}
.action-link.danger {
  color: #f53f3f;
}
.reject-tip {
  color: var(--text-2);
  margin-bottom: 12px;
}
</style>
