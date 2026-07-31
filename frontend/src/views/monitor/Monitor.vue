<template>
  <div class="page-container">
    <div class="page-header">
      <div>
        <h2>盯数据</h2>
        <div class="sub">竞争力分析报告 · 采集结果明细（PRD §3.1.2）</div>
      </div>
    </div>

    <a-card title="竞争力分析报告（周度聚合）" :bordered="false">
      <a-tabs class="card-tabs" default-active-key="compare" type="line" size="large">
        <a-tab-pane key="compare" title="对比维度"><div class="module-placeholder">按平台维度对比——待接入</div></a-tab-pane>
        <a-tab-pane key="rec" title="搜索推荐分析次数"><div class="module-placeholder">各平台推荐频次——待接入</div></a-tab-pane>
        <a-tab-pane key="top" title="品牌词 TOP1~TOP5 参与"><div class="module-placeholder">品牌词前列参与率——待接入</div></a-tab-pane>
        <a-tab-pane key="sentiment" title="正向舆情"><div class="module-placeholder">正向舆情占比——待接入</div></a-tab-pane>
      </a-tabs>
    </a-card>

    <a-card title="采集结果明细（当日）" class="result-card" :bordered="false">
      <a-table :data="results" :pagination="false" row-key="id" class="result-table">
        <template #columns>
          <a-table-column title="探测问题" data-index="question" />
          <a-table-column title="平台" data-index="platform" />
          <a-table-column title="命中品牌" data-index="hitTarget">
            <template #cell="{ record }">
              <span class="status-badge" :class="record.hitTarget ? 'status-success' : 'status-info'">
                {{ record.hitTarget ? '命中' : '未命中' }}
              </span>
            </template>
          </a-table-column>
          <a-table-column title="文章被引用" data-index="citedArticle">
            <template #cell="{ record }">
              <span class="status-badge" :class="record.citedArticle ? 'status-success' : 'status-info'">
                {{ record.citedArticle ? '已引用' : '未引用' }}
              </span>
            </template>
          </a-table-column>
          <a-table-column title="情感" data-index="sentiment">
            <template #cell="{ record }">
              <span class="status-badge" :class="record.sentiment === '正向' ? 'status-success' : 'status-info'">
                {{ record.sentiment }}
              </span>
            </template>
          </a-table-column>
          <a-table-column title="时间" data-index="time" />
        </template>
      </a-table>
    </a-card>
  </div>
</template>

<script setup>
import { onMounted, ref } from 'vue'
import api from '@/api/index.js'
const results = ref([])
onMounted(async () => {
  results.value = await api.collectionResults()
})
</script>

<style scoped>
.result-card {
  margin-top: 16px;
}
.result-table :deep(.arco-table-cell) {
  padding: 14px 16px;
}
</style>
