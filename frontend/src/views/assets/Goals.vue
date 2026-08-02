<template>
  <div class="page-container">
    <a-card class="assets-card" :bordered="false">
      <div class="page-header">
        <div class="page-title">营销目标</div>
      </div>

      <a-tabs v-model:active-key="activeTab" type="rounded" class="sub-tabs" @change="onSubTabChange">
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
                系统支持最多10个营销目标，不可填写与公司名称、品牌名称相关的营销目标。
              </div>
            </div>
          </div>

          <div class="toolbar">
            <a-input
              v-model="search"
              placeholder="请输入营销目标"
              allow-clear
              class="search-input"
              style="width: 260px"
            >
              <template #prefix>
                <icon-search />
              </template>
            </a-input>
            <a-button type="primary" class="primary-gradient" @click="openCreate">
              <template #icon><icon-plus /></template>
              添加营销目标
            </a-button>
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
              <a-table-column title="目标ID" data-index="id" width="90" />
              <a-table-column title="营销目标" data-index="name" :width="activeTab === 'pending' ? 160 : 220">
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
              <a-table-column title="操作" :width="activeTab === 'pending' ? 300 : 180">
                <template #cell="{ record }">
                  <a-space>
                    <a-button type="text" class="action-link" @click="openEdit(record)">编辑</a-button>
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

          <div class="goals-tip">
            <div class="tip-title">营销目标说明：</div>
            <ol class="tip-list">
              <li>将目标转化为企业希望在大模型平台展示的名称，一般为公司名称、简称、品牌等；</li>
              <li>完成企业认证后，企业名称默认为营销目标；</li>
              <li>营销目标名称不能填写关键词或与企业相关的内容，错误的营销目标会直接导致驾驶舱报表数据异常；</li>
              <li>每个营销目标建议在10个字以内，不能超过20个字；</li>
            </ol>
      </div>

      <a-modal
        v-model:visible="modalVisible"
        :title="modalMode === 'edit' ? '编辑营销目标' : '新增营销目标'"
        :on-before-ok="confirmModal"
        @cancel="modalVisible = false"
      >
        <a-form :model="form" layout="vertical">
          <a-form-item
            field="name"
            label="营销目标"
            :rules="[{ required: true, message: '请输入营销目标' }]"
            :validate-trigger="['change', 'input']"
          >
            <a-input
              v-model="form.name"
              placeholder="请输入营销目标，不超过20个字"
              :max-length="20"
              show-word-limit
            />
          </a-form-item>
        </a-form>
      </a-modal>

      <a-modal
        v-model:visible="rejectModalVisible"
        title="驳回营销目标"
        :on-before-ok="confirmReject"
        @cancel="rejectModalVisible = false"
      >
        <p class="reject-tip">请填写驳回原因，提交后该营销目标将进入「已失效」状态。</p>
        <a-textarea
          v-model="rejectReason"
          placeholder="请输入驳回原因"
          :auto-size="{ minRows: 3, maxRows: 6 }"
        />
      </a-modal>
    </a-card>
  </div>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { IconSearch, IconPlus, IconExclamationCircle } from '@arco-design/web-vue/es/icon'
import { Modal, Message } from '@arco-design/web-vue'
import api from '@/api/index.js'

const list = ref([])
const search = ref('')
const activeTab = ref('active')
const modalVisible = ref(false)
const modalMode = ref('create')
const editingId = ref(null)
const form = reactive({ name: '' })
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
    const rows = await api.marketingGoals(activeTab.value)
    list.value = rows
    pagination.total = rows.length
    pagination.current = 1
  } catch (e) {
    Message.error(e.message || '加载失败')
  }
}

onMounted(refresh)

function onSubTabChange() {
  search.value = ''
  refresh()
}

function openCreate() {
  modalMode.value = 'create'
  editingId.value = null
  form.name = ''
  modalVisible.value = true
}

function openEdit(record) {
  modalMode.value = 'edit'
  editingId.value = record.id
  form.name = record.name
  modalVisible.value = true
}

async function confirmModal() {
  if (!form.name || !form.name.trim()) {
    Message.warning('请输入营销目标')
    return false
  }
  if (form.name.trim().length > 20) {
    Message.warning('营销目标最多 20 个字')
    return false
  }
  try {
    if (modalMode.value === 'edit') {
      await api.updateMarketingGoal(editingId.value, { name: form.name.trim() })
      Message.success('已提交编辑，等待审核')
    } else {
      await api.createMarketingGoal({ name: form.name.trim() })
      Message.success('已添加营销目标，等待审核')
    }
    modalVisible.value = false
    activeTab.value = 'pending'
    await refresh()
    return true
  } catch (e) {
    Message.error(e.message || '保存失败')
    return false
  }
}

async function onApprove(record) {
  try {
    await api.reviewMarketingGoal(record.id, { status: 'active' })
    Message.success(`营销目标「${record.name}」已通过审核，生效`)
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
    await api.reviewMarketingGoal(rejectTarget.value.id, {
      status: 'rejected',
      reason: rejectReason.value || '审核不通过'
    })
    Message.success(`营销目标「${rejectTarget.value.name}」已驳回`)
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
    content: `确定删除营销目标「${record.name}」吗？`,
    okText: '删除',
    cancelText: '取消',
    onOk: async () => {
      try {
        await api.deleteMarketingGoal(record.id)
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

.sub-tabs {
  padding: 12px 20px 0;
}
.sub-tabs :deep(.arco-tabs-nav) {
  margin-bottom: 0;
}

.pending-notice {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  margin-top: 12px;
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
  justify-content: space-between;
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

.goals-tip {
  margin: 16px 20px 20px;
  padding: 16px;
  border-radius: 8px;
  background: rgba(22, 93, 255, 0.06);
  border: 1px solid rgba(22, 93, 255, 0.15);
}
.tip-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--text);
  margin-bottom: 8px;
}
.tip-list {
  margin: 0;
  padding-left: 18px;
  color: var(--text-2);
  font-size: 13px;
  line-height: 1.8;
}
.tip-list li {
  margin-bottom: 4px;
}

.reject-tip {
  color: var(--text-2);
  margin-bottom: 12px;
}
</style>
