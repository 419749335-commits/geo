<template>
  <div class="page-container">
    <div class="page-header">
      <div>
        <h2>发全域</h2>
        <div class="sub">发布任务 · 发布记录 · 执行记录（PRD §3.5）</div>
      </div>
    </div>

    <a-card class="publish-card" :bordered="false">
      <a-tabs class="card-tabs" default-active-key="task" type="line" size="large">
        <a-tab-pane key="task" title="发布任务">
          <div class="toolbar">
            <a-space>
              <a-button type="primary" class="primary-gradient">
                <template #icon><icon-plus /></template>
                新建媒体发布
              </a-button>
              <a-button type="primary" class="primary-gradient">
                <template #icon><icon-plus /></template>
                新建平台发布
              </a-button>
            </a-space>
            <a-input
              placeholder="搜索任务名称"
              allow-clear
              class="search-input"
              style="width: 220px"
            >
              <template #prefix>
                <icon-search />
              </template>
            </a-input>
          </div>
          <div class="module-placeholder" style="margin-top: 16px">
            发布任务列表（媒体发布 / 平台发布，状态：成功 / 发布中 / 失败）——待接入
          </div>
        </a-tab-pane>
        <a-tab-pane key="record" title="发布记录">
          <div class="module-placeholder">发布记录（按渠道 / 状态筛选）——待接入</div>
        </a-tab-pane>
        <a-tab-pane key="exec" title="执行记录">
          <div class="module-placeholder">执行记录（任务 / 发布方式 / 起止时间 / 状态）——待接入</div>
        </a-tab-pane>
      </a-tabs>
    </a-card>
  </div>
</template>

<script setup>
import { IconPlus, IconSearch } from '@arco-design/web-vue/es/icon'
</script>

<style scoped>
.publish-card {
  overflow: hidden;
}
.toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 8px 4px 16px;
}
</style>
