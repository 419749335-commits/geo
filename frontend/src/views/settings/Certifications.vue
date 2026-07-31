<template>
  <div class="page-container">
    <div class="page-header">
      <div>
        <h2>企业认证审核</h2>
        <div class="sub">审核企业提交的营业执照与认证资料（PRD §3.2）</div>
      </div>
    </div>

    <a-card :bordered="false">
      <a-table :data="certs" :pagination="false" row-key="id" class="cert-review-table">
        <template #columns>
          <a-table-column title="企业名称" data-index="name" />
          <a-table-column title="类型" data-index="type" width="90">
            <template #cell="{ record }">{{ record.type === 'personal' ? '个人' : '企业' }}</template>
          </a-table-column>
          <a-table-column title="营业执照" width="130">
            <template #cell="{ record }">
              <a-image v-if="record.licenseData" :src="record.licenseData" width="100" />
              <span v-else class="file-hint">{{ record.licenseName || '—' }}</span>
            </template>
          </a-table-column>
          <a-table-column title="状态" data-index="status" width="110">
            <template #cell="{ record }">
              <span class="status-badge" :class="certClass(record.status)">{{ certLabel(record.status) }}</span>
            </template>
          </a-table-column>
          <a-table-column title="提交时间" data-index="submittedAt" width="190" />
          <a-table-column title="驳回原因" data-index="rejectReason" ellipsis />
          <a-table-column title="操作" width="200" fixed="right">
            <template #cell="{ record }">
              <a-space v-if="record.status === 'pending'">
                <a-button type="text" class="action-pass" @click="approve(record)">通过</a-button>
                <a-button type="text" class="action-reject" @click="reject(record)">驳回</a-button>
              </a-space>
              <span v-else class="reviewed-hint">
                {{ certLabel(record.status) }} · {{ record.reviewer || '—' }} · {{ record.reviewedAt || '—' }}
              </span>
            </template>
          </a-table-column>
        </template>
      </a-table>
      <a-empty v-if="!certs.length" description="暂无认证申请" style="padding: 24px 0" />
    </a-card>
  </div>
</template>

<script setup>
import { onMounted, ref } from 'vue'
import { Message } from '@arco-design/web-vue'
import api from '@/api/index.js'

const certs = ref([])

const CERT_MAP = {
  approved: { label: '已认证', cls: 'status-success' },
  pending: { label: '审核中', cls: 'status-pending' },
  rejected: { label: '已驳回', cls: 'status-error' }
}
const certLabel = (s) => CERT_MAP[s]?.label || '未提交'
const certClass = (s) => CERT_MAP[s]?.cls || 'status-muted'

async function loadCerts() {
  try {
    certs.value = await api.certifications()
  } catch (e) {
    Message.error(e.message || '加载认证申请失败')
  }
}

async function approve(record) {
  try {
    await api.reviewCertification(record.id, { status: 'approved' })
    Message.success('已通过认证')
    await loadCerts()
  } catch (e) {
    Message.error(e.message || '操作失败')
  }
}

async function reject(record) {
  const reason = window.prompt('请输入驳回原因：', '材料不清晰，请重新上传营业执照')
  if (reason === null) return
  try {
    await api.reviewCertification(record.id, { status: 'rejected', rejectReason: reason })
    Message.success('已驳回')
    await loadCerts()
  } catch (e) {
    Message.error(e.message || '操作失败')
  }
}

onMounted(loadCerts)
</script>

<style scoped>
.cert-review-table :deep(.arco-table-cell) {
  padding: 14px 16px;
}
.action-pass {
  color: #34d399;
  padding: 0 4px;
}
.action-pass:hover {
  background: transparent;
  color: #6ee7b7;
}
.action-reject {
  color: #f87171;
  padding: 0 4px;
}
.action-reject:hover {
  background: transparent;
  color: #fca5a5;
}
.reviewed-hint {
  color: var(--text-3);
  font-size: 12px;
}
.file-hint {
  color: var(--text-3);
  font-size: 12px;
}
</style>
