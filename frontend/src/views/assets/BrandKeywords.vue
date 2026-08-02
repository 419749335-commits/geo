<template>
  <div class="page-container">
    <div class="hero-cards">
      <div class="hero-card blue clickable" @click="goToKeywords">
        <div class="hero-title"><icon-search /> AI 搜索词</div>
        <div class="hero-desc">用户常在 AI 里面怎么问，就填什么。</div>
      </div>
      <div class="hero-card orange active">
        <div class="hero-title"><icon-tag /> 品牌词</div>
        <div class="hero-desc">管理目标用户会在大模型中常用的品牌相关搜索词。</div>
      </div>
      <div class="hero-card purple clickable" @click="onFocusWords">
        <div class="hero-title"><icon-star /> 重点词</div>
        <div class="hero-desc">根据用户规划的 AI 搜索词，重点提炼 100 个重点词。</div>
      </div>
    </div>

    <a-card class="assets-card" :bordered="false">
      <div class="page-header">
        <div class="page-title">品牌词管理</div>
        <a-button type="primary" class="primary-gradient" @click="goCreate">
          <template #icon><icon-plus /></template>
          添加品牌词
        </a-button>
      </div>

      <div class="toolbar">
        <a-input
          v-model="search"
          placeholder="输入词组名称"
          allow-clear
          class="search-input"
          style="width: 240px"
        >
          <template #prefix>
            <icon-search />
          </template>
        </a-input>
        <a-range-picker
          v-model="dateRange"
          style="width: 260px"
          format="YYYY-MM-DD"
          :placeholder="['开始日期', '结束日期']"
          allow-clear
        />
      </div>

      <a-table :data="filteredGroups" :pagination="false" row-key="id" class="assets-table">
        <template #columns>
          <a-table-column title="词组ID" data-index="id" width="90" />
          <a-table-column title="词组名称" data-index="name">
            <template #cell="{ record }">
              <span class="name-cell">{{ record.name }}</span>
              <a-tag v-if="record.updated" size="small" class="updated-tag">已更新</a-tag>
            </template>
          </a-table-column>
          <a-table-column title="创建时间" data-index="createdAt" />
          <a-table-column title="更新时间" data-index="updatedAt" />
          <a-table-column title="已生成文章数" data-index="articleCount" width="120">
            <template #cell="{ record }">
              <span class="count-cell">{{ record.articleCount ?? '-' }}</span>
            </template>
          </a-table-column>
          <a-table-column title="操作" width="220">
            <template #cell="{ record }">
              <a-space>
                <a-button type="text" class="action-link" @click="goEdit(record)">编辑</a-button>
                <a-button type="text" class="action-link" @click="goDetail(record)">详情</a-button>
                <a-button type="text" class="action-link danger" @click="onDelete(record)">删除</a-button>
              </a-space>
            </template>
          </a-table-column>
        </template>
      </a-table>
    </a-card>
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import {
  IconSearch,
  IconPlus,
  IconTag,
  IconStar
} from '@arco-design/web-vue/es/icon'
import { Modal, Message } from '@arco-design/web-vue'
import api from '@/api/index.js'

const router = useRouter()
const groups = ref([])
const search = ref('')
const dateRange = ref([])

async function refresh() {
  const rows = await api.keywordGroupsByType('品牌')
  groups.value = rows.map((r) => ({
    ...r,
    keywordCount: (r.brandWords?.length || 0) + (r.attributeWords?.length || 0) + (r.questionWords?.length || 0)
  }))
}
onMounted(refresh)

function goToKeywords() {
  router.push('/assets/marketing/keywords')
}

function onFocusWords() {
  router.push('/assets/marketing/focus-keywords')
}

function goCreate() {
  router.push('/assets/marketing/brand-keywords/edit')
}
function goEdit(record) {
  router.push(`/assets/marketing/brand-keywords/edit?id=${record.id}&mode=edit`)
}
function goDetail(record) {
  router.push(`/assets/marketing/brand-keywords/edit?id=${record.id}&mode=detail`)
}

function onDelete(record) {
  Modal.confirm({
    title: '确认删除',
    content: `确定删除品牌词组「${record.name}」吗？`,
    okText: '删除',
    cancelText: '取消',
    onOk: async () => {
      try {
        await api.deleteKeywordGroup(record.id)
        Message.success('已删除')
        await refresh()
      } catch (e) {
        Message.error(e.message || '删除失败')
      }
    }
  })
}

const filteredGroups = computed(() => {
  return groups.value.filter((g) => {
    const hitSearch = !search.value || g.name.toLowerCase().includes(search.value.toLowerCase())
    let hitDate = true
    if (dateRange.value && dateRange.value.length === 2) {
      const [start, end] = dateRange.value
      const day = (g.createdAt || '').slice(0, 10)
      if (start && day < start) hitDate = false
      if (end && day > end) hitDate = false
    }
    return hitSearch && hitDate
  })
})
</script>

<style scoped>
.hero-cards {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 16px;
  margin-bottom: 16px;
}
.hero-card {
  border-radius: var(--radius);
  padding: 20px;
  color: #fff;
  position: relative;
  overflow: hidden;
  min-height: 100px;
  cursor: pointer;
  opacity: 0.35;
  filter: grayscale(0.45);
  transition: all 0.2s ease;
}
.hero-card:not(.active):hover {
  opacity: 0.7;
  filter: grayscale(0.2);
  transform: translateY(-2px);
}
.hero-card.active {
  opacity: 1;
  filter: grayscale(0);
  transform: scale(1.03);
  box-shadow: 0 8px 24px rgba(255, 125, 0, 0.35);
  z-index: 1;
}
.hero-card::after {
  content: '';
  position: absolute;
  right: -20px;
  bottom: -20px;
  width: 90px;
  height: 90px;
  border-radius: 50%;
  opacity: 0.18;
}
.hero-card.blue {
  background: linear-gradient(135deg, #165dff 0%, #3c7eff 100%);
}
.hero-card.blue::after {
  background: #fff;
}
.hero-card.orange {
  background: linear-gradient(135deg, #ff7d00 0%, #ff9a2e 100%);
}
.hero-card.orange::after {
  background: #fff;
}
.hero-card.purple {
  background: linear-gradient(135deg, #722ed1 0%, #a85fe3 100%);
}
.hero-card.purple::after {
  background: #fff;
}
.hero-title {
  font-size: 18px;
  font-weight: 700;
  margin-bottom: 10px;
  display: flex;
  align-items: center;
  gap: 8px;
}
.hero-desc {
  font-size: 13px;
  opacity: 0.92;
  line-height: 1.5;
  position: relative;
  z-index: 1;
}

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

.toolbar {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 20px 14px;
  border-bottom: 1px solid var(--divider);
}

.assets-table {
  --table-padding: 20px;
}
.assets-table :deep(.arco-table-cell) {
  padding: 14px 16px;
}

.name-cell {
  color: var(--text);
  font-weight: 500;
}
.updated-tag {
  margin-left: 8px;
  background: rgba(22, 93, 255, 0.12);
  color: #3c7eff;
  border: none;
  border-radius: 4px;
  font-size: 11px;
}

.count-cell {
  color: var(--text);
  font-weight: 600;
}

.action-link {
  color: var(--brand-cyan);
  padding: 0 4px;
  font-size: 13px;
}
.action-link:hover {
  color: #5ee7ff;
  background: transparent;
}
.action-link.danger {
  color: #f53f3f;
}
.action-link.danger:hover {
  color: #ff7272;
}
</style>
