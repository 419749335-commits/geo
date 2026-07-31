<template>
  <div class="page-container">
    <div class="page-header">
      <div>
        <h2>系统设置</h2>
        <div class="sub">监测平台 · 采集调度 · 分析规则（PRD §3.1.0）</div>
      </div>
    </div>

    <a-card title="监测平台（采集引擎调用源）" :bordered="false">
      <div class="toolbar">
        <a-button type="primary" class="primary-gradient">
          <template #icon><icon-plus /></template>
          新增平台
        </a-button>
        <a-input
          placeholder="搜索平台名称"
          allow-clear
          class="search-input"
          style="width: 220px"
        >
          <template #prefix>
            <icon-search />
          </template>
        </a-input>
      </div>
      <a-table :data="platforms" :pagination="false" row-key="id" class="settings-table">
        <template #columns>
          <a-table-column title="平台名称" data-index="name" />
          <a-table-column title="启用" data-index="enabled" width="90">
            <template #cell="{ record }"><a-switch v-model="record.enabled" /></template>
          </a-table-column>
          <a-table-column title="每日配额" data-index="dailyQuota" />
          <a-table-column title="已用" data-index="used" />
          <a-table-column title="剩余" data-index="left">
            <template #cell="{ record }">{{ record.dailyQuota - record.used }}</template>
          </a-table-column>
          <a-table-column title="API Key" width="220">
            <template #cell><a-input-password placeholder="已加密存储" readonly value="********" /></template>
          </a-table-column>
          <a-table-column title="操作" width="90">
            <template #cell>
              <a-button type="text" class="action-text">编辑</a-button>
            </template>
          </a-table-column>
        </template>
      </a-table>
      <div class="module-placeholder" style="margin-top: 16px">
        调度时间、每日问题采样上限、分析规则阈值（品牌后缀 / 首推词 / 情感词 / 别名）配置 —— 待接入（PRD §3.1.0）
      </div>
    </a-card>
  </div>
</template>

<script setup>
import { onMounted, ref } from 'vue'
import { IconPlus, IconSearch } from '@arco-design/web-vue/es/icon'
import api from '@/api/index.js'
const platforms = ref([])

onMounted(async () => {
  platforms.value = await api.monitorPlatforms()
})
</script>

<style scoped>
.toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 8px 4px 16px;
}
.settings-table :deep(.arco-table-cell) {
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
