<template>
  <div class="page-container">
    <div class="page-header">
      <a-breadcrumb>
        <a-breadcrumb-item>
          <router-link to="/content/articles/create">文章管理</router-link>
        </a-breadcrumb-item>
        <a-breadcrumb-item>文章详情</a-breadcrumb-item>
      </a-breadcrumb>
      <h2 style="margin: 12px 0 0">文章详情</h2>
    </div>

    <a-card class="content-card" :bordered="false">
      <div class="section-title">生成记录</div>
      <div class="record-grid">
        <div class="record-item">
          <span class="record-label">文章编号</span>
          <span class="record-value">{{ article.id || '-' }}</span>
        </div>
        <div class="record-item">
          <span class="record-label">生成任务</span>
          <span class="record-value">{{ article.taskName || '-' }}</span>
        </div>
        <div class="record-item">
          <span class="record-label">文章关键词</span>
          <span class="record-value">{{ article.keyword || '-' }}</span>
        </div>
        <div class="record-item">
          <span class="record-label">生成提示词</span>
          <span class="record-value">{{ (article.prompts || []).join('、') || '-' }}</span>
        </div>
        <div class="record-item">
          <span class="record-label">文章关键词</span>
          <span class="record-value">{{ article.keywordGroup || '-' }}</span>
        </div>
        <div class="record-item">
          <span class="record-label">转化目标</span>
          <span class="record-value">{{ (article.conversionGoals || []).join('、') || '-' }}</span>
        </div>
        <div class="record-item">
          <span class="record-label">标题优化</span>
          <span class="record-value">{{ article.titleOptimize ? '是' : '否' }}</span>
        </div>
        <div class="record-item">
          <span class="record-label">生成时间</span>
          <span class="record-value">{{ article.createdAt || '-' }}</span>
        </div>
      </div>
    </a-card>

    <a-card class="content-card article-card" :bordered="false">
      <div class="section-title">文章内容</div>
      <div class="article-body">
        <h1 class="article-title">{{ article.title || '-' }}</h1>
        <div class="article-content" v-html="renderContent(article.content)"></div>
      </div>
    </a-card>
  </div>
</template>

<script setup>
import { onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Message } from '@arco-design/web-vue'
import api from '@/api/index.js'

const route = useRoute()
const router = useRouter()

const loading = ref(false)
const article = ref({})

function renderContent(content) {
  if (!content) return '<p style="color: var(--text-3)">暂无内容</p>'
  // 简单处理：如果内容已经是 HTML 则直接返回；否则把换行转成 <p>
  const hasHtml = /<[^>]+>/.test(content)
  if (hasHtml) return content
  return content
    .split('\n')
    .filter((line) => line.trim())
    .map((line) => `<p>${line}</p>`)
    .join('')
}

async function load() {
  const id = route.query.id
  if (!id) {
    Message.error('缺少文章ID')
    return
  }
  loading.value = true
  try {
    article.value = await api.article(Number(id))
  } catch (e) {
    Message.error(e.message || '加载文章详情失败')
  } finally {
    loading.value = false
  }
}

onMounted(load)
</script>

<style scoped>
.section-title {
  margin: 0 0 18px;
  font-size: 16px;
  font-weight: 600;
  color: var(--text);
}
.record-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 18px 24px;
}
.record-item {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.record-label {
  color: var(--text-3);
  font-size: 13px;
}
.record-value {
  color: var(--text);
  font-size: 14px;
  word-break: break-all;
  line-height: 1.6;
}
.article-card {
  margin-top: 20px;
}
.article-body {
  padding: 8px 4px;
}
.article-title {
  font-size: 26px;
  font-weight: 700;
  color: var(--text);
  margin: 0 0 24px;
  line-height: 1.4;
}
.article-content {
  color: var(--text);
  font-size: 15px;
  line-height: 1.9;
}
.article-content :deep(p) {
  margin: 0 0 14px;
  text-align: justify;
}
.article-content :deep(h1),
.article-content :deep(h2),
.article-content :deep(h3) {
  margin: 24px 0 14px;
  color: var(--text);
}
.article-content :deep(strong) {
  color: var(--text);
  font-weight: 700;
}
@media (max-width: 992px) {
  .record-grid {
    grid-template-columns: repeat(2, 1fr);
  }
}
@media (max-width: 640px) {
  .record-grid {
    grid-template-columns: 1fr;
  }
}
</style>
