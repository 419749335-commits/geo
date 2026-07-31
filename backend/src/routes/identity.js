import express from 'express'
import db from '../db.js'
import { requireRole } from '../middleware/auth.js'

const router = express.Router()

function nowStamp() {
  const d = new Date()
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`
}

// 企业获取自己的认证信息（无则返回 null）
router.get('/identity/certification', async (req, res) => {
  const list = await db.all('certifications')
  const cert = list.find((c) => c.userId === req.session.userId) || null
  res.json(cert)
})

// 企业提交 / 重新提交认证
router.post('/identity/certification', async (req, res) => {
  const { name, type, licenseName, licenseData } = req.body || {}
  if (!name || !licenseData) {
    return res.status(400).json({ message: '企业名称与营业执照必填' })
  }
  const list = await db.all('certifications')
  const existing = list.find((c) => c.userId === req.session.userId)
  const record = {
    userId: req.session.userId,
    company: name,
    name,
    type: type === 'personal' ? 'personal' : 'enterprise',
    licenseName: licenseName || '',
    licenseData: licenseData || '', // base64 data URL
    status: 'pending',
    submittedAt: nowStamp(),
    reviewer: null,
    reviewedAt: null,
    rejectReason: ''
  }
  let saved
  if (existing) {
    saved = await db.update('certifications', existing.id, record)
  } else {
    saved = await db.insert('certifications', record)
  }
  res.json(saved)
})

// 管理员：列出全部认证申请
router.get('/identity/certifications', requireRole('admin'), async (req, res) => {
  res.json(await db.all('certifications'))
})

// 管理员：审核（通过 / 驳回）
router.put('/identity/certification/:id/status', requireRole('admin'), async (req, res) => {
  const id = Number(req.params.id)
  const { status, rejectReason } = req.body || {}
  if (!['approved', 'rejected'].includes(status)) {
    return res.status(400).json({ message: '审核状态非法' })
  }
  const updated = await db.update('certifications', id, {
    status,
    reviewer: req.session.name || '管理员',
    reviewedAt: nowStamp(),
    rejectReason: status === 'rejected' ? rejectReason || '' : ''
  })
  if (!updated) return res.status(404).json({ message: '认证申请不存在' })
  res.json(updated)
})

export default router
