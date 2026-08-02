import express from 'express'
import db from '../db.js'

const router = express.Router()

const DEFAULT_TIME = '2026-07-28 00:00:00'

function nowStamp() {
  const d = new Date()
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`
}

function normalize(doc) {
  if (!doc) return doc
  return {
    ...doc,
    id: doc.id,
    name: doc.name || '',
    createdAt: doc.createdAt || DEFAULT_TIME,
    updatedAt: doc.updatedAt || doc.createdAt || DEFAULT_TIME,
    status: doc.status || 'pending',
    reason: doc.reason || (doc.status === 'pending' ? '新增或编辑营销目标待审核' : ''),
    compareStatus: doc.compareStatus || ''
  }
}

// GET /api/v1/assets/marketing-goals?status=active|pending
router.get('/assets/marketing-goals', async (req, res) => {
  const status = req.query.status || 'active'
  const rows = await db.all('marketingGoals', { status })
  res.json(rows.map(normalize))
})

// GET /api/v1/assets/marketing-goals/:id
router.get('/assets/marketing-goals/:id', async (req, res) => {
  const id = Number(req.params.id)
  const rec = await db.find('marketingGoals', id)
  if (!rec) return res.status(404).json({ message: '营销目标不存在' })
  res.json(normalize(rec))
})

// POST /api/v1/assets/marketing-goals
router.post('/assets/marketing-goals', async (req, res) => {
  const body = req.body || {}
  const { name } = body
  if (!name || !name.trim()) return res.status(400).json({ message: '营销目标必填' })
  if (name.trim().length > 20) return res.status(400).json({ message: '营销目标最多 20 个字' })

  // 限制最多 10 个目标（仅统计已生效 + 待生效）
  const allActive = await db.all('marketingGoals', { status: 'active' })
  const allPending = await db.all('marketingGoals', { status: 'pending' })
  if (allActive.length + allPending.length >= 10) {
    return res.status(400).json({ message: '系统支持最多 10 个营销目标' })
  }

  const now = nowStamp()
  const rec = await db.insert('marketingGoals', {
    name: name.trim(),
    status: 'pending',
    reason: '新增营销目标待审核',
    compareStatus: '新增',
    createdAt: now,
    updatedAt: now
  })
  res.status(201).json(normalize(rec))
})

// PUT /api/v1/assets/marketing-goals/:id
router.put('/assets/marketing-goals/:id', async (req, res) => {
  const id = Number(req.params.id)
  const body = req.body || {}
  const { name } = body
  const patch = {}

  if ('name' in body) {
    if (!name || !name.trim()) return res.status(400).json({ message: '营销目标必填' })
    if (name.trim().length > 20) return res.status(400).json({ message: '营销目标最多 20 个字' })
    patch.name = name.trim()
  }

  const existing = await db.find('marketingGoals', id)
  if (!existing) return res.status(404).json({ message: '营销目标不存在' })

  patch.status = 'pending'
  patch.reason = '编辑营销目标待审核'
  patch.compareStatus = '更新'
  patch.updatedAt = nowStamp()

  const updated = await db.update('marketingGoals', id, patch)
  if (!updated) return res.status(404).json({ message: '营销目标不存在' })
  const finalRec = await db.find('marketingGoals', id)
  res.json(normalize(finalRec))
})

// PUT /api/v1/assets/marketing-goals/:id/status —— 管理员审核（通过/驳回）
router.put('/assets/marketing-goals/:id/status', async (req, res) => {
  const id = Number(req.params.id)
  const { status, reason } = req.body || {}
  if (!['active', 'rejected'].includes(status)) {
    return res.status(400).json({ message: 'status 必须是 active 或 rejected' })
  }
  const patch = { status, updatedAt: nowStamp() }
  if (status === 'active') {
    patch.reason = ''
    patch.compareStatus = ''
  } else {
    patch.reason = reason || '审核不通过'
  }
  const updated = await db.update('marketingGoals', id, patch)
  if (!updated) return res.status(404).json({ message: '营销目标不存在' })
  const finalRec = await db.find('marketingGoals', id)
  res.json(normalize(finalRec))
})

// DELETE /api/v1/assets/marketing-goals/:id
router.delete('/assets/marketing-goals/:id', async (req, res) => {
  const id = Number(req.params.id)
  const ok = await db.remove('marketingGoals', id)
  if (!ok) return res.status(404).json({ message: '营销目标不存在' })
  res.status(204).send()
})

export default router
