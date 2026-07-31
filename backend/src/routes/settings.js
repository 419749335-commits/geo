import express from 'express'
import db from '../db.js'
import { requireRole } from '../middleware/auth.js'

const router = express.Router()

// GET /api/v1/settings/monitor-platforms — 仅管理员
router.get('/settings/monitor-platforms', requireRole('admin'), async (req, res) => {
  res.json(await db.all('monitorPlatforms'))
})

// PUT /api/v1/settings/monitor-platforms/:id  —— 切换启用 / 更新用量，仅管理员
router.put('/settings/monitor-platforms/:id', requireRole('admin'), async (req, res) => {
  const id = Number(req.params.id)
  const updated = await db.update('monitorPlatforms', id, req.body || {})
  if (!updated) return res.status(404).json({ message: '平台不存在' })
  res.json(updated)
})

export default router
