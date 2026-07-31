<template>
  <div class="page-container">
    <div class="page-header">
      <div>
        <h2>账户管理</h2>
        <div class="sub">团队概览 · 权益与交易流水（PRD §3.6）</div>
      </div>
    </div>

    <a-card title="团队概览" class="overview-card" :bordered="false">
      <a-descriptions :column="2" bordered>
        <a-descriptions-item label="企业名称">泰安汉阳电子科技有限公司</a-descriptions-item>
        <a-descriptions-item label="认证状态">
          <span class="status-badge" :class="certClass">{{ certLabel }}</span>
        </a-descriptions-item>
        <a-descriptions-item label="团队 ID">128870</a-descriptions-item>
        <a-descriptions-item label="当前套餐">启程版 / 标准套餐</a-descriptions-item>
      </a-descriptions>
      <a-divider style="border-color: var(--divider); color: var(--text-3)">团队 VIP 权益</a-divider>
      <a-row :gutter="16">
        <a-col v-for="b in benefits" :key="b.key" :span="6">
          <div class="benefit-card">
            <div class="benefit-name">{{ b.name }}</div>
            <div class="benefit-remain">{{ b.remaining }}<small> / {{ b.quota }}</small></div>
            <a-progress
              :percent="Math.round((b.remaining / b.quota) * 100)"
              :color="b.remaining / b.quota < 0.2 ? '#f87171' : '#3b6cff'"
              size="small"
              track-color="rgba(255,255,255,0.08)"
            />
            <div class="benefit-meta">已用 {{ b.used }} · 失效 {{ b.expire }}</div>
          </div>
        </a-col>
      </a-row>
    </a-card>

    <a-card title="团队权益（交易流水明细）" class="flow-card" :bordered="false">
      <a-table :data="flow" :pagination="false" row-key="id" class="flow-table">
        <template #columns>
          <a-table-column title="流水编号" data-index="id" />
          <a-table-column title="权益名称" data-index="benefit" />
          <a-table-column title="交易类型" data-index="type">
            <template #cell="{ record }">
              <span
                class="status-badge"
                :class="record.type === '失败退还' ? 'status-error' : 'status-success'"
              >
                {{ record.type }}
              </span>
            </template>
          </a-table-column>
          <a-table-column title="变动" data-index="delta">
            <template #cell="{ record }">
              <span :style="{ color: record.delta < 0 ? '#34d399' : '#f87171', fontWeight: 600 }">{{ record.delta }}</span>
            </template>
          </a-table-column>
          <a-table-column title="剩余" data-index="balance" />
          <a-table-column title="关联任务" data-index="task" />
          <a-table-column title="时间" data-index="time" />
        </template>
      </a-table>
    </a-card>
  </div>
</template>

<script setup>
import { onMounted, ref, computed } from 'vue'
import api from '@/api/index.js'

const benefits = ref([])
const flow = ref([])
const cert = ref(null)

const CERT_MAP = {
  approved: { label: '已认证', cls: 'status-success' },
  pending: { label: '认证审核中', cls: 'status-pending' },
  rejected: { label: '认证未通过', cls: 'status-error' }
}
const certLabel = computed(() => (cert.value ? (CERT_MAP[cert.value.status]?.label || '未认证') : '未认证'))
const certClass = computed(() => (cert.value ? (CERT_MAP[cert.value.status]?.cls || 'status-muted') : 'status-muted'))

onMounted(async () => {
  benefits.value = await api.benefits()
  flow.value = await api.benefitFlow()
  try {
    cert.value = await api.certification()
  } catch {
    cert.value = null
  }
})
</script>

<style scoped>
.overview-card {
  margin-bottom: 16px;
}
.benefit-card {
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid var(--border);
  border-radius: var(--radius-sm);
  padding: 16px;
  transition: transform 0.18s ease, box-shadow 0.18s ease, border-color 0.18s ease;
}
.benefit-card:hover {
  transform: translateY(-3px);
  border-color: var(--card-border-hover);
  box-shadow: 0 10px 30px -10px rgba(0, 0, 0, 0.5);
}
.benefit-name {
  font-size: 13px;
  color: var(--text-3);
}
.benefit-remain {
  font-size: 22px;
  font-weight: 700;
  margin: 6px 0;
  color: var(--text);
}
.benefit-remain small {
  font-size: 12px;
  color: var(--text-muted);
  font-weight: 400;
}
.benefit-meta {
  font-size: 12px;
  color: var(--text-3);
  margin-top: 4px;
}
.flow-table :deep(.arco-table-cell) {
  padding: 14px 16px;
}
</style>
