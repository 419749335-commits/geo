import express from 'express'
import db from '../db.js'
import { requireRole } from '../middleware/auth.js'
import { testModel } from '../services/llm.js'

const router = express.Router()

function nowStamp() {
  const d = new Date()
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`
}

function toConfig(m) {
  return {
    provider: (m && m.provider) || 'custom',
    baseUrl: (m && m.baseUrl) || 'https://api.deepseek.com/v1/chat/completions',
    apiKey: (m && m.apiKey) || '',
    model: (m && m.model) || 'deepseek-chat'
  }
}

// API Key 脱敏：仅展示后 4 位
function maskKey(k) {
  if (!k) return ''
  if (String(k).length <= 4) return '****'
  return '****' + String(k).slice(-4)
}

// GET /api/v1/settings/models —— 列出全部模型（admin）
router.get('/settings/models', requireRole('admin'), async (req, res) => {
  const rows = await db.all('models')
  res.json(rows.map((m) => ({ ...m, apiKey: maskKey(m.apiKey) })))
})

// POST /api/v1/settings/models —— 新增模型（admin）
router.post('/settings/models', requireRole('admin'), async (req, res) => {
  const b = req.body || {}
  if (!b.name) return res.status(400).json({ message: '模型名称必填' })
  if (!b.apiKey) return res.status(400).json({ message: 'API Key 必填' })
  if (!b.model) return res.status(400).json({ message: '模型名称（model）必填' })
  const now = nowStamp()
  const rec = await db.insert('models', {
    name: b.name,
    provider: b.provider || 'custom',
    baseUrl: b.baseUrl || 'https://api.deepseek.com/v1/chat/completions',
    apiKey: b.apiKey,
    model: b.model,
    scenario: b.scenario || 'default',
    isDefault: b.isDefault === true,
    enabled: b.enabled !== false,
    status: 'untested',
    createdAt: now,
    updatedAt: now
  })
  res.status(201).json({ ...rec, apiKey: maskKey(rec.apiKey) })
})

// PUT /api/v1/settings/models/:id —— 更新模型（admin）
router.put('/settings/models/:id', requireRole('admin'), async (req, res) => {
  const id = Number(req.params.id)
  const b = req.body || {}
  const payload = { ...b, updatedAt: nowStamp() }
  // 禁止改写创建时间与 id
  delete payload.id
  delete payload.createdAt
  const updated = await db.update('models', id, payload)
  if (!updated) return res.status(404).json({ message: '模型不存在' })
  res.json({ ...updated, apiKey: maskKey(updated.apiKey) })
})

// DELETE /api/v1/settings/models/:id —— 删除模型（admin）
router.delete('/settings/models/:id', requireRole('admin'), async (req, res) => {
  const id = Number(req.params.id)
  const ok = await db.remove('models', id)
  if (!ok) return res.status(404).json({ message: '模型不存在' })
  res.json({ success: true })
})

// POST /api/v1/settings/models/test —— 用请求体配置测试（未保存时也可测，admin）
router.post('/settings/models/test', requireRole('admin'), async (req, res) => {
  const b = req.body || {}
  const result = await testModel(toConfig(b))
  res.json(result)
})

// POST /api/v1/settings/models/:id/test —— 测试已保存模型连通性（admin）
router.post('/settings/models/:id/test', requireRole('admin'), async (req, res) => {
  const id = Number(req.params.id)
  const m = await db.find('models', id)
  if (!m) return res.status(404).json({ message: '模型不存在' })
  const result = await testModel(toConfig(m))
  await db.update('models', id, { status: result.ok ? 'connected' : 'error', updatedAt: nowStamp() }).catch(() => {})
  res.json(result)
})

export default router
