<template>
  <div class="page-container">
    <a-card class="edit-card" :bordered="false">
      <div class="edit-header">
        <div class="breadcrumb">
          <span class="breadcrumb-parent" @click="goBack">品牌词</span>
          <span class="breadcrumb-divider">/</span>
          <span class="breadcrumb-current">{{ modeText }}</span>
        </div>
        <a-space>
          <a-button type="primary" status="warning" @click="onBlogKeywords">
            博客关键词
          </a-button>
          <a-button v-if="isDetail" type="primary" class="primary-gradient" @click="switchEdit">
            <template #icon><icon-edit /></template>
            编辑
          </a-button>
        </a-space>
      </div>

      <a-form :model="form" layout="vertical" class="brand-form">
        <a-form-item
          field="name"
          label="品牌词名称"
          :rules="isDetail ? [] : [{ required: true, message: '请输入品牌词名称' }]"
          :required="!isDetail"
          asterisk-position="end"
        >
          <a-input
            v-model="form.name"
            placeholder="请输入品牌词名称"
            :max-length="30"
            :disabled="isDetail"
            allow-clear
            show-word-limit
          />
        </a-form-item>

        <div class="form-section-title">品牌词组成</div>
        <div class="word-cards">
          <div class="word-card required">
            <div class="word-card-head">
              <span class="word-card-title">品牌词（必填）</span>
              <a-tooltip content="品牌相关核心词，如公司全称、简称、品牌名，每行一个词">
                <icon-question-circle class="word-card-tip" />
              </a-tooltip>
            </div>
            <a-textarea
              v-model="form.brandWords"
              placeholder="品牌相关核心词，如公司全称、简称、品牌名，每行一个词"
              :auto-size="{ minRows: 12, maxRows: 12 }"
              :disabled="isDetail"
              class="word-textarea"
              @input="updateLineCounts"
            />
            <div class="word-card-foot">{{ lineCounts.brandWords }}/30 行</div>
          </div>

          <div class="word-card required">
            <div class="word-card-head">
              <span class="word-card-title">属性词（必填）</span>
              <a-tooltip content="产品、服务或业务属性词，每行一个词">
                <icon-question-circle class="word-card-tip" />
              </a-tooltip>
            </div>
            <a-textarea
              v-model="form.attributeWords"
              placeholder="产品、服务或业务属性词，每行一个词"
              :auto-size="{ minRows: 12, maxRows: 12 }"
              :disabled="isDetail"
              class="word-textarea"
              @input="updateLineCounts"
            />
            <div class="word-card-foot">{{ lineCounts.attributeWords }}/50 行</div>
          </div>

          <div class="word-card">
            <div class="word-card-head">
              <span class="word-card-title">问答词</span>
              <span class="word-card-tag auto">自动同步</span>
              <a-tooltip content="非必填，自动从 AI 搜索词中的问答词剔重同步；也可手动补充">
                <icon-question-circle class="word-card-tip" />
              </a-tooltip>
            </div>
            <a-textarea
              v-model="form.questionWords"
              placeholder="用户搜索时常用的疑问词，每行一个词（自动同步自 AI 搜索词）"
              :auto-size="{ minRows: 12, maxRows: 12 }"
              :disabled="isDetail"
              class="word-textarea"
              @input="updateLineCounts"
            />
            <div class="word-card-foot">{{ lineCounts.questionWords }}/100 行</div>
          </div>
        </div>

        <a-alert v-if="noSearchWords" type="warning" class="search-word-alert" show-icon>
          <template #title>未找到 AI 搜索词</template>
          无法自动同步问答词，请先在「关键词 → AI 搜索词」中添加关键词，问答词将自动同步到此处。
          <a-link class="search-word-link" @click="goToSearchWords">去添加搜索词</a-link>
        </a-alert>
      </a-form>

      <div class="edit-footer">
        <a-button @click="goBack">{{ isDetail ? '返回' : '取消' }}</a-button>
        <template v-if="!isDetail">
          <a-button type="primary" class="primary-gradient" :loading="submitting" @click="onSubmit">
            保存
          </a-button>
        </template>
      </div>
    </a-card>

    <a-modal
      v-model:visible="blogModalVisible"
      title="博客关键词"
      width="720px"
      :footer="false"
      :unmount-on-close="false"
      class="blog-keyword-modal"
      @open="blogLoading = false"
    >
      <div class="blog-modal-body">
        <div class="blog-modal-tabs">
          <a-radio-group v-model="blogActiveTab" type="button" size="small">
            <a-radio value="all">
              全部（{{ blogGroups.all.length }}）
            </a-radio>
            <a-radio value="brandAttrQa">
              品牌+属性+问答（{{ blogGroups.brandAttrQa.length }}）
            </a-radio>
            <a-radio value="attrQa">
              属性+问答（{{ blogGroups.attrQa.length }}）
            </a-radio>
          </a-radio-group>
          <a-button type="primary" size="small" @click="copyBlogKeywords">
            <template #icon><icon-copy /></template>
            复制全部
          </a-button>
        </div>

        <div v-if="!blogList.length" class="blog-empty">
          暂无可组合的博客关键词
        </div>
        <div v-else class="blog-list">
          <div
            v-for="(phrase, idx) in blogList"
            :key="`${blogActiveTab}-${idx}`"
            class="blog-item"
          >
            <span class="blog-item-index">{{ idx + 1 }}</span>
            <span class="blog-item-text">{{ phrase }}</span>
          </div>
        </div>
      </div>
    </a-modal>
  </div>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  IconQuestionCircle,
  IconEdit,
  IconCopy
} from '@arco-design/web-vue/es/icon'
import { Message } from '@arco-design/web-vue'
import api from '@/api/index.js'

const router = useRouter()
const route = useRoute()

const id = computed(() => {
  const v = route.query.id
  return v ? Number(v) : null
})
const mode = computed(() => route.query.mode || (id.value ? 'detail' : 'create'))
const isDetail = computed(() => mode.value === 'detail')
const modeText = computed(() => {
  if (mode.value === 'create') return '新增'
  if (mode.value === 'edit') return '编辑'
  return '查看'
})

const submitting = ref(false)
const noSearchWords = ref(false)

const form = reactive({
  name: '',
  type: '品牌',
  brandWords: '',
  attributeWords: '',
  questionWords: ''
})

const lineCounts = reactive({
  brandWords: 0,
  attributeWords: 0,
  questionWords: 0
})

function toText(v) {
  if (Array.isArray(v)) return v.join('\n')
  if (typeof v === 'string') return v
  return ''
}

function countLines(v) {
  const text = typeof v === 'string' ? v : toText(v)
  if (!text.trim()) return 0
  return text.split(/\r?\n/).filter((s) => s.trim()).length
}

function updateLineCounts() {
  lineCounts.brandWords = countLines(form.brandWords)
  lineCounts.attributeWords = countLines(form.attributeWords)
  lineCounts.questionWords = countLines(form.questionWords)
}

function fillForm(record) {
  form.name = record.name || ''
  form.type = record.type || '品牌'
  form.brandWords = toText(record.brandWords)
  form.attributeWords = toText(record.attributeWords)
  form.questionWords = toText(record.questionWords)
  updateLineCounts()
}

async function loadRecord() {
  if (!id.value) {
    form.name = ''
    form.type = '品牌'
    form.brandWords = ''
    form.attributeWords = ''
    form.questionWords = ''
    updateLineCounts()
    // 新增模式：自动从 AI 搜索词同步问答词（剔重）
    await syncQuestionWordsFromSearch()
    return
  }
  try {
    const rows = await api.keywordGroupsByType('品牌')
    const rec = rows.find((r) => r.id === id.value)
    if (!rec) {
      Message.error('品牌词组不存在')
      goBack()
      return
    }
    fillForm(rec)
  } catch (e) {
    Message.error(e.message || '加载失败')
  }
}

function collectSearchQuestionWords(groups) {
  const set = new Set()
  groups.forEach((g) => {
    wordsToLines(g.questionWords).forEach((w) => set.add(w))
  })
  return [...set]
}

async function syncQuestionWordsFromSearch() {
  try {
    const searchGroups = await api.keywordGroupsByType('AI')
    const deduped = collectSearchQuestionWords(searchGroups || [])
    if (!deduped.length) {
      noSearchWords.value = true
      form.questionWords = ''
    } else {
      noSearchWords.value = false
      form.questionWords = deduped.join('\n')
    }
  } catch (e) {
    // 获取失败不阻塞新增，仅标为无搜索词
    noSearchWords.value = true
    form.questionWords = ''
  }
  updateLineCounts()
}

function goToSearchWords() {
  router.push('/assets/marketing/keywords')
}

onMounted(loadRecord)

function switchEdit() {
  router.push(`/assets/marketing/brand-keywords/edit?id=${id.value}&mode=edit`)
}

function goBack() {
  router.push('/assets/marketing/brand-keywords')
}

function validateForm() {
  if (!form.name.trim()) {
    Message.warning('请输入品牌词名称')
    return false
  }
  if (!countLines(form.brandWords)) {
    Message.warning('品牌词必填')
    return false
  }
  if (!countLines(form.attributeWords)) {
    Message.warning('属性词必填')
    return false
  }
  return true
}

function buildPayload() {
  return {
    name: form.name.trim(),
    type: '品牌',
    brandWords: form.brandWords,
    attributeWords: form.attributeWords,
    questionWords: form.questionWords
  }
}

async function onSubmit() {
  if (!validateForm()) return
  submitting.value = true
  try {
    const payload = buildPayload()
    if (id.value) {
      await api.updateKeywordGroup(id.value, payload)
      Message.success('已保存')
    } else {
      await api.createKeywordGroup(payload)
      Message.success('已创建')
    }
    goBack()
  } catch (e) {
    Message.error(e.message || '操作失败')
  } finally {
    submitting.value = false
  }
}

function onBlogKeywords() {
  if (!countLines(form.brandWords) || !countLines(form.attributeWords)) {
    Message.warning('请至少填写品牌词、属性词后再生成博客关键词')
    return
  }
  if (!countLines(form.questionWords)) {
    Message.warning('问答词为空，请先在 AI 搜索词中添加关键词，或手动补充问答词')
    return
  }
  blogModalVisible.value = true
}

const blogModalVisible = ref(false)
const blogLoading = ref(false)
const blogActiveTab = ref('all')

function wordsToLines(v) {
  const text = typeof v === 'string' ? v : toText(v)
  return text.split(/\r?\n/).map((s) => s.trim()).filter(Boolean)
}

const blogGroups = computed(() => {
  const brands = wordsToLines(form.brandWords)
  const attrs = wordsToLines(form.attributeWords)
  const questions = wordsToLines(form.questionWords)

  const brandAttrQa = []
  brands.forEach((b) => {
    attrs.forEach((a) => {
      questions.forEach((q) => {
        brandAttrQa.push(`${b}${a}${q}`)
      })
    })
  })

  const attrQa = []
  attrs.forEach((a) => {
    questions.forEach((q) => {
      attrQa.push(`${a}${q}`)
    })
  })

  return {
    brandAttrQa,
    attrQa,
    all: [...brandAttrQa, ...attrQa]
  }
})

const blogList = computed(() => {
  if (blogActiveTab.value === 'brandAttrQa') return blogGroups.value.brandAttrQa
  if (blogActiveTab.value === 'attrQa') return blogGroups.value.attrQa
  return blogGroups.value.all
})

function copyBlogKeywords() {
  const text = blogGroups.value.all.join('\n')
  if (!text) return
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(() => Message.success('已复制全部话术')).catch(() => fallbackCopy(text))
  } else {
    fallbackCopy(text)
  }
}

function fallbackCopy(text) {
  const ta = document.createElement('textarea')
  ta.value = text
  ta.style.position = 'fixed'
  ta.style.opacity = '0'
  document.body.appendChild(ta)
  ta.select()
  try {
    document.execCommand('copy')
    Message.success('已复制全部话术')
  } catch (err) {
    Message.error('复制失败')
  } finally {
    document.body.removeChild(ta)
  }
}
</script>

<style scoped>
.edit-card {
  overflow: hidden;
  min-height: calc(100vh - 120px);
}
.edit-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16px 20px;
  border-bottom: 1px solid var(--divider);
}
.breadcrumb {
  font-size: 16px;
  font-weight: 600;
  color: var(--text);
  display: flex;
  align-items: center;
  gap: 8px;
}
.breadcrumb-parent {
  color: var(--brand-cyan);
  cursor: pointer;
}
.breadcrumb-parent:hover {
  color: #5ee7ff;
}
.breadcrumb-divider {
  color: var(--text-3);
}
.breadcrumb-current {
  color: var(--text);
}

.brand-form {
  padding: 20px;
}

.form-section-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--text);
  margin: 8px 0 14px;
}

.word-cards {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 16px;
}

.word-card {
  border: 1px solid var(--divider);
  border-radius: var(--radius);
  padding: 14px;
  background: var(--color-bg-2);
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.word-card.required {
  border-color: rgba(22, 93, 255, 0.35);
}

.word-card-head {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}
.word-card-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--text);
}
.word-card-tag {
  font-size: 11px;
  padding: 1px 6px;
  border-radius: 4px;
  line-height: 1.4;
}
.word-card-tag.default {
  background: rgba(134, 144, 156, 0.14);
  color: var(--text-3);
}
.word-card-tag.auto {
  background: rgba(22, 93, 255, 0.14);
  color: var(--brand-cyan);
}
.word-card-tip {
  color: var(--text-3);
  font-size: 14px;
  cursor: pointer;
}

.word-textarea :deep(.arco-textarea) {
  resize: none;
  font-size: 13px;
  line-height: 1.6;
}

.word-card-foot {
  font-size: 12px;
  color: var(--text-3);
  text-align: right;
}

.search-word-alert {
  margin-top: 16px;
}
.search-word-link {
  margin-left: 8px;
}

.edit-footer {
  display: flex;
  justify-content: flex-end;
  align-items: center;
  gap: 12px;
  padding: 14px 20px;
  border-top: 1px solid var(--divider);
  margin-top: 20px;
}

.blog-modal-body {
  max-height: 60vh;
  overflow: hidden;
  display: flex;
  flex-direction: column;
}
.blog-modal-tabs {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  margin-bottom: 14px;
  flex-shrink: 0;
}
.blog-list {
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding-right: 4px;
}
.blog-item {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 10px 12px;
  border-radius: var(--radius);
  background: var(--color-bg-2);
  border: 1px solid var(--divider);
}
.blog-item-index {
  flex-shrink: 0;
  width: 22px;
  height: 22px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  background: rgba(22, 93, 255, 0.15);
  color: var(--brand-cyan);
  font-size: 12px;
  font-weight: 600;
}
.blog-item-text {
  font-size: 13px;
  color: var(--text);
  line-height: 1.6;
  word-break: break-all;
}
.blog-empty {
  text-align: center;
  padding: 40px 0;
  color: var(--text-3);
  font-size: 13px;
}
</style>
