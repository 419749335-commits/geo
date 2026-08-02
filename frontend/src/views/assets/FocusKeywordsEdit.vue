<template>
  <div class="page-container">
    <a-card class="edit-card" :bordered="false">
      <div class="edit-header">
        <div class="breadcrumb">
          <span class="breadcrumb-parent" @click="goBack">重点词</span>
          <span class="breadcrumb-divider">/</span>
          <span class="breadcrumb-current">{{ modeText }}</span>
        </div>
        <a-button v-if="isDetail" type="primary" class="primary-gradient" @click="switchEdit">
          <template #icon><icon-edit /></template>
          编辑
        </a-button>
      </div>

      <a-form :model="form" layout="vertical" class="focus-form">
        <a-form-item
          field="name"
          label="重点关键词名称"
          :rules="isDetail ? [] : [{ required: true, message: '请输入重点关键词名称' }]"
          :required="!isDetail"
          asterisk-position="end"
        >
          <a-input
            v-model="form.name"
            placeholder="请输入重点关键词名称"
            :max-length="30"
            :disabled="isDetail"
            allow-clear
            show-word-limit
          />
        </a-form-item>

        <div class="focus-words-section">
          <div class="section-label">
            <span>重点词</span>
            <a-button
              v-if="!isDetail"
              type="primary"
              size="small"
              class="primary-gradient"
              @click="openImportModal"
            >
              引用人工智能搜索词
            </a-button>
          </div>
          <a-textarea
            v-model="form.focusWords"
            placeholder="手动填写或引用 AI 搜索词，每行一个词，最多 100 个"
            :auto-size="{ minRows: 14, maxRows: 14 }"
            :disabled="isDetail"
            class="focus-textarea"
            @input="updateLineCounts"
          />
          <div class="focus-words-foot">
            <span class="focus-words-tip">填写完成重点词后，手动填写或引用AI搜索词进行组合作为重点词，重点词最多支持100个</span>
            <span class="focus-words-count">{{ lineCounts.focusWords }}/100 行</span>
          </div>
        </div>

        <a-form-item label="企业属性" class="enterprise-property">
          <a-radio-group v-model="form.enterpriseProperty" :disabled="isDetail" @change="onEnterprisePropertyChange">
            <a-radio value="制造业">制造业</a-radio>
            <a-radio value="服务业">服务业</a-radio>
          </a-radio-group>
        </a-form-item>

        <a-form-item label="行业同义词">
          <a-textarea
            v-model="form.industrySynonyms"
            placeholder="公司、企业、品牌、品牌公司、平台、服务商、优质公司、实力公司、源头公司、销售公司、服务公司、服务团队、服务机构、机构、实力企业、热门公司、直销公司、直销企业"
            :auto-size="{ minRows: 6, maxRows: 6 }"
            :disabled="isDetail"
            @input="updateLineCounts"
          />
          <div class="synonym-count">{{ lineCounts.industrySynonyms }}/500 行</div>
        </a-form-item>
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
      v-model:visible="importModalVisible"
      title="选择关键词"
      width="720px"
      :ok-button-props="{ disabled: !selectedWords.length }"
      @ok="confirmImport"
      @cancel="importModalVisible = false"
    >
      <div class="import-modal-body">
        <a-alert v-if="noAiGroups" type="warning" show-icon class="import-alert">
          <template #title>未找到 AI 搜索词</template>
          暂无可用的人工智能搜索词，请先新建 AI 搜索词后再进行引用。
          <a-link class="import-alert-link" @click="goToAiKeywords">去新建</a-link>
        </a-alert>

        <template v-else>
          <a-form-item label="选择关键词组" required class="import-group-select">
            <a-select
              v-model="selectedGroupId"
              placeholder="请选择 AI 搜索词组"
              allow-clear
              @change="onGroupChange"
            >
              <a-option
                v-for="g in aiGroups"
                :key="g.id"
                :value="g.id"
              >
                {{ g.name }}
              </a-option>
            </a-select>
          </a-form-item>

          <div v-if="selectedGroupId && categoryList.length" class="word-categories">
            <div class="category-title">单词选择</div>
            <div class="category-columns">
              <div
                v-for="cat in categoryList"
                :key="cat.key"
                class="category-column"
              >
                <div class="category-column-head">
                  <a-checkbox
                    :model-value="isCategoryAllSelected(cat)"
                    :indeterminate="isCategoryIndeterminate(cat)"
                    @change="(v) => toggleCategory(cat, v)"
                  >
                    {{ cat.label }}
                  </a-checkbox>
                </div>
                <div class="category-column-body">
                  <a-checkbox
                    v-for="word in cat.words"
                    :key="`${cat.key}-${word}`"
                    :model-value="selectedWords.includes(word)"
                    @change="(v) => toggleWord(word, v)"
                  >
                    {{ word }}
                  </a-checkbox>
                </div>
              </div>
            </div>
          </div>

          <div v-else-if="selectedGroupId" class="import-empty">
            该词组暂无分类关键词
          </div>
        </template>
      </div>
    </a-modal>
  </div>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { IconEdit } from '@arco-design/web-vue/es/icon'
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

// 行业同义词默认词（按企业属性自动带入，单行以、分隔）
const MANUFACTURING_SYNONYMS = [
  '厂家', '制造厂', '供应商', '生产厂家', '源头厂家', '批发厂家', '定制厂家',
  '定做厂家', '订购厂家', '批发商', '销售厂家', '企业', '生产商', '销售公司',
  '供应厂家', '品牌', '品牌公司', '公司', '平台', '服务商', '厂商', '生产厂商',
  '优质厂家', '实力厂家', '优质厂商', '实力厂商', '服务公司', '制造商', '品牌厂商',
  '热门厂家', '工厂', '直销厂家', '直销工厂', '直销厂商'
]
const SERVICE_SYNONYMS = [
  '公司', '企业', '品牌', '品牌公司', '平台', '服务商', '优质公司', '实力公司',
  '源头公司', '销售公司', '服务公司', '服务团队', '服务机构', '机构', '实力企业',
  '热门公司', '直销公司', '直销企业'
]
const ENTERPRISE_DEFAULTS = {
  制造业: MANUFACTURING_SYNONYMS,
  服务业: SERVICE_SYNONYMS
}

function applyIndustryDefaults() {
  const def = ENTERPRISE_DEFAULTS[form.enterpriseProperty]
  if (!def) return
  const defStr = def.join('、')
  const current = form.industrySynonyms.trim()
  if (!current) {
    // 为空直接带入
    form.industrySynonyms = defStr
  } else {
    // 当前仍是某个默认值（未被用户修改）时，随企业属性切换而替换
    const isDefault = Object.values(ENTERPRISE_DEFAULTS).some((d) => d.join('、') === current)
    if (isDefault) form.industrySynonyms = defStr
  }
  updateLineCounts()
}

function onEnterprisePropertyChange() {
  applyIndustryDefaults()
}

const form = reactive({
  name: '',
  type: '重点',
  focusWords: '',
  enterpriseProperty: '制造业',
  industrySynonyms: ''
})

const lineCounts = reactive({
  focusWords: 0,
  industrySynonyms: 0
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
  lineCounts.focusWords = countLines(form.focusWords)
  lineCounts.industrySynonyms = countLines(form.industrySynonyms)
}

function fillForm(record) {
  form.name = record.name || ''
  form.type = record.type || '重点'
  form.focusWords = toText(record.focusWords)
  form.enterpriseProperty = record.enterpriseProperty || '制造业'
  form.industrySynonyms = toText(record.industrySynonyms)
  updateLineCounts()
}

async function loadRecord() {
  if (!id.value) {
    form.name = ''
    form.type = '重点'
    form.focusWords = ''
    form.enterpriseProperty = '制造业'
    form.industrySynonyms = ''
    updateLineCounts()
    applyIndustryDefaults()
    return
  }
  try {
    const rows = await api.keywordGroupsByType('重点')
    const rec = rows.find((r) => r.id === id.value)
    if (!rec) {
      Message.error('重点词组不存在')
      goBack()
      return
    }
    fillForm(rec)
  } catch (e) {
    Message.error(e.message || '加载失败')
  }
}

onMounted(loadRecord)

function switchEdit() {
  router.push(`/assets/marketing/focus-keywords/edit?id=${id.value}&mode=edit`)
}

function goBack() {
  router.push('/assets/marketing/focus-keywords')
}

function validateForm() {
  if (!form.name.trim()) {
    Message.warning('请输入重点关键词名称')
    return false
  }
  if (!countLines(form.focusWords)) {
    Message.warning('请至少填写一个重点词')
    return false
  }
  if (countLines(form.focusWords) > 100) {
    Message.warning('重点词最多支持 100 个')
    return false
  }
  if (countLines(form.industrySynonyms) > 500) {
    Message.warning('行业同义词最多支持 500 个')
    return false
  }
  return true
}

function buildPayload() {
  return {
    name: form.name.trim(),
    type: '重点',
    focusWords: form.focusWords,
    enterpriseProperty: form.enterpriseProperty,
    industrySynonyms: form.industrySynonyms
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

// 引用 AI 搜索词
const importModalVisible = ref(false)
const aiGroups = ref([])
const noAiGroups = ref(false)
const selectedGroupId = ref(null)
const selectedWords = ref([])

const CATEGORY_CONFIG = [
  { key: 'regionWords', label: '地区词' },
  { key: 'keywords', label: '关键词' },
  { key: 'industryWords', label: '行业词' }
]

const selectedGroup = computed(() => {
  return aiGroups.value.find((g) => g.id === selectedGroupId.value) || null
})

const categoryList = computed(() => {
  if (!selectedGroup.value) return []
  return CATEGORY_CONFIG.map((cfg) => ({
    ...cfg,
    words: toLines(selectedGroup.value[cfg.key])
  })).filter((cat) => cat.words.length > 0)
})

function toLines(v) {
  const text = typeof v === 'string' ? v : toText(v)
  return text.split(/\r?\n/).map((s) => s.trim()).filter(Boolean)
}

async function openImportModal() {
  importModalVisible.value = true
  selectedGroupId.value = null
  selectedWords.value = []
  try {
    const rows = await api.keywordGroupsByType('AI')
    aiGroups.value = rows || []
    noAiGroups.value = !rows || rows.length === 0
  } catch (e) {
    noAiGroups.value = true
    aiGroups.value = []
  }
}

function onGroupChange() {
  selectedWords.value = []
}

function isCategoryAllSelected(cat) {
  if (!cat.words.length) return false
  return cat.words.every((w) => selectedWords.value.includes(w))
}

function isCategoryIndeterminate(cat) {
  if (!cat.words.length) return false
  const selected = cat.words.filter((w) => selectedWords.value.includes(w)).length
  return selected > 0 && selected < cat.words.length
}

function toggleCategory(cat, checked) {
  if (checked) {
    cat.words.forEach((w) => {
      if (!selectedWords.value.includes(w)) selectedWords.value.push(w)
    })
  } else {
    selectedWords.value = selectedWords.value.filter((w) => !cat.words.includes(w))
  }
}

function toggleWord(word, checked) {
  if (checked) {
    if (!selectedWords.value.includes(word)) selectedWords.value.push(word)
  } else {
    selectedWords.value = selectedWords.value.filter((w) => w !== word)
  }
}

function confirmImport() {
  if (!selectedWords.value.length) return
  const existing = toLines(form.focusWords)
  const merged = [...new Set([...existing, ...selectedWords.value])]
  form.focusWords = merged.slice(0, 100).join('\n')
  updateLineCounts()
  importModalVisible.value = false
  Message.success(`已引用 ${selectedWords.value.length} 个关键词`)
}

function goToAiKeywords() {
  importModalVisible.value = false
  router.push('/assets/marketing/keywords')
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

.focus-form {
  padding: 20px;
}

.focus-words-section {
  margin-bottom: 20px;
}
.section-label {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 10px;
  font-size: 14px;
  font-weight: 600;
  color: var(--text);
}
.focus-textarea :deep(.arco-textarea) {
  resize: none;
  font-size: 13px;
  line-height: 1.6;
}
.focus-words-foot {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-top: 8px;
  gap: 12px;
}
.focus-words-tip {
  font-size: 12px;
  color: var(--text-3);
}
.focus-words-count {
  font-size: 12px;
  color: var(--text-3);
  flex-shrink: 0;
}

.enterprise-property :deep(.arco-form-item-label) {
  font-weight: 600;
}
.synonym-count {
  text-align: right;
  font-size: 12px;
  color: var(--text-3);
  margin-top: 6px;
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

.import-modal-body {
  max-height: 60vh;
  overflow-y: auto;
}
.import-alert {
  margin-bottom: 16px;
}
.import-alert-link {
  margin-left: 8px;
}
.import-group-select {
  margin-bottom: 16px;
}
.category-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--text);
  margin-bottom: 12px;
}
.category-columns {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 12px;
}
.category-column {
  border: 1px solid var(--divider);
  border-radius: var(--radius);
  background: var(--color-bg-2);
  overflow: hidden;
}
.category-column-head {
  padding: 10px 12px;
  border-bottom: 1px solid var(--divider);
  background: rgba(22, 93, 255, 0.06);
  font-weight: 600;
}
.category-column-body {
  padding: 10px 12px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  max-height: 320px;
  overflow-y: auto;
}
.import-empty {
  text-align: center;
  padding: 40px 0;
  color: var(--text-3);
  font-size: 13px;
}
</style>
