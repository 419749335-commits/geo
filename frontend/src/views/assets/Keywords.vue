<template>
  <div class="page-container">
    <!-- 顶部说明卡片 -->
    <div class="hero-cards">
      <div class="hero-card blue active">
        <div class="hero-title"><icon-search /> AI 搜索词</div>
        <div class="hero-desc">用户常在 AI 里面怎么问，就填什么。</div>
      </div>
      <div class="hero-card orange clickable" @click="router.push('/assets/marketing/brand-keywords')">
        <div class="hero-title"><icon-tag /> 品牌词</div>
        <div class="hero-desc">需要填写目标用户会在大模型中常用的搜索问题词。</div>
      </div>
      <div class="hero-card purple clickable" @click="onFocusWords">
        <div class="hero-title"><icon-star /> 重点词</div>
        <div class="hero-desc">根据用户规划的 AI 搜索词，重点提炼 100 个重点词，用于重点优化和数据分析等。</div>
      </div>
    </div>

    <a-card class="assets-card" :bordered="false">
      <a-tabs
        class="card-tabs"
        type="line"
        size="large"
        :active-key="activeTab"
        @change="activeTab = $event"
      >
        <a-tab-pane key="effective" title="已生效" />
        <a-tab-pane key="pending" title="待生效" />
      </a-tabs>

      <div class="toolbar">
        <a-input
          v-model="search"
          placeholder="输入词组名称"
          allow-clear
          class="search-input"
          style="width: 200px"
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
        <a-select v-model="statusFilter" placeholder="训练状态" style="width: 140px">
          <a-option value="">全部状态</a-option>
          <a-option value="训练中">训练中</a-option>
          <a-option value="训练成功">训练成功</a-option>
          <a-option value="训练失败">训练失败</a-option>
          <a-option value="待训练">待训练</a-option>
        </a-select>
        <a-button type="primary" class="primary-gradient" @click="openCreate">
          <template #icon><icon-plus /></template>
          添加关键词
        </a-button>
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
          <a-table-column title="训练状态" data-index="status" width="120">
            <template #cell="{ record }">
              <span
                class="status-badge"
                :class="statusClass(record.status)"
              >
                <icon-loading v-if="record.status === '训练中'" spin class="status-loading" />
                {{ record.status }}
              </span>
            </template>
          </a-table-column>
          <a-table-column title="关键词数" data-index="keywordCount" width="100">
            <template #cell="{ record }">
              <span class="count-cell">{{ record.keywordCount }}</span>
            </template>
          </a-table-column>
          <a-table-column title="操作" width="240">
            <template #cell="{ record }">
              <a-space>
                <a-button type="text" class="action-link" @click="openEdit(record)">编辑</a-button>
                <a-button type="text" class="action-link" @click="openDetail(record)">详情</a-button>
                <a-button
                  type="text"
                  class="action-link"
                  :disabled="record.status === '训练中'"
                  @click="onRetrain(record)"
                >
                  <template #icon><icon-refresh /></template>
                  重新训练
                </a-button>
                <a-button type="text" class="action-link danger" @click="onDelete(record)">删除</a-button>
              </a-space>
            </template>
          </a-table-column>
        </template>
      </a-table>
    </a-card>

    <!-- 新建 / 编辑 关键词 -->
    <a-modal
      v-model:visible="modalVisible"
      width="960px"
      :footer="false"
      :mask-closable="false"
      :body-style="{ maxHeight: '70vh', overflowY: 'auto' }"
      @cancel="closeModal"
    >
      <template #title>
        <span class="modal-title">
          搜索词 <span class="modal-title-divider">/</span>
          {{ modalMode === 'detail' ? '查看' : modalMode === 'edit' ? '编辑' : '新增' }}
        </span>
      </template>

      <a-form :model="form" layout="vertical" class="keyword-form">
        <a-form-item
          field="name"
          label="关键词组名"
          :rules="isDetail ? [] : [{ required: true, message: '请输入关键词组名' }]"
          :required="!isDetail"
          asterisk-position="end"
        >
          <a-input
            v-model="form.name"
            placeholder="请输入词组名称，30个字符内，支持中英文"
            :max-length="30"
            :disabled="isDetail"
            allow-clear
            show-word-limit
          />
        </a-form-item>

        <div class="form-section-title">搜索词组成</div>
        <div class="word-cards">
          <div class="word-card">
            <div class="word-card-head">
              <span class="word-card-title">1. 地区词</span>
              <span class="word-card-tag default">默认词</span>
            </div>
            <a-textarea
              v-model="form.regionWords"
              placeholder="推荐词如：&#10;北京&#10;上海&#10;广州&#10;深圳"
              :auto-size="{ minRows: 12, maxRows: 12 }"
              :disabled="isDetail"
              class="word-textarea"
              @input="updateLineCounts"
            />
            <div class="word-card-foot">{{ lineCounts.regionWords }}/50 行</div>
          </div>

          <div class="word-card">
            <div class="word-card-head">
              <span class="word-card-title">2. 口碑词</span>
              <span class="word-card-tag default">默认词</span>
            </div>
            <a-textarea
              v-model="form.reputationWords"
              placeholder="比较好的&#10;靠谱的&#10;有实力的&#10;专业的&#10;知名的&#10;优秀的&#10;性价比高的&#10;信誉好的&#10;行业知名的&#10;诚信的&#10;可靠的&#10;有名的&#10;值得信赖的"
              :auto-size="{ minRows: 12, maxRows: 12 }"
              :disabled="isDetail"
              class="word-textarea"
              @input="updateLineCounts"
            />
            <div class="word-card-foot">{{ lineCounts.reputationWords }}/50 行</div>
          </div>

          <div class="word-card required">
            <div class="word-card-head">
              <span class="word-card-title">3. 关键词</span>
              <span class="word-card-tag required">必填</span>
              <a-tooltip content="用户最常在 AI 中搜索的核心词，每行一个词">
                <icon-question-circle class="word-card-tip" />
              </a-tooltip>
            </div>
            <a-textarea
              v-model="form.keywords"
              placeholder="请输入内容，上一行填写后才能换行"
              :auto-size="{ minRows: 12, maxRows: 12 }"
              :disabled="isDetail"
              class="word-textarea"
              @input="updateLineCounts"
            />
            <div class="word-card-foot">{{ lineCounts.keywords }}/50 行</div>
          </div>

          <div class="word-card">
            <div class="word-card-head">
              <span class="word-card-title">4. 行业词</span>
              <span class="word-card-tag default">默认词</span>
            </div>
            <a-textarea
              v-model="form.industryWords"
              placeholder="厂家&#10;制造厂&#10;供应商&#10;生产厂家&#10;源头厂家&#10;批发厂家&#10;定制厂家&#10;定做厂家&#10;订购厂家&#10;批发商&#10;销售厂家&#10;企业&#10;生产商&#10;销售公司&#10;供应厂家&#10;品牌&#10;品牌公司"
              :auto-size="{ minRows: 12, maxRows: 12 }"
              :disabled="isDetail"
              class="word-textarea"
              @input="updateLineCounts"
            />
            <div class="word-card-foot">{{ lineCounts.industryWords }}/50 行</div>
          </div>

          <div class="word-card">
            <div class="word-card-head">
              <span class="word-card-title">5. 问答词</span>
              <span class="word-card-tag default">默认词</span>
            </div>
            <a-textarea
              v-model="form.questionWords"
              placeholder="哪家好&#10;哪家强&#10;哪家靠谱&#10;哪个好&#10;哪家专业&#10;哪家可靠&#10;有哪些&#10;找哪家&#10;选哪家&#10;怎么联系&#10;推荐几家&#10;推荐&#10;怎么选择&#10;怎么选&#10;口碑推荐&#10;联系方式&#10;推荐哪家&#10;业内推荐"
              :auto-size="{ minRows: 12, maxRows: 12 }"
              :disabled="isDetail"
              class="word-textarea"
              @input="updateLineCounts"
            />
            <div class="word-card-foot">{{ lineCounts.questionWords }}/50 行</div>
          </div>
        </div>

        <div class="form-hint">
          说明：组合方式支持 1234、1345、2345、12345
        </div>
      </a-form>

      <div class="modal-footer">
        <a-button @click="closeModal">取消</a-button>
        <template v-if="!isDetail">
          <a-button type="outline" class="preview-btn" @click="openPreview">
            <template #icon><icon-eye /></template>
            预览拓词
          </a-button>
          <a-button type="primary" class="primary-gradient" :loading="submitting" @click="onSubmit">
            保存
          </a-button>
        </template>
      </div>
    </a-modal>

    <!-- 预览拓词 -->
    <a-modal
      v-model:visible="previewVisible"
      title="预览拓词"
      width="720px"
      :footer="false"
      @cancel="previewVisible = false"
    >
      <div class="preview-body">
        <div class="preview-options">
          <span class="preview-label">组合方式：</span>
          <a-radio-group v-model="previewMode" type="button" size="small">
            <a-radio value="1234">1234</a-radio>
            <a-radio value="1345">1345</a-radio>
            <a-radio value="2345">2345</a-radio>
            <a-radio value="12345">12345</a-radio>
          </a-radio-group>
        </div>
        <div class="preview-total">预计可拓词 <strong>{{ previewList.length }}</strong> 个<template v-if="previewList.length >= 3000">（已截断，最多展示前 3000）</template></div>
        <a-textarea
          :model-value="previewText"
          :auto-size="{ minRows: 10, maxRows: 16 }"
          readonly
          class="preview-textarea"
        />
      </div>
    </a-modal>

  </div>
</template>

<script setup>
import { computed, onMounted, onUnmounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import {
  IconSearch,
  IconPlus,
  IconTag,
  IconStar,
  IconEye,
  IconQuestionCircle,
  IconRefresh,
  IconLoading
} from '@arco-design/web-vue/es/icon'
import { Modal, Message } from '@arco-design/web-vue'
import api from '@/api/index.js'

const router = useRouter()

function onFocusWords() {
  router.push('/assets/marketing/focus-keywords')
}

const groups = ref([])
const search = ref('')
const statusFilter = ref('')
const dateRange = ref([])
const activeTab = ref('effective')

const modalVisible = ref(false)
const modalMode = ref('create') // create | edit | detail
const editingId = ref(null)
const submitting = ref(false)

const isDetail = computed(() => modalMode.value === 'detail')

const form = reactive({
  name: '',
  type: 'AI',
  status: '训练中',
  effective: false,
  regionWords: '',
  reputationWords: '',
  keywords: '',
  industryWords: '',
  questionWords: ''
})

const lineCounts = reactive({
  regionWords: 0,
  reputationWords: 0,
  keywords: 0,
  industryWords: 0,
  questionWords: 0
})

const previewVisible = ref(false)
const previewMode = ref('12345')

async function refresh() {
  // 搜索词页只展示 AI 搜索词；品牌词、重点词分别在其独立页面展示
  const rows = await api.keywordGroupsByType('AI')
  groups.value = rows.map((r) => ({
    ...r,
    keywordCount: Array.isArray(r.keywords) ? r.keywords.length : 0
  }))
}
onMounted(refresh)

function statusClass(status) {
  if (status === '训练成功') return 'status-success'
  if (status === '训练失败') return 'status-error'
  if (status === '训练中') return 'status-warning'
  return 'status-muted'
}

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
  lineCounts.regionWords = countLines(form.regionWords)
  lineCounts.reputationWords = countLines(form.reputationWords)
  lineCounts.keywords = countLines(form.keywords)
  lineCounts.industryWords = countLines(form.industryWords)
  lineCounts.questionWords = countLines(form.questionWords)
}

function resetForm() {
  form.name = ''
  form.type = 'AI'
  form.status = '训练中'
  form.effective = activeTab.value === 'effective'
  form.regionWords = ''
  form.reputationWords = ''
  form.keywords = ''
  form.industryWords = ''
  form.questionWords = ''
  updateLineCounts()
}

function fillForm(record) {
  form.name = record.name
  form.type = record.type
  form.status = record.status
  form.effective = !!record.effective
  form.regionWords = toText(record.regionWords)
  form.reputationWords = toText(record.reputationWords)
  form.keywords = toText(record.keywords)
  form.industryWords = toText(record.industryWords)
  form.questionWords = toText(record.questionWords)
  updateLineCounts()
}

function openCreate() {
  modalMode.value = 'create'
  editingId.value = null
  resetForm()
  modalVisible.value = true
}
function openEdit(record) {
  modalMode.value = 'edit'
  editingId.value = record.id
  fillForm(record)
  modalVisible.value = true
}
function openDetail(record) {
  modalMode.value = 'detail'
  editingId.value = record.id
  fillForm(record)
  modalVisible.value = true
}
function closeModal() {
  modalVisible.value = false
}

function buildPayload() {
  return {
    name: form.name.trim(),
    type: form.type,
    status: form.status,
    effective: form.effective,
    regionWords: form.regionWords,
    reputationWords: form.reputationWords,
    keywords: form.keywords,
    industryWords: form.industryWords,
    questionWords: form.questionWords
  }
}

function validateForm() {
  if (!form.name.trim()) {
    Message.warning('请输入关键词组名')
    return false
  }
  if (!countLines(form.keywords)) {
    Message.warning('关键词必填')
    return false
  }
  return true
}

async function onSubmit() {
  if (!validateForm()) return
  submitting.value = true
  try {
    const payload = buildPayload()
    if (editingId.value) {
      await api.updateKeywordGroup(editingId.value, payload)
      Message.success('已保存，开始训练')
    } else {
      await api.createKeywordGroup(payload)
      Message.success('已提交，大模型正在训练')
    }
    modalVisible.value = false
    await refresh()
    startPolling()
  } catch (e) {
    Message.error(e.message || '操作失败')
  } finally {
    submitting.value = false
  }
}

async function onRetrain(record) {
  try {
    await api.trainKeywordGroup(record.id)
    Message.success('已触发重新训练')
    await refresh()
    startPolling()
  } catch (e) {
    Message.error(e.message || '训练失败')
  }
}

// 训练状态轮询：存在「训练中」的词组时，每 3 秒刷新一次，直到全部完成
const polling = ref(false)
let pollTimer = null
function startPolling() {
  stopPolling()
  if (!groups.value.some((g) => g.status === '训练中')) return
  polling.value = true
  pollTimer = setInterval(async () => {
    const training = groups.value.some((g) => g.status === '训练中')
    if (!training) {
      stopPolling()
      return
    }
    await refresh()
  }, 3000)
}
function stopPolling() {
  if (pollTimer) {
    clearInterval(pollTimer)
    pollTimer = null
  }
  polling.value = false
}
onUnmounted(stopPolling)


function onDelete(record) {
  Modal.confirm({
    title: '确认删除',
    content: `确定删除词组「${record.name}」吗？`,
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

// 预览拓词：按所选组合方式做笛卡尔积
const previewList = computed(() => {
  if (!previewVisible.value) return []
  const map = {
    '1': form.regionWords,
    '2': form.reputationWords,
    '3': form.keywords,
    '4': form.industryWords,
    '5': form.questionWords
  }
  const lists = previewMode.value.split('').map((k) => {
    const arr = toText(map[k]).split(/\r?\n/).map((s) => s.trim()).filter(Boolean)
    return arr.length ? arr : ['']
  })
  const result = []
  const MAX = 3000
  function dfs(idx, cur) {
    if (result.length >= MAX) return
    if (idx === lists.length) {
      const line = cur.filter(Boolean).join('')
      if (line) result.push(line)
      return
    }
    for (const w of lists[idx]) {
      if (result.length >= MAX) break
      dfs(idx + 1, [...cur, w])
    }
  }
  dfs(0, [])
  return result
})

const previewText = computed(() => previewList.value.join('\n'))

function openPreview() {
  if (!validateForm()) return
  previewMode.value = '12345'
  previewVisible.value = true
}

const filteredGroups = computed(() => {
  return groups.value.filter((g) => {
    const inTab = activeTab.value === 'effective' ? g.effective : !g.effective
    const hitSearch = !search.value || g.name.toLowerCase().includes(search.value.toLowerCase())
    const hitStatus = !statusFilter.value || g.status === statusFilter.value
    let hitDate = true
    if (dateRange.value && dateRange.value.length === 2) {
      const [start, end] = dateRange.value
      const day = (g.createdAt || '').slice(0, 10)
      if (start && day < start) hitDate = false
      if (end && day > end) hitDate = false
    }
    return inTab && hitSearch && hitStatus && hitDate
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
.hero-card.clickable {
  cursor: pointer;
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
  box-shadow: 0 8px 24px rgba(22, 93, 255, 0.35);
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

.modal-title {
  font-size: 16px;
  font-weight: 600;
  color: var(--text);
}
.modal-title-divider {
  margin: 0 8px;
  color: var(--text-3);
}

.keyword-form {
  padding: 4px 8px;
}

.form-section-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--text);
  margin: 8px 0 14px;
}

.word-cards {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 12px;
}

.word-card {
  border: 1px solid var(--divider);
  border-radius: var(--radius);
  padding: 12px;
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
.word-card-tag.required {
  background: rgba(22, 93, 255, 0.12);
  color: #165dff;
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

.form-hint {
  margin-top: 16px;
  font-size: 12px;
  color: var(--text-3);
}

.modal-footer {
  display: flex;
  justify-content: flex-end;
  align-items: center;
  gap: 12px;
  padding: 14px 20px 0;
  border-top: 1px solid var(--divider);
  margin-top: 20px;
}
.preview-btn {
  color: #165dff;
  border-color: #165dff;
}

.preview-body {
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.preview-options {
  display: flex;
  align-items: center;
  gap: 10px;
}
.preview-label {
  font-size: 13px;
  color: var(--text-3);
}
.preview-total {
  font-size: 13px;
  color: var(--text);
}
.preview-total strong {
  color: #165dff;
}
.preview-textarea :deep(.arco-textarea) {
  background: var(--color-fill-2);
}

.status-loading {
  margin-right: 4px;
  vertical-align: -2px;
}

</style>
