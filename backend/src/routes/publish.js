import express from 'express'
import db from '../db.js'
import { getNextScheduledAt, formatDateTimeLocal } from '../services/cron.js'

const router = express.Router()

function nowStamp() {
  const d = new Date()
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`
}

// ===== 发布任务 =====
// GET /api/v1/publish/tasks?kind=article|video&status=xxx
router.get('/publish/tasks', async (req, res) => {
  let list = await db.all('publishTasks')
  const { kind, status } = req.query
  if (kind) list = list.filter((t) => t.kind === kind)
  if (status) list = list.filter((t) => t.status === status)
  res.json(list)
})

// POST /api/v1/publish/tasks
router.post('/publish/tasks', async (req, res) => {
  const { title, kind, channel, status, articleId, creator } = req.body || {}
  if (!title) return res.status(400).json({ message: '任务名称必填' })
  const task = await db.insert('publishTasks', {
    title,
    kind: kind || 'article',
    channel: channel || '',
    status: status || '待发布',
    articleId: articleId || null,
    creator: creator || '系统'
  })
  res.status(201).json(task)
})

// PUT /api/v1/publish/tasks/:id
router.put('/publish/tasks/:id', async (req, res) => {
  const id = Number(req.params.id)
  const updated = await db.update('publishTasks', id, req.body || {})
  if (!updated) return res.status(404).json({ message: '任务不存在' })
  res.json(updated)
})

// DELETE /api/v1/publish/tasks/:id
router.delete('/publish/tasks/:id', async (req, res) => {
  const id = Number(req.params.id)
  const ok = await db.remove('publishTasks', id)
  if (!ok) return res.status(404).json({ message: '任务不存在' })
  res.json({ success: true })
})

// ===== 发布日志 =====
// GET /api/v1/publish/logs?kind=article|video
router.get('/publish/logs', async (req, res) => {
  let list = await db.all('publishLogs')
  const { kind } = req.query
  if (kind) list = list.filter((l) => l.kind === kind)
  res.json(list)
})

// POST /api/v1/publish/logs
router.post('/publish/logs', async (req, res) => {
  const { title, kind, channel, status, message, creator } = req.body || {}
  if (!title) return res.status(400).json({ message: '日志标题必填' })
  const log = await db.insert('publishLogs', {
    title,
    kind: kind || 'article',
    channel: channel || '',
    status: status || '成功',
    message: message || '',
    creator: creator || '系统'
  })
  res.status(201).json(log)
})

// DELETE /api/v1/publish/logs/:id
router.delete('/publish/logs/:id', async (req, res) => {
  const id = Number(req.params.id)
  const ok = await db.remove('publishLogs', id)
  if (!ok) return res.status(404).json({ message: '日志不存在' })
  res.json({ success: true })
})

// ===== 自动发布任务（定时调度） =====
// GET /api/v1/auto-publish/rules
router.get('/auto-publish/rules', async (req, res) => {
  const list = await db.all('autoPublishRules', { userId: req.session.userId })
  res.json(list.sort((a, b) => (b.id || 0) - (a.id || 0)))
})

// POST /api/v1/auto-publish/rules
router.post('/auto-publish/rules', async (req, res) => {
  const { name, enabled, scheduledAt, channelIds, articleIds, executeMode, cycleCron } = req.body || {}
  if (!name) return res.status(400).json({ message: '任务名称必填' })
  if (!Array.isArray(channelIds) || channelIds.length === 0) {
    return res.status(400).json({ message: '请选择发布渠道' })
  }
  const mode = executeMode === 'loop' ? 'loop' : 'once'

  let finalScheduledAt = scheduledAt
  if (mode === 'loop') {
    const cron = (cycleCron || '').trim()
    if (!cron) return res.status(400).json({ message: '循环任务需填写 cron 表达式' })
    const next = getNextScheduledAt(cron)
    if (!next) return res.status(400).json({ message: '无法根据 cron 表达式计算下次执行时间' })
    finalScheduledAt = finalScheduledAt || formatDateTimeLocal(next)
  }
  if (!finalScheduledAt) return res.status(400).json({ message: '发布时间必填' })

  const rule = await db.insert('autoPublishRules', {
    userId: req.session.userId,
    name,
    enabled: !!enabled,
    scheduledAt: finalScheduledAt,
    executeMode: mode,
    cycleCron: mode === 'loop' ? (cycleCron || '') : '',
    channelIds: channelIds.map((id) => Number(id)),
    articleIds: Array.isArray(articleIds) ? articleIds.map((id) => Number(id)) : [],
    status: 'pending',
    createdAt: nowStamp()
  })
  res.status(201).json(rule)
})

// PUT /api/v1/auto-publish/rules/:id
router.put('/auto-publish/rules/:id', async (req, res) => {
  const id = Number(req.params.id)
  const existing = await db.find('autoPublishRules', id)
  if (!existing || existing.userId !== req.session.userId) {
    return res.status(404).json({ message: '任务不存在' })
  }
  const patch = {}
  if (req.body.name !== undefined) patch.name = req.body.name
  if (req.body.enabled !== undefined) patch.enabled = !!req.body.enabled
  if (req.body.scheduledAt !== undefined) patch.scheduledAt = req.body.scheduledAt
  if (req.body.channelIds !== undefined) patch.channelIds = req.body.channelIds.map((id) => Number(id))
  if (req.body.articleIds !== undefined) patch.articleIds = req.body.articleIds.map((id) => Number(id))
  if (req.body.executeMode !== undefined) {
    patch.executeMode = req.body.executeMode === 'loop' ? 'loop' : 'once'
  }
  if (req.body.cycleCron !== undefined) patch.cycleCron = req.body.cycleCron || ''
  // 已执行过的任务禁止再改成未来时间重新 pending（避免重复发布）
  if (req.body.status !== undefined && ['pending', 'completed', 'failed'].includes(req.body.status)) {
    patch.status = req.body.status
  }
  const updated = await db.update('autoPublishRules', id, patch)
  res.json(updated)
})

// DELETE /api/v1/auto-publish/rules/:id
router.delete('/auto-publish/rules/:id', async (req, res) => {
  const id = Number(req.params.id)
  const existing = await db.find('autoPublishRules', id)
  if (!existing || existing.userId !== req.session.userId) {
    return res.status(404).json({ message: '任务不存在' })
  }
  const ok = await db.remove('autoPublishRules', id)
  if (!ok) return res.status(404).json({ message: '任务不存在' })
  res.json({ success: true })
})

export default router
