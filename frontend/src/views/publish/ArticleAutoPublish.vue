<template>
  <div class="page-container">
    <div class="page-header">
      <div>
        <h2>文章自动发布</h2>
        <div class="sub">配置任务后，系统将在指定时间自动发布文章到指定渠道</div>
      </div>
    </div>

    <a-card class="content-card" :bordered="false">
      <div class="toolbar">
        <a-space>
          <a-button type="primary" class="primary-gradient" @click="openCreate">
            <template #icon><icon-plus /></template>
            新建任务
          </a-button>
        </a-space>
        <a-input
          v-model="search"
          placeholder="搜索任务名称"
          allow-clear
          class="search-input"
          style="width: 240px"
        >
          <template #prefix><icon-search /></template>
        </a-input>
      </div>

      <a-table :data="filtered" :loading="loading" :pagination="false" row-key="id" class="content-table">
        <template #columns>
          <a-table-column title="任务名称" data-index="name" />
          <a-table-column title="执行模式" width="120">
            <template #cell="{ record }">
              <span>{{ record.executeMode === 'loop' ? '循环执行' : '单次执行' }}</span>
            </template>
          </a-table-column>
          <a-table-column title="执行时间 / 周期" width="220">
            <template #cell="{ record }">
              <div v-if="record.executeMode === 'loop'" class="cycle-info">
                <div>{{ cronDesc(record.cycleCron) }}</div>
                <div class="next-run">下次：{{ formatTime(nextTimeFor(record)) || '—' }}</div>
              </div>
              <div v-else>{{ formatTime(record.scheduledAt) || '—' }}</div>
            </template>
          </a-table-column>
          <a-table-column title="发布渠道" data-index="channelIds" width="260">
            <template #cell="{ record }">
              <a-space wrap>
                <a-tag v-for="c in channelLabels(record.channelIds)" :key="c" class="ch-tag">{{ c }}</a-tag>
                <span v-if="!record.channelIds || !record.channelIds.length" class="muted">未配置</span>
              </a-space>
            </template>
          </a-table-column>
          <a-table-column title="状态" data-index="status" width="100">
            <template #cell="{ record }">
              <span class="status-dot" :class="statusClass(record.status)">{{ statusLabel(record.status) }}</span>
            </template>
          </a-table-column>
          <a-table-column title="启用" data-index="enabled" width="100">
            <template #cell="{ record }">
              <a-switch :model-value="record.enabled" @change="(v) => toggle(record, v)" />
            </template>
          </a-table-column>
          <a-table-column title="操作" width="160">
            <template #cell="{ record }">
              <a-space>
                <a-button type="text" size="small" class="action-text" @click="openEdit(record)">编辑</a-button>
                <a-button type="text" size="small" class="action-danger" @click="remove(record)">删除</a-button>
              </a-space>
            </template>
          </a-table-column>
        </template>
      </a-table>
    </a-card>

    <a-modal
      v-model:visible="modalVisible"
      :title="editingId ? '编辑任务' : '新建任务'"
      @ok="submit"
      @cancel="modalVisible = false"
      :confirm-loading="submitting"
    >
      <a-form :model="form" layout="vertical">
        <a-form-item label="任务名称" required>
          <a-input v-model="form.name" placeholder="自动生成，可修改" allow-clear />
        </a-form-item>
        <a-form-item label="执行模式" required>
          <a-select v-model="form.executeMode">
            <a-option value="once">单次执行</a-option>
            <a-option value="loop">循环执行</a-option>
          </a-select>
        </a-form-item>
        <a-form-item v-if="form.executeMode === 'once'" label="发布时间" required>
          <a-date-picker
            v-model="form.scheduledAt"
            show-time
            format="YYYY-MM-DD HH:mm"
            value-format="YYYY-MM-DDTHH:mm:00"
            placeholder="选择发布的日期和时间"
            style="width: 100%"
          />
        </a-form-item>
        <template v-else>
          <a-form-item label="循环周期" required>
            <a-select v-model="form.cycleType">
              <a-option value="daily">每天</a-option>
              <a-option value="weekly">每周</a-option>
              <a-option value="monthly">每月</a-option>
              <a-option value="custom">自定义 cron</a-option>
            </a-select>
          </a-form-item>
          <a-form-item v-if="form.cycleType === 'daily'" label="每天执行时间" required>
            <a-time-picker
              v-model="form.cycleTime"
              format="HH:mm"
              value-format="HH:mm"
              placeholder="选择时间"
              style="width: 100%"
            />
          </a-form-item>
          <a-form-item v-if="form.cycleType === 'weekly'" label="每周执行时间" required>
            <a-space>
              <a-select v-model="form.cycleWeekday" style="width: 120px">
                <a-option v-for="w in weekdays" :key="w.value" :value="w.value">{{ w.label }}</a-option>
              </a-select>
              <a-time-picker
                v-model="form.cycleTime"
                format="HH:mm"
                value-format="HH:mm"
                placeholder="选择时间"
              />
            </a-space>
          </a-form-item>
          <a-form-item v-if="form.cycleType === 'monthly'" label="每月执行时间" required>
            <a-space>
              <a-select v-model="form.cycleMonthday" style="width: 120px">
                <a-option v-for="day in monthDays" :key="day" :value="day">{{ day }}日</a-option>
              </a-select>
              <a-time-picker
                v-model="form.cycleTime"
                format="HH:mm"
                value-format="HH:mm"
                placeholder="选择时间"
              />
            </a-space>
          </a-form-item>
          <a-form-item v-if="form.cycleType === 'custom'" label="Cron 表达式" required>
            <a-input v-model="form.cycleCron" placeholder="如：0 9 * * * 表示每天9点" />
            <div class="form-tip">格式：分 时 日 月 周（例如 30 14 * * 1 表示每周一 14:30）</div>
          </a-form-item>
        </template>
        <a-form-item label="发布渠道" required>
          <a-select v-model="form.channelIds" multiple placeholder="选择已授权的平台账号">
            <a-option v-for="acc in authorizedAccounts" :key="acc.id" :value="acc.id">
              {{ acc.platform }} / {{ acc.accountName }}
            </a-option>
          </a-select>
        </a-form-item>
        <a-form-item label="关联文章">
          <a-select v-model="form.articleIds" multiple placeholder="可选，不选则到点时自动发布最新已确认文章">
            <a-option v-for="a in confirmableArticles" :key="a.id" :value="a.id">
              {{ a.title }}
            </a-option>
          </a-select>
        </a-form-item>
        <a-form-item label="是否启用">
          <a-switch v-model="form.enabled" />
        </a-form-item>
      </a-form>
    </a-modal>
  </div>
</template>

<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { IconPlus, IconSearch } from '@arco-design/web-vue/es/icon'
import { Message } from '@arco-design/web-vue'
import api from '@/api/index.js'

const weekdays = [
  { value: 0, label: '周日' },
  { value: 1, label: '周一' },
  { value: 2, label: '周二' },
  { value: 3, label: '周三' },
  { value: 4, label: '周四' },
  { value: 5, label: '周五' },
  { value: 6, label: '周六' }
]
const monthDays = Array.from({ length: 31 }, (_, i) => i + 1)

const loading = ref(false)
const all = ref([])
const search = ref('')
const authorizedAccounts = ref([])
const confirmableArticles = ref([])

const filtered = computed(() => {
  if (!search.value) return all.value
  const kw = search.value.toLowerCase()
  return all.value.filter((v) => (v.name || '').toLowerCase().includes(kw))
})

onMounted(async () => {
  loading.value = true
  try {
    const [rules, accounts, articles] = await Promise.all([
      api.autoPublishRules(),
      api.mediaAccounts(),
      api.articles()
    ])
    all.value = rules
    authorizedAccounts.value = (accounts.list || []).filter((a) => a.authStatus === 'authorized')
    confirmableArticles.value = articles.filter((a) => a.status === '已确认' || a.status === '待发布')
  } finally {
    loading.value = false
  }
})

const modalVisible = ref(false)
const submitting = ref(false)
const editingId = ref(null)
const form = ref({
  name: '',
  scheduledAt: '',
  executeMode: 'once',
  cycleType: 'daily',
  cycleTime: '09:00',
  cycleWeekday: 1,
  cycleMonthday: 1,
  cycleCron: '0 9 * * *',
  channelIds: [],
  articleIds: [],
  enabled: true
})

function defaultScheduledAt() {
  const d = new Date(Date.now() + 60 * 60 * 1000)
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:00:00`
}

function formatTime(v) {
  if (!v) return ''
  const d = new Date(v)
  if (Number.isNaN(d.getTime())) return v
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`
}

function formatDateTimeLocal(date) {
  const d = new Date(date)
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}:00`
}

function generateTaskName() {
  const time = form.value.cycleTime || '09:00'
  if (form.value.executeMode === 'once') {
    const t = formatTime(form.value.scheduledAt) || formatTime(new Date())
    return `发布任务 ${t}`
  }
  if (form.value.cycleType === 'daily') return `发布任务 每天 ${time}`
  if (form.value.cycleType === 'weekly') {
    const w = weekdays.find((x) => x.value === form.value.cycleWeekday)
    return `发布任务 每周${w?.label || ''} ${time}`
  }
  if (form.value.cycleType === 'monthly') return `发布任务 每月${form.value.cycleMonthday}日 ${time}`
  if (form.value.cycleType === 'custom') return `发布任务 自定义周期`
  return '发布任务'
}

function isDefaultName(name) {
  return /^发布任务/.test(name || '')
}

function buildCron() {
  const [h, m] = (form.value.cycleTime || '09:00').split(':').map(Number)
  if (form.value.cycleType === 'daily') return `${m} ${h} * * *`
  if (form.value.cycleType === 'weekly') return `${m} ${h} * * ${form.value.cycleWeekday}`
  if (form.value.cycleType === 'monthly') return `${m} ${h} ${form.value.cycleMonthday} * *`
  const cron = (form.value.cycleCron || '').trim()
  return cron || '0 9 * * *'
}

function parseCronToForm(cron) {
  if (!cron) {
    return { cycleType: 'daily', cycleTime: '09:00', cycleWeekday: 1, cycleMonthday: 1, cycleCron: '0 9 * * *' }
  }
  const parts = cron.trim().split(/\s+/)
  const [min, hour, dom, mon, dow] = parts
  const time = `${String(Number(hour)).padStart(2, '0')}:${String(Number(min)).padStart(2, '0')}`
  if (dom === '*' && mon === '*' && dow === '*') {
    return { cycleType: 'daily', cycleTime: time, cycleWeekday: 1, cycleMonthday: 1, cycleCron: cron }
  }
  if (dom === '*' && mon === '*' && /^\d+$/.test(dow)) {
    return { cycleType: 'weekly', cycleTime: time, cycleWeekday: Number(dow), cycleMonthday: 1, cycleCron: cron }
  }
  if (/^\d+$/.test(dom) && mon === '*' && dow === '*') {
    return { cycleType: 'monthly', cycleTime: time, cycleWeekday: 1, cycleMonthday: Number(dom), cycleCron: cron }
  }
  return { cycleType: 'custom', cycleTime: time, cycleWeekday: 1, cycleMonthday: 1, cycleCron: cron }
}

function parseCronField(field, min, max) {
  const set = new Set()
  if (field === '*') {
    for (let i = min; i <= max; i++) set.add(i)
    return set
  }
  const parts = field.split(',')
  for (const part of parts) {
    if (part.includes('/')) {
      let [range, step] = part.split('/')
      step = Number(step)
      const [s, e] = range.includes('-') ? range.split('-').map(Number) : (range === '*' ? [min, max] : [Number(range), max])
      for (let i = s; i <= e; i += step) set.add(i)
    } else if (part.includes('-')) {
      const [s, e] = part.split('-').map(Number)
      for (let i = s; i <= e; i++) set.add(i)
    } else {
      set.add(Number(part))
    }
  }
  return set
}

function matchCron(cron, date) {
  const [min, hour, dom, mon, dow] = cron.trim().split(/\s+/)
  const m = parseCronField(min, 0, 59)
  const h = parseCronField(hour, 0, 23)
  const d = parseCronField(dom, 1, 31)
  const mo = parseCronField(mon, 1, 12)
  const dw = parseCronField(dow, 0, 7)
  return (
    m.has(date.getMinutes()) &&
    h.has(date.getHours()) &&
    d.has(date.getDate()) &&
    mo.has(date.getMonth() + 1) &&
    dw.has(date.getDay())
  )
}

function getNextScheduledAt(cron, base = new Date()) {
  const d = new Date(base.getTime() + 60 * 1000)
  d.setSeconds(0)
  d.setMilliseconds(0)
  for (let i = 0; i < 366 * 24 * 60; i++) {
    if (matchCron(cron, d)) return new Date(d)
    d.setMinutes(d.getMinutes() + 1)
  }
  return null
}

function nextTimeFor(record) {
  if (record.executeMode !== 'loop' || !record.cycleCron) return record.scheduledAt
  if (record.status === 'failed') return ''
  const base = record.scheduledAt && new Date(record.scheduledAt) > new Date() ? record.scheduledAt : new Date()
  return getNextScheduledAt(record.cycleCron, base)
}

function cronDesc(cron) {
  if (!cron) return '—'
  const parsed = parseCronToForm(cron)
  if (parsed.cycleType === 'daily') return `每天 ${parsed.cycleTime}`
  if (parsed.cycleType === 'weekly') {
    const w = weekdays.find((x) => x.value === parsed.cycleWeekday)
    return `每周${w?.label || ''} ${parsed.cycleTime}`
  }
  if (parsed.cycleType === 'monthly') return `每月${parsed.cycleMonthday}日 ${parsed.cycleTime}`
  return cron
}

watch(
  () => [
    form.value.executeMode,
    form.value.scheduledAt,
    form.value.cycleType,
    form.value.cycleTime,
    form.value.cycleWeekday,
    form.value.cycleMonthday,
    form.value.cycleCron
  ],
  () => {
    if (!editingId.value && (!form.value.name || isDefaultName(form.value.name))) {
      form.value.name = generateTaskName()
    }
  },
  { deep: true }
)

function channelLabels(ids) {
  if (!Array.isArray(ids)) return []
  return ids
    .map((id) => {
      const acc = authorizedAccounts.value.find((a) => String(a.id) === String(id))
      return acc ? `${acc.platform}/${acc.accountName}` : `ID:${id}`
    })
    .filter(Boolean)
}

function statusLabel(s) {
  const map = { pending: '待执行', completed: '已完成', failed: '失败', running: '执行中' }
  return map[s] || '待执行'
}
function statusClass(s) {
  const map = { pending: 'status-pending', completed: 'status-success', failed: 'status-error', running: 'status-running' }
  return map[s] || 'status-pending'
}

function openCreate() {
  editingId.value = null
  const base = defaultScheduledAt()
  form.value = {
    name: '',
    scheduledAt: base,
    executeMode: 'once',
    cycleType: 'daily',
    cycleTime: '09:00',
    cycleWeekday: 1,
    cycleMonthday: 1,
    cycleCron: '0 9 * * *',
    channelIds: [],
    articleIds: [],
    enabled: true
  }
  form.value.name = generateTaskName()
  modalVisible.value = true
}

function openEdit(record) {
  editingId.value = record.id
  const parsed = parseCronToForm(record.cycleCron)
  form.value = {
    name: record.name || '',
    scheduledAt: record.scheduledAt || '',
    executeMode: record.executeMode || 'once',
    cycleType: parsed.cycleType,
    cycleTime: parsed.cycleTime,
    cycleWeekday: parsed.cycleWeekday,
    cycleMonthday: parsed.cycleMonthday,
    cycleCron: parsed.cycleCron,
    channelIds: Array.isArray(record.channelIds) ? [...record.channelIds] : [],
    articleIds: Array.isArray(record.articleIds) ? [...record.articleIds] : [],
    enabled: !!record.enabled
  }
  modalVisible.value = true
}

async function submit() {
  if (!form.value.name) {
    Message.error('任务名称必填')
    return
  }
  if (!form.value.channelIds || form.value.channelIds.length === 0) {
    Message.error('请选择发布渠道')
    return
  }

  let scheduledAt = form.value.scheduledAt
  let cycleCron = ''
  const executeMode = form.value.executeMode

  if (executeMode === 'once') {
    if (!scheduledAt) {
      Message.error('请选择发布时间')
      return
    }
    if (new Date(scheduledAt).getTime() <= Date.now()) {
      Message.error('发布时间必须晚于当前时间')
      return
    }
  } else {
    cycleCron = buildCron()
    if (!cycleCron) {
      Message.error('请输入循环周期')
      return
    }
    const next = getNextScheduledAt(cycleCron)
    if (!next) {
      Message.error('无法计算下次执行时间，请检查 cron 表达式')
      return
    }
    scheduledAt = formatDateTimeLocal(next)
  }

  submitting.value = true
  try {
    const payload = {
      name: form.value.name,
      scheduledAt,
      executeMode,
      cycleCron,
      channelIds: form.value.channelIds.map((id) => Number(id)),
      articleIds: (form.value.articleIds || []).map((id) => Number(id)),
      enabled: form.value.enabled
    }
    if (editingId.value) {
      await api.updateAutoPublishRule(editingId.value, payload)
      Message.success('已更新')
    } else {
      await api.createAutoPublishRule(payload)
      Message.success('已创建')
    }
    modalVisible.value = false
    all.value = await api.autoPublishRules()
  } catch (e) {
    Message.error(e.message || '操作失败')
  } finally {
    submitting.value = false
  }
}

async function toggle(record, val) {
  try {
    await api.updateAutoPublishRule(record.id, { enabled: val })
    record.enabled = val
    Message.success(val ? '已启用' : '已停用')
  } catch (e) {
    Message.error(e.message || '操作失败')
  }
}

async function remove(record) {
  try {
    await api.deleteAutoPublishRule(record.id)
    Message.success('已删除')
    all.value = await api.autoPublishRules()
  } catch (e) {
    Message.error(e.message || '删除失败')
  }
}
</script>

<style scoped>
.content-card { overflow: hidden; }
.toolbar {
  display: flex; justify-content: space-between; align-items: center;
  padding: 16px 20px 12px; border-bottom: 1px solid var(--divider);
}
.content-table :deep(.arco-table-cell) { padding: 14px 16px; }
.ch-tag {
  background: rgba(59, 108, 255, 0.12);
  color: var(--brand-cyan);
  border: 1px solid rgba(59, 108, 255, 0.25);
  border-radius: 999px;
}
.muted { color: var(--text-3); font-size: 13px; }
.action-text { color: var(--text-3); padding: 0 4px; }
.action-text:hover { color: var(--brand-cyan); background: transparent; }
.action-danger { color: #f76560; padding: 0 4px; }
.action-danger:hover { color: #f76560; background: rgba(247, 101, 96, 0.1); }
.status-dot {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
}
.status-dot::before {
  content: '';
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: currentColor;
}
.status-pending { color: var(--brand-cyan); }
.status-success { color: #34d399; }
.status-error { color: #f87171; }
.status-running { color: #fbbf24; }
.cycle-info .next-run {
  color: var(--text-3);
  font-size: 12px;
  margin-top: 2px;
}
.form-tip {
  color: var(--text-3);
  font-size: 12px;
  margin-top: 4px;
}
</style>
