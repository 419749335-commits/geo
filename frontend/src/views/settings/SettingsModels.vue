<template>
  <div class="page-container">
    <div class="page-header">
      <div>
        <h2>模型管理</h2>
        <div class="sub">接入大模型并指定应用场景（如关键词训练），系统按场景自动选用对应模型</div>
      </div>
    </div>

    <a-card :bordered="false" class="model-card">
      <div class="toolbar">
        <a-button type="primary" class="primary-gradient" @click="openCreate">
          <template #icon><icon-plus /></template>
          添加模型
        </a-button>
        <a-input
          v-model="keyword"
          placeholder="搜索模型名称"
          allow-clear
          class="search-input"
          @input="onSearch"
        >
          <template #prefix><icon-search /></template>
        </a-input>
      </div>

      <a-table :data="filtered" :pagination="false" row-key="id" class="model-table">
        <template #columns>
          <a-table-column title="模型名称" data-index="name">
            <template #cell="{ record }">
              <div class="name-cell">
                <span class="name-text">{{ record.name }}</span>
                <a-tag v-if="record.isDefault" size="small" color="arcoblue" class="default-tag">默认</a-tag>
              </div>
            </template>
          </a-table-column>
          <a-table-column title="厂商" data-index="providerLabel" width="120" />
          <a-table-column title="模型" data-index="model" width="160" />
          <a-table-column title="应用场景" data-index="scenarioLabel" width="130">
            <template #cell="{ record }">
              <a-tag size="small" :color="record.scenario === 'keyword_train' ? 'purple' : 'gray'" class="scenario-tag">
                {{ record.scenarioLabel }}
              </a-tag>
            </template>
          </a-table-column>
          <a-table-column title="启用" data-index="enabled" width="90">
            <template #cell="{ record }">
              <a-switch v-model="record.enabled" @change="(v) => onToggle(record, v)" />
            </template>
          </a-table-column>
          <a-table-column title="连接状态" data-index="status" width="110">
            <template #cell="{ record }">
              <span class="status-badge" :class="statusClass(record.status)">
                {{ statusLabel(record.status) }}
              </span>
            </template>
          </a-table-column>
          <a-table-column title="操作" width="220">
            <template #cell="{ record }">
              <a-space>
                <a-button type="text" class="action-text" @click="onTest(record)">测试连接</a-button>
                <a-button type="text" class="action-text" @click="openEdit(record)">编辑</a-button>
                <a-button type="text" class="action-text danger" @click="onDelete(record)">删除</a-button>
              </a-space>
            </template>
          </a-table-column>
        </template>
      </a-table>

      <div v-if="!filtered.length" class="empty-box">
        <icon-robot />
        <div class="empty-title">暂无模型配置</div>
        <div class="empty-desc">点击「添加模型」接入 DeepSeek / 通义千问 / 豆包 / OpenAI 等大模型，并指定应用场景</div>
      </div>
    </a-card>

    <!-- 新增 / 编辑 -->
    <a-modal
      v-model:visible="modalVisible"
      :title="editingId ? '编辑模型' : '添加模型'"
      width="680px"
      :footer="false"
      @cancel="closeModal"
    >
      <a-form :model="form" layout="vertical" class="model-form">
        <a-form-item field="name" label="模型名称" :rules="[{ required: true, message: '请输入模型名称' }]" required>
          <a-input v-model="form.name" placeholder="如：DeepSeek 生产模型" allow-clear />
        </a-form-item>

        <a-form-item field="provider" label="厂商">
          <a-select v-model="form.provider" @change="onProviderChange">
            <a-option value="custom">自定义</a-option>
            <a-option value="deepseek">DeepSeek</a-option>
            <a-option value="qwen">通义千问（阿里云百炼）</a-option>
            <a-option value="doubao">豆包（火山方舟）</a-option>
            <a-option value="minimax">MiniMax</a-option>
            <a-option value="openai">OpenAI</a-option>
          </a-select>
        </a-form-item>

        <a-form-item field="baseUrl" label="API Base URL" :rules="[{ required: true, message: '请输入接口地址' }]" required>
          <a-input v-model="form.baseUrl" placeholder="https://api.deepseek.com/v1/chat/completions" allow-clear />
        </a-form-item>

        <a-form-item field="apiKey" label="API Key" :rules="[{ required: true, message: '请输入 API Key' }]" required>
          <a-input-password
            v-model="form.apiKey"
            :placeholder="editingId ? '留空表示不修改' : 'sk-...'"
            allow-clear
          />
        </a-form-item>

        <a-form-item field="model" label="模型名称（model）" :rules="[{ required: true, message: '请输入模型名称' }]" required>
          <a-input v-model="form.model" placeholder="如：deepseek-chat" allow-clear />
        </a-form-item>

        <a-form-item field="scenario" label="应用场景">
          <a-select v-model="form.scenario">
            <a-option value="keyword_train">关键词训练</a-option>
            <a-option value="content_gen">内容生成</a-option>
            <a-option value="sensitive">敏感词检测</a-option>
            <a-option value="default">通用默认</a-option>
          </a-select>
        </a-form-item>

        <div class="switch-row">
          <a-switch v-model="form.enabled" />
          <span class="switch-label">启用该模型</span>
          <a-switch v-model="form.isDefault" class="ml" />
          <span class="switch-label">设为默认模型</span>
        </div>

        <div class="modal-footer">
          <a-button @click="closeModal">取消</a-button>
          <a-button type="outline" class="preview-btn" :loading="testing" @click="onTestConfig">
            <template #icon><icon-link /></template>
            测试连接
          </a-button>
          <a-button type="primary" class="primary-gradient" :loading="submitting" @click="onSubmit">
            保存
          </a-button>
        </div>
      </a-form>
    </a-modal>
  </div>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { IconPlus, IconSearch, IconRobot, IconLink } from '@arco-design/web-vue/es/icon'
import { Modal, Message } from '@arco-design/web-vue'
import api from '@/api/index.js'

const SCENARIO_LABEL = {
  keyword_train: '关键词训练',
  content_gen: '内容生成',
  sensitive: '敏感词检测',
  default: '通用默认'
}
const PROVIDER_PRESET = {
  custom: { baseUrl: '', model: '' },
  deepseek: { baseUrl: 'https://api.deepseek.com/v1/chat/completions', model: 'deepseek-chat' },
  qwen: { baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions', model: 'qwen-max' },
  doubao: { baseUrl: 'https://ark.cn-beijing.volces.com/api/v3/chat/completions', model: 'doubao-seed-1-6-250615' },
  minimax: { baseUrl: 'https://api.minimax.chat/v1/text/chatcompletion_v2', model: 'MiniMax-M3' },
  openai: { baseUrl: 'https://api.openai.com/v1/chat/completions', model: 'gpt-4o-mini' }
}
const PROVIDER_LABEL = {
  custom: '自定义',
  deepseek: 'DeepSeek',
  qwen: '通义千问',
  doubao: '豆包',
  minimax: 'MiniMax',
  openai: 'OpenAI'
}

const models = ref([])
const keyword = ref('')
const filtered = computed(() => {
  const k = keyword.value.trim().toLowerCase()
  if (!k) return models.value
  return models.value.filter((m) => (m.name || '').toLowerCase().includes(k))
})

const modalVisible = ref(false)
const editingId = ref(null)
const submitting = ref(false)
const testing = ref(false)

const form = reactive({
  name: '',
  provider: 'deepseek',
  baseUrl: '',
  apiKey: '',
  model: '',
  scenario: 'keyword_train',
  enabled: true,
  isDefault: false
})

function statusLabel(s) {
  return { untested: '未测试', connected: '已连接', error: '连接失败' }[s] || '未测试'
}
function statusClass(s) {
  return { untested: 'status-muted', connected: 'status-success', error: 'status-error' }[s] || 'status-muted'
}

function withLabels(m) {
  return {
    ...m,
    providerLabel: PROVIDER_LABEL[m.provider] || m.provider || '自定义',
    scenarioLabel: SCENARIO_LABEL[m.scenario] || m.scenario || '通用默认'
  }
}

async function refresh() {
  const rows = await api.models()
  models.value = rows.map(withLabels)
}

function resetForm() {
  Object.assign(form, {
    name: '',
    provider: 'deepseek',
    baseUrl: PROVIDER_PRESET.deepseek.baseUrl,
    apiKey: '',
    model: PROVIDER_PRESET.deepseek.model,
    scenario: 'keyword_train',
    enabled: true,
    isDefault: false
  })
}

function openCreate() {
  editingId.value = null
  resetForm()
  modalVisible.value = true
}

function openEdit(record) {
  editingId.value = record.id
  form.name = record.name
  form.provider = record.provider || 'custom'
  form.baseUrl = record.baseUrl
  form.apiKey = ''
  form.model = record.model
  form.scenario = record.scenario || 'default'
  form.enabled = record.enabled !== false
  form.isDefault = !!record.isDefault
  modalVisible.value = true
}

function closeModal() {
  modalVisible.value = false
}

function onProviderChange(val) {
  const preset = PROVIDER_PRESET[val]
  if (preset) {
    if (preset.baseUrl) form.baseUrl = preset.baseUrl
    if (preset.model) form.model = preset.model
  }
}

function onSearch() {}

async function onToggle(record, val) {
  try {
    await api.updateModel(record.id, { enabled: val })
    Message.success(val ? '已启用' : '已停用')
    await refresh()
  } catch (e) {
    Message.error(e.message || '操作失败')
  }
}

async function onTest(record) {
  try {
    const r = await api.testModel(record.id)
    Message[r.ok ? 'success' : 'error'](r.message || (r.ok ? '连接成功' : '连接失败'))
    await refresh()
  } catch (e) {
    Message.error(e.message || '测试失败')
  }
}

async function onTestConfig() {
  if (!form.baseUrl || !form.apiKey || !form.model) {
    Message.warning('请先填写 API Base URL、API Key 与模型名称')
    return
  }
  testing.value = true
  try {
    const r = await api.testModelConfig({
      baseUrl: form.baseUrl,
      apiKey: form.apiKey,
      model: form.model
    })
    Message[r.ok ? 'success' : 'error'](r.message || (r.ok ? '连接成功' : '连接失败'))
  } catch (e) {
    Message.error(e.message || '测试失败')
  } finally {
    testing.value = false
  }
}

async function onSubmit() {
  if (!form.name || !form.baseUrl || !form.model) {
    Message.warning('请填写模型名称、API Base URL 与模型名称')
    return
  }
  if (!editingId.value && !form.apiKey) {
    Message.warning('请填写 API Key')
    return
  }
  submitting.value = true
  try {
    const payload = {
      name: form.name,
      provider: form.provider,
      baseUrl: form.baseUrl,
      model: form.model,
      scenario: form.scenario,
      enabled: form.enabled,
      isDefault: form.isDefault
    }
    // 编辑时若 API Key 留空表示不修改
    if (form.apiKey) payload.apiKey = form.apiKey
    if (editingId.value) {
      await api.updateModel(editingId.value, payload)
      Message.success('已保存')
    } else {
      await api.createModel(payload)
      Message.success('模型已添加')
    }
    modalVisible.value = false
    await refresh()
  } catch (e) {
    Message.error(e.message || '保存失败')
  } finally {
    submitting.value = false
  }
}

function onDelete(record) {
  Modal.confirm({
    title: '确认删除',
    content: `确定删除模型「${record.name}」？`,
    okText: '删除',
    cancelText: '取消',
    onOk: async () => {
      try {
        await api.deleteModel(record.id)
        Message.success('已删除')
        await refresh()
      } catch (e) {
        Message.error(e.message || '删除失败')
      }
    }
  })
}

onMounted(refresh)
</script>

<style scoped>
.model-card {
  margin-top: 4px;
}
.toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 8px 4px 16px;
}
.search-input {
  width: 240px;
}
.model-table :deep(.arco-table-cell) {
  padding: 14px 16px;
}
.name-cell {
  display: flex;
  align-items: center;
  gap: 8px;
}
.name-text {
  font-weight: 600;
  color: var(--text);
}
.default-tag {
  margin-left: 2px;
}
.scenario-tag {
  font-weight: 500;
}
.status-badge {
  display: inline-flex;
  align-items: center;
  padding: 2px 10px;
  border-radius: 999px;
  font-size: 12px;
  line-height: 18px;
  font-weight: 600;
}
.status-badge::before {
  content: '';
  width: 6px;
  height: 6px;
  border-radius: 50%;
  margin-right: 6px;
  background: currentColor;
}
.status-success {
  color: #2bbf6a;
  background: rgba(43, 191, 106, 0.12);
}
.status-error {
  color: #f56565;
  background: rgba(245, 101, 101, 0.12);
}
.status-muted {
  color: var(--text-3);
  background: var(--color-fill-2);
}
.action-text {
  color: var(--text-3);
  padding: 0 4px;
}
.action-text:hover {
  color: var(--brand-cyan);
  background: transparent;
}
.action-text.danger:hover {
  color: #f56565;
}
.empty-box {
  text-align: center;
  padding: 48px 0 32px;
  color: var(--text-3);
}
.empty-box :deep(.arco-icon) {
  font-size: 40px;
  opacity: 0.5;
  margin-bottom: 12px;
}
.empty-title {
  font-size: 15px;
  font-weight: 600;
  color: var(--text-2);
  margin-bottom: 6px;
}
.empty-desc {
  font-size: 13px;
  max-width: 420px;
  margin: 0 auto;
  line-height: 1.6;
}
.model-form {
  padding: 4px 2px 0;
}
.switch-row {
  display: flex;
  align-items: center;
  gap: 10px;
  margin: 4px 0 8px;
}
.switch-row .ml {
  margin-left: 18px;
}
.switch-label {
  font-size: 13px;
  color: var(--text-2);
}
.modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
  margin-top: 20px;
}
</style>
