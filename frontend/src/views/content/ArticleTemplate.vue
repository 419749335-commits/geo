<template>
  <div class="template-page">
    <!-- 左侧栏 -->
    <div class="template-sidebar">
      <div class="sidebar-header">
        <div class="sidebar-title">
          <span class="title-main">文章模板</span>
          <span class="title-sub">库</span>
        </div>
        <a-button v-if="isAdmin" type="text" size="mini" class="add-lib-btn">
          <template #icon><icon-plus /></template>
        </a-button>
      </div>

      <div class="sidebar-search">
        <a-input
          v-model="search"
          placeholder="请输入名称"
          allow-clear
          size="small"
          class="sidebar-input"
        >
          <template #prefix>
            <icon-search />
          </template>
        </a-input>
      </div>

      <div class="sidebar-groups">
        <div
          v-for="lib in libraries"
          :key="lib.name"
          class="group-item"
          :class="{ active: selectedLibrary === lib.name }"
          @click="selectLibrary(lib.name)"
        >
          <icon-folder class="group-icon folder" />
          <span class="group-name">{{ lib.name }}</span>
          <span class="group-count">（{{ lib.count }}）</span>
        </div>
        <div v-if="libraries.length === 0" class="group-empty">暂无库分组</div>
      </div>
    </div>

    <!-- 右侧内容 -->
    <div class="template-main">
      <a-card class="content-card" :bordered="false">
        <div class="toolbar">
          <a-button v-if="isAdmin" type="primary" class="primary-gradient" @click="openCreate">
            <template #icon><icon-plus /></template>
            新增模版
          </a-button>
        </div>

        <a-table
          :data="filtered"
          :loading="loading"
          :pagination="false"
          row-key="id"
          class="content-table"
        >
          <template #columns>
            <a-table-column title="提示词ID" data-index="promptId" width="120">
              <template #cell="{ record }">
                <span class="prompt-id">{{ record.promptId || '-' }}</span>
              </template>
            </a-table-column>
            <a-table-column title="文章模板名称" data-index="title" />
            <a-table-column title="类型" data-index="type" width="160">
              <template #cell="{ record }">
                <a-tag class="type-tag" :class="record.type === '系统文章模板' ? 'system' : 'custom'">
                  {{ record.type || '自定义' }}
                </a-tag>
              </template>
            </a-table-column>
            <a-table-column title="创建时间" data-index="createdAt" width="170">
              <template #cell="{ record }">
                {{ formatDate(record.createdAt) }}
              </template>
            </a-table-column>
            <a-table-column title="更新时间" data-index="updatedAt" width="170">
              <template #cell="{ record }">
                {{ formatDate(record.updatedAt) }}
              </template>
            </a-table-column>
            <a-table-column v-if="isAdmin" title="操作" width="140">
              <template #cell="{ record }">
                <a-space>
                  <a-button type="text" size="small" class="action-text" @click="openEdit(record)">
                    编辑
                  </a-button>
                  <a-button type="text" size="small" class="action-danger" @click="remove(record)">
                    删除
                  </a-button>
                </a-space>
              </template>
            </a-table-column>
          </template>
        </a-table>
      </a-card>
    </div>

    <a-modal
      v-model:visible="modalVisible"
      :title="editingId ? '编辑模版' : '新增模版'"
      @ok="submit"
      @cancel="modalVisible = false"
      :confirm-loading="submitting"
      :width="640"
    >
      <a-form :model="form" layout="vertical">
        <a-form-item label="文章模板名称" required>
          <a-input v-model="form.title" placeholder="请输入模板名称" allow-clear />
        </a-form-item>
        <a-form-item label="类型">
          <a-select v-model="form.type" placeholder="请选择类型">
            <a-option value="系统文章模板">系统文章模板</a-option>
            <a-option value="自定义">自定义</a-option>
          </a-select>
        </a-form-item>
        <a-form-item label="所属库">
          <a-select v-model="form.library" placeholder="请选择所属库">
            <a-option v-for="lib in libraries" :key="lib.name" :value="lib.name">
              {{ lib.name }}
            </a-option>
          </a-select>
        </a-form-item>
        <a-form-item label="模版正文" required>
          <a-textarea
            v-model="form.content"
            placeholder="在此编写文章模板正文，可使用 {关键词} {品牌} 等占位符"
            :auto-size="{ minRows: 8, maxRows: 16 }"
            allow-clear
          />
        </a-form-item>
      </a-form>
    </a-modal>
  </div>
</template>

<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import {
  IconPlus,
  IconSearch,
  IconFolder
} from '@arco-design/web-vue/es/icon'
import { Message } from '@arco-design/web-vue'
import api from '@/api/index.js'

const loading = ref(false)
const all = ref([])
const libraries = ref([])
const search = ref('')
const selectedLibrary = ref('')
const isAdmin = localStorage.getItem('geo_role') === 'admin'

const filtered = computed(() => {
  let list = all.value
  if (search.value) {
    const kw = search.value.toLowerCase()
    list = list.filter(
      (t) =>
        (t.title || '').toLowerCase().includes(kw) ||
        (t.promptId || '').toLowerCase().includes(kw)
    )
  }
  return list
})

onMounted(async () => {
  await loadLibraries()
  await refresh()
})

async function loadLibraries() {
  try {
    libraries.value = await api.articleTemplateLibraries()
    if (libraries.value.length && !selectedLibrary.value) {
      selectedLibrary.value = libraries.value[0].name
    }
  } catch (e) {
    console.error(e)
  }
}

async function refresh() {
  loading.value = true
  try {
    const params = selectedLibrary.value ? `?library=${encodeURIComponent(selectedLibrary.value)}` : ''
    all.value = await api.articleTemplates(params)
  } finally {
    loading.value = false
  }
}

function selectLibrary(name) {
  selectedLibrary.value = name
  refresh()
}

const modalVisible = ref(false)
const submitting = ref(false)
const editingId = ref(null)
const form = ref({
  title: '',
  type: '系统文章模板',
  library: '',
  content: ''
})

function openCreate() {
  editingId.value = null
  form.value = {
    title: '',
    type: '系统文章模板',
    library: selectedLibrary.value || (libraries.value[0] && libraries.value[0].name) || '平台发布指令',
    content: ''
  }
  modalVisible.value = true
}

function openEdit(record) {
  editingId.value = record.id
  form.value = {
    title: record.title,
    type: record.type || '系统文章模板',
    library: record.library || selectedLibrary.value || '平台发布指令',
    content: record.content || ''
  }
  modalVisible.value = true
}

async function submit() {
  if (!form.value.title) {
    Message.error('文章模板名称必填')
    return
  }
  if (!form.value.content) {
    Message.error('模版正文必填')
    return
  }
  submitting.value = true
  try {
    if (editingId.value) {
      await api.updateArticleTemplate(editingId.value, form.value)
      Message.success('模版已更新')
    } else {
      await api.createArticleTemplate(form.value)
      Message.success('模版已创建')
    }
    modalVisible.value = false
    await loadLibraries()
    await refresh()
  } catch (e) {
    Message.error(e.message || '操作失败')
  } finally {
    submitting.value = false
  }
}

async function remove(record) {
  try {
    await api.deleteArticleTemplate(record.id)
    Message.success('已删除')
    await loadLibraries()
    await refresh()
  } catch (e) {
    Message.error(e.message || '删除失败')
  }
}

function formatDate(str) {
  if (!str) return '-'
  const d = new Date(str)
  if (Number.isNaN(d.getTime())) return str
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
}
</script>

<style scoped>
.template-page {
  display: flex;
  height: 100%;
  overflow: hidden;
}

.template-sidebar {
  width: 260px;
  flex-shrink: 0;
  background: var(--card-bg);
  border-right: 1px solid var(--divider);
  display: flex;
  flex-direction: column;
}

.sidebar-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14px 16px 10px;
  border-bottom: 1px solid var(--divider);
}

.sidebar-title {
  display: flex;
  align-items: baseline;
  gap: 8px;
}

.title-main {
  font-size: 15px;
  font-weight: 600;
  color: var(--text);
}

.title-sub {
  font-size: 13px;
  color: var(--text-3);
}

.add-lib-btn {
  color: var(--text-3);
  padding: 0 4px;
}
.add-lib-btn:hover {
  color: var(--brand-cyan);
  background: transparent;
}

.sidebar-search {
  padding: 12px 16px;
}
.sidebar-input {
  background: rgba(255, 255, 255, 0.04);
  border-radius: 6px;
}
.sidebar-input :deep(.arco-input-wrapper) {
  background: transparent;
  border-color: var(--card-border);
}

.sidebar-groups {
  flex: 1;
  overflow-y: auto;
  padding: 0 12px 12px;
}

.group-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 12px;
  border-radius: 8px;
  cursor: pointer;
  color: var(--text-2);
  font-size: 13px;
  transition: background 0.2s, color 0.2s;
  margin-bottom: 4px;
}
.group-item:hover {
  background: rgba(255, 255, 255, 0.05);
}
.group-item.active {
  background: rgba(59, 108, 255, 0.12);
  color: var(--brand-cyan);
}
.group-item.active .group-count {
  color: var(--brand-cyan);
}

.group-icon {
  font-size: 16px;
  flex-shrink: 0;
}
.group-icon.folder {
  color: #f2c94c;
}
.group-name {
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.group-count {
  color: var(--text-3);
  font-size: 12px;
  flex-shrink: 0;
}
.group-empty {
  padding: 24px 12px;
  text-align: center;
  color: var(--text-3);
  font-size: 13px;
}

.template-main {
  flex: 1;
  min-width: 0;
  overflow: auto;
  padding: 0;
}

.content-card {
  min-height: 100%;
  overflow: hidden;
  background: transparent;
  border-radius: 0;
}

.toolbar {
  display: flex;
  justify-content: flex-end;
  align-items: center;
  padding: 16px 20px 12px;
  border-bottom: 1px solid var(--divider);
}

.content-table :deep(.arco-table-cell) {
  padding: 14px 16px;
}
.content-table :deep(.arco-table-th) {
  color: var(--text-2);
  font-weight: 500;
  background: transparent;
}
.content-table :deep(.arco-table-tr) {
  background: transparent;
}
.content-table :deep(.arco-table-td) {
  background: transparent;
}

.prompt-id {
  color: var(--text-3);
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
}

.type-tag {
  border-radius: 999px;
}
.type-tag.system {
  background: rgba(59, 108, 255, 0.12);
  color: var(--brand-cyan);
  border: 1px solid rgba(59, 108, 255, 0.25);
}
.type-tag.custom {
  background: rgba(255, 255, 255, 0.08);
  color: var(--text-2);
  border: 1px solid var(--card-border);
}

.action-text {
  color: var(--text-3);
  padding: 0 4px;
}
.action-text:hover {
  color: var(--brand-cyan);
  background: transparent;
}
.action-danger {
  color: #f76560;
  padding: 0 4px;
}
.action-danger:hover {
  color: #f76560;
  background: rgba(247, 101, 96, 0.1);
}
</style>
