<template>
  <div class="media-channel-page">
    <a-row :gutter="16" class="channel-layout">
      <!-- 左侧平台列表 -->
      <a-col :span="5">
        <div class="platform-list-card">
          <div class="platform-list-title">授权平台</div>
          <div
            v-for="p in PLATFORMS"
            :key="p.key"
            class="platform-item"
            :class="{ active: selectedPlatform === p.key, over: (counts[p.key] || 0) >= 5 }"
            @click="selectedPlatform = p.key"
          >
            <div class="platform-icon" :style="{ background: p.color }">{{ p.label.charAt(0) }}</div>
            <div class="platform-name">{{ p.label }}</div>
            <div class="platform-count">
              <span class="used">{{ counts[p.key] || 0 }}</span>
              <span class="limit">/ {{ LIMIT }}</span>
            </div>
          </div>
        </div>
      </a-col>

      <!-- 右侧账号管理 -->
      <a-col :span="19">
        <a-card class="account-card" :bordered="false">
          <!-- 工具栏 -->
          <div class="account-toolbar">
            <a-input
              v-model="searchRemark"
              placeholder="请输入账号备注"
              allow-clear
              class="toolbar-input"
            >
              <template #prefix><icon-search /></template>
            </a-input>
            <a-input
              v-model="searchName"
              placeholder="请输入账号名称"
              allow-clear
              class="toolbar-input"
            >
              <template #prefix><icon-search /></template>
            </a-input>
            <a-select
              v-model="filterStatus"
              placeholder="授权状态"
              allow-clear
              class="toolbar-select"
            >
              <a-option value="authorized">已授权</a-option>
              <a-option value="unauthorized">未授权</a-option>
              <a-option value="expired">已过期</a-option>
              <a-option value="failed">授权失败</a-option>
            </a-select>
            <a-button type="primary" class="primary-gradient" @click="checkAuth">
              <template #icon><icon-refresh /></template>
              一键检测授权
            </a-button>
            <a-button type="primary" class="primary-gradient" @click="openAdd">
              <template #icon><icon-plus /></template>
              新增账号授权
            </a-button>
          </div>

          <!-- 账号表格 -->
          <a-table :data="filteredList" :pagination="false" row-key="id" class="account-table">
            <template #columns>
              <a-table-column title="序号" width="70">
                <template #cell="{ rowIndex }">{{ rowIndex + 1 }}</template>
              </a-table-column>
              <a-table-column title="账号备注" data-index="remark">
                <template #cell="{ record }">{{ record.remark || '—' }}</template>
              </a-table-column>
              <a-table-column title="账密信息" data-index="credentials" ellipsis>
                <template #cell="{ record }">
                  <span class="credential-mask">{{ maskCredential(record.credentials) }}</span>
                </template>
              </a-table-column>
              <a-table-column title="账号信息" data-index="accountInfo" ellipsis>
                <template #cell="{ record }">{{ record.accountInfo || '—' }}</template>
              </a-table-column>
              <a-table-column title="AppKey（AppID）" data-index="appKey" ellipsis>
                <template #cell="{ record }">
                  <span class="credential-mask">{{ maskCredential(record.appKey) }}</span>
                </template>
              </a-table-column>
              <a-table-column title="AppSecret" data-index="appSecret" ellipsis>
                <template #cell="{ record }">
                  <span class="credential-mask">{{ maskSecret(record.appSecret) }}</span>
                </template>
              </a-table-column>
              <a-table-column title="授权状态" data-index="authStatus" width="120">
                <template #cell="{ record }">
                  <span class="status-badge" :class="statusClass(record.authStatus)">
                    {{ statusLabel(record.authStatus) }}
                  </span>
                </template>
              </a-table-column>
              <a-table-column title="操作" width="160" fixed="right">
                <template #cell="{ record }">
                  <a-space>
                    <a-button type="text" class="action-edit" @click="openEdit(record)">编辑</a-button>
                    <a-button type="text" class="action-delete" @click="remove(record)">删除</a-button>
                  </a-space>
                </template>
              </a-table-column>
            </template>
          </a-table>
          <a-empty v-if="!filteredList.length" description="暂无数据" style="padding: 40px 0" />

          <!-- 平台说明 -->
          <div class="platform-tips">
            <div class="tips-title">
              <span class="tips-icon" :style="{ background: currentPlatform.color }">{{ currentPlatform.label.charAt(0) }}</span>
              {{ currentPlatform.label }}平台说明：
            </div>
            <div class="tips-body">
              <p>1. {{ currentPlatform.label }}账号需提前前往{{ currentPlatform.label }}主页进行注册，<a :href="currentPlatform.homeUrl" target="_blank" class="tips-link">点击前往平台主页 &gt;&gt;</a></p>
              <p>2. {{ currentPlatform.label }}注册流程，<a href="javascript:void(0)" class="tips-link">点击查看 &gt;&gt;</a></p>
            </div>
          </div>
        </a-card>
      </a-col>
    </a-row>

    <!-- 新增/编辑弹窗 -->
    <a-modal
      v-model:visible="modalVisible"
      :title="isEdit ? '编辑账号授权' : '新增账号授权'"
      :mask-closable="false"
      :esc-to-close="false"
      @ok="save"
      @cancel="closeModal"
    >
      <a-form :model="form" layout="vertical" class="account-form">
        <a-form-item label="授权平台" required>
          <a-select v-model="form.platform" placeholder="请选择平台" :disabled="isEdit">
            <a-option v-for="p in PLATFORMS" :key="p.key" :value="p.key">{{ p.label }}</a-option>
          </a-select>
        </a-form-item>
        <a-form-item label="账号备注">
          <a-input v-model="form.remark" placeholder="例如：官方主号 / 运营小号" />
        </a-form-item>
        <a-form-item label="账号名称" required>
          <a-input v-model="form.accountName" placeholder="登录账号 / 手机号 / 邮箱" />
        </a-form-item>
        <a-form-item label="账密信息" required>
          <a-input-password v-model="form.credentials" placeholder="密码 / Token / Cookie" />
        </a-form-item>
        <a-form-item label="账号信息">
          <a-input v-model="form.accountInfo" placeholder="平台昵称 / 账号ID / 主页链接" />
        </a-form-item>
        <a-form-item label="AppKey（AppID / 应用ID）" required>
          <a-input v-model="form.appKey" placeholder="微信公众号开发者ID（AppID），发布必填" />
        </a-form-item>
        <a-form-item label="AppSecret" required>
          <a-input-password v-model="form.appSecret" placeholder="微信公众号开发者密钥（AppSecret），发布必填" />
        </a-form-item>
        <a-form-item label="授权状态">
          <a-select v-model="form.authStatus" placeholder="请选择">
            <a-option value="authorized">已授权</a-option>
            <a-option value="unauthorized">未授权</a-option>
            <a-option value="expired">已过期</a-option>
            <a-option value="failed">授权失败</a-option>
          </a-select>
        </a-form-item>
      </a-form>
    </a-modal>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted, watch } from 'vue'
import { Message, Modal } from '@arco-design/web-vue'
import { IconSearch, IconPlus, IconRefresh } from '@arco-design/web-vue/es/icon'
import api from '@/api/index.js'

const LIMIT = 5

const PLATFORMS = [
  { key: '今日头条', label: '今日头条', color: '#3b6cff', homeUrl: 'https://www.toutiao.com' },
  { key: '百家号', label: '百家号', color: '#34d399', homeUrl: 'https://baijiahao.baidu.com' },
  { key: '微信公众号', label: '微信公众号', color: '#10b981', homeUrl: 'https://mp.weixin.qq.com' },
  { key: '搜狐号', label: '搜狐号', color: '#fb923c', homeUrl: 'https://mp.sohu.com' },
  { key: '小红书', label: '小红书', color: '#f87171', homeUrl: 'https://www.xiaohongshu.com' },
  { key: '网易号', label: '网易号', color: '#a78bfa', homeUrl: 'https://mp.163.com' },
  { key: '哔哩哔哩', label: '哔哩哔哩', color: '#a78bfa', homeUrl: 'https://member.bilibili.com' },
  { key: '企鹅号', label: '企鹅号', color: '#fbbf24', homeUrl: 'https://om.qq.com' },
  { key: '值得买', label: '值得买', color: '#fb923c', homeUrl: 'https://www.smzdm.com' },
  { key: '抖音', label: '抖音', color: '#1f2937', homeUrl: 'https://creator.douyin.com' },
  { key: '快手', label: '快手', color: '#fb923c', homeUrl: 'https://cp.kuaishou.com' },
  { key: '携程', label: '携程', color: '#3b6cff', homeUrl: 'https://m.ctrip.com' }
]

const STATUS_MAP = {
  authorized: { label: '已授权', cls: 'status-success' },
  unauthorized: { label: '未授权', cls: 'status-muted' },
  expired: { label: '已过期', cls: 'status-warning' },
  failed: { label: '授权失败', cls: 'status-error' }
}

const loading = ref(false)
const selectedPlatform = ref(PLATFORMS[0].key)
const searchRemark = ref('')
const searchName = ref('')
const filterStatus = ref('')
const counts = ref({})
const list = ref([])

const currentPlatform = computed(() => PLATFORMS.find((p) => p.key === selectedPlatform.value) || PLATFORMS[0])

const filteredList = computed(() => {
  return list.value.filter((item) => {
    const matchPlatform = item.platform === selectedPlatform.value
    const matchRemark = !searchRemark.value || (item.remark || '').toLowerCase().includes(searchRemark.value.toLowerCase())
    const matchName = !searchName.value || (item.accountName || '').toLowerCase().includes(searchName.value.toLowerCase())
    const matchStatus = !filterStatus.value || item.authStatus === filterStatus.value
    return matchPlatform && matchRemark && matchName && matchStatus
  })
})

function statusLabel(s) { return STATUS_MAP[s]?.label || '未授权' }
function statusClass(s) { return STATUS_MAP[s]?.cls || 'status-muted' }
function maskCredential(v) {
  const s = String(v || '')
  if (!s) return '—'
  if (s.length <= 4) return '****'
  return s.slice(0, 2) + '****' + s.slice(-2)
}
function maskSecret(v) {
  const s = String(v || '')
  if (!s) return '—'
  if (s.length <= 6) return '********'
  return s.slice(0, 3) + '********' + s.slice(-3)
}

async function load() {
  loading.value = true
  try {
    const res = await api.mediaAccounts({ platform: selectedPlatform.value })
    counts.value = res.counts || {}
    list.value = res.list || []
  } catch (e) {
    Message.error(e.message || '加载授权账号失败')
  } finally {
    loading.value = false
  }
}

watch(selectedPlatform, () => {
  searchRemark.value = ''
  searchName.value = ''
  filterStatus.value = ''
  load()
})

onMounted(load)

// 弹窗
const modalVisible = ref(false)
const isEdit = ref(false)
const editingId = ref(null)
const form = reactive({
  platform: '',
  remark: '',
  accountName: '',
  credentials: '',
  accountInfo: '',
  appKey: '',
  appSecret: '',
  authStatus: 'unauthorized'
})

function resetForm() {
  form.platform = selectedPlatform.value
  form.remark = ''
  form.accountName = ''
  form.credentials = ''
  form.accountInfo = ''
  form.appKey = ''
  form.appSecret = ''
  form.authStatus = 'unauthorized'
}

function openAdd() {
  if ((counts.value[selectedPlatform.value] || 0) >= LIMIT) {
    Message.warning(`${selectedPlatform.value} 最多绑定 ${LIMIT} 个账号`)
    return
  }
  isEdit.value = false
  editingId.value = null
  resetForm()
  modalVisible.value = true
}

function openEdit(record) {
  isEdit.value = true
  editingId.value = record.id
  Object.assign(form, {
    platform: record.platform,
    remark: record.remark || '',
    accountName: record.accountName || '',
    credentials: record.credentials || '',
    accountInfo: record.accountInfo || '',
    appKey: record.appKey || '',
    appSecret: record.appSecret || '',
    authStatus: record.authStatus || 'unauthorized'
  })
  modalVisible.value = true
}

function closeModal() {
  modalVisible.value = false
}

async function save() {
  if (!form.accountName.trim()) {
    Message.warning('请输入账号名称')
    return
  }
  if (!form.appKey.trim()) {
    Message.warning('请输入 AppKey / AppID（发布必填）')
    return
  }
  if (!form.appSecret.trim()) {
    Message.warning('请输入 AppSecret（发布必填）')
    return
  }
  // 微信公众号：appid 必须是 wx 开头的 18 位
  if (form.platform === '微信公众号' && !/^wx[a-f0-9]{16}$/i.test(form.appKey.trim())) {
    Message.warning('微信公众号 AppID 格式不正确，应为 wx 开头的 18 位字符串')
    return
  }
  try {
    if (isEdit.value) {
      await api.updateMediaAccount(editingId.value, {
        remark: form.remark,
        accountName: form.accountName,
        credentials: form.credentials,
        accountInfo: form.accountInfo,
        appKey: form.appKey,
        appSecret: form.appSecret,
        authStatus: form.authStatus
      })
      Message.success('账号已更新')
    } else {
      await api.createMediaAccount({
        platform: form.platform,
        remark: form.remark,
        accountName: form.accountName,
        credentials: form.credentials,
        accountInfo: form.accountInfo,
        appKey: form.appKey,
        appSecret: form.appSecret,
        authStatus: form.authStatus
      })
      Message.success('账号已添加')
    }
    closeModal()
    await load()
  } catch (e) {
    Message.error(e.message || '保存失败')
  }
}

function remove(record) {
  Modal.confirm({
    title: '确认删除',
    content: `确定删除「${record.platform}」的账号「${record.accountName || record.remark || ''}」吗？`,
    onOk: async () => {
      try {
        await api.deleteMediaAccount(record.id)
        Message.success('已删除')
        await load()
      } catch (e) {
        Message.error(e.message || '删除失败')
      }
    }
  })
}

async function checkAuth() {
  if (!filteredList.value.length) {
    Message.info('当前没有可检测的账号')
    return
  }
  try {
    const ids = filteredList.value.map((r) => r.id)
    await api.checkMediaAccountAuth(ids)
    Message.success('授权检测完成')
    await load()
  } catch (e) {
    Message.error(e.message || '检测失败')
  }
}
</script>

<style scoped>
.media-channel-page {
  padding: 0 4px;
}
.channel-layout {
  min-height: 560px;
}

/* 左侧平台列表 */
.platform-list-card {
  background: var(--card-bg);
  border: 1px solid var(--card-border);
  border-radius: var(--radius);
  padding: 16px 12px;
}
.platform-list-title {
  font-size: 15px;
  font-weight: 600;
  color: var(--text);
  margin-bottom: 12px;
  padding-left: 8px;
}
.platform-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px;
  border-radius: 10px;
  cursor: pointer;
  transition: all 0.2s ease;
  margin-bottom: 4px;
  color: var(--text-2);
}
.platform-item:hover {
  background: rgba(59, 108, 255, 0.1);
}
.platform-item.active {
  background: linear-gradient(90deg, rgba(59, 108, 255, 0.22) 0%, rgba(34, 211, 238, 0.12) 100%);
  color: #fff;
  box-shadow: inset 3px 0 0 var(--brand-cyan);
}
.platform-item.over .limit {
  color: #f87171;
}
.platform-icon {
  width: 28px;
  height: 28px;
  border-radius: 6px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #fff;
  font-size: 13px;
  font-weight: 700;
  flex-shrink: 0;
}
.platform-name {
  flex: 1;
  font-size: 14px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.platform-count {
  font-size: 12px;
  flex-shrink: 0;
}
.platform-count .used {
  color: var(--brand-cyan);
  font-weight: 600;
}
.platform-count .limit {
  color: var(--text-3);
}

/* 右侧 */
.account-card {
  min-height: 560px;
}
.account-toolbar {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 4px 4px 16px;
  flex-wrap: wrap;
}
.toolbar-input {
  width: 180px;
}
.toolbar-select {
  width: 130px;
}
.account-table :deep(.arco-table-cell) {
  padding: 14px 16px;
}
.credential-mask {
  font-family: monospace;
  color: var(--text-2);
}
.action-edit {
  color: var(--brand-cyan);
  padding: 0 4px;
}
.action-edit:hover {
  background: transparent;
  color: #6ee7b7;
}
.action-delete {
  color: #f87171;
  padding: 0 4px;
}
.action-delete:hover {
  background: transparent;
  color: #fca5a5;
}

/* 平台说明 */
.platform-tips {
  margin-top: 16px;
  padding: 16px;
  background: rgba(59, 108, 255, 0.06);
  border: 1px solid rgba(59, 108, 255, 0.15);
  border-radius: var(--radius);
}
.tips-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-weight: 600;
  color: var(--text);
  margin-bottom: 8px;
}
.tips-icon {
  width: 22px;
  height: 22px;
  border-radius: 5px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #fff;
  font-size: 12px;
  font-weight: 700;
}
.tips-body {
  color: var(--text-2);
  font-size: 13px;
  line-height: 1.8;
  padding-left: 30px;
}
.tips-body p {
  margin: 0;
}
.tips-link {
  color: var(--brand-cyan);
}
.tips-link:hover {
  text-decoration: underline;
}

/* 弹窗表单 */
.account-form {
  padding: 4px 0;
}
</style>
