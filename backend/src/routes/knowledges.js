import express from 'express'
import db from '../db.js'
import { llmSensitiveCheck, resolveModelConfig } from '../services/llm.js'

const router = express.Router()

const DEFAULT_TIME = '2026-07-28 00:00:00'
const KNOWLEDGE_TYPES = ['普通知识', '联系方式', '官网链接']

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
    createdAt: doc.createdAt || DEFAULT_TIME,
    updatedAt: doc.updatedAt || doc.createdAt || DEFAULT_TIME,
    status: doc.status || 'pending',
    type: doc.type || '普通知识',
    reason: doc.reason || (doc.status === 'pending' ? '新增或编辑知识待审核' : '')
  }
}

// GET /api/v1/assets/knowledges?status=active|pending|all
router.get('/assets/knowledges', async (req, res) => {
  const status = req.query.status || 'active'
  const rows = status === 'all' ? await db.all('knowledges') : await db.all('knowledges', { status })
  res.json(rows.map(normalize))
})

// GET /api/v1/assets/knowledges/:id
router.get('/assets/knowledges/:id', async (req, res) => {
  const id = Number(req.params.id)
  const rec = await db.find('knowledges', id)
  if (!rec) return res.status(404).json({ message: '知识不存在' })
  res.json(normalize(rec))
})

// POST /api/v1/assets/knowledges
router.post('/assets/knowledges', async (req, res) => {
  const body = req.body || {}
  const { name, content, type } = body
  if (!name || !name.trim()) return res.status(400).json({ message: '知识名称必填' })
  if (name.trim().length > 20) return res.status(400).json({ message: '知识名称最多 20 个字' })
  if (!content || !content.trim()) return res.status(400).json({ message: '知识内容必填' })
  if (!KNOWLEDGE_TYPES.includes(type)) return res.status(400).json({ message: '知识类型无效' })

  // 敏感词检测
  const sensModel = await resolveModelConfig('sensitive').catch(() => null)
  const sens = await llmSensitiveCheck(`${name} ${content}`, sensModel)
  if (!sens.safe) {
    return res.status(400).json({
      message: '检测到敏感词，已拦截：' + (sens.hits || []).join('、'),
      hits: sens.hits,
      source: sens.source
    })
  }

  const now = nowStamp()
  const rec = await db.insert('knowledges', {
    name: name.trim(),
    content: content.trim(),
    type,
    status: 'pending',
    reason: '新增知识待审核',
    compareStatus: '新增',
    createdAt: now,
    updatedAt: now
  })
  res.status(201).json(normalize(rec))
})

// PUT /api/v1/assets/knowledges/:id
router.put('/assets/knowledges/:id', async (req, res) => {
  const id = Number(req.params.id)
  const body = req.body || {}
  const { name, content, type } = body
  const patch = {}
  if ('name' in body) {
    if (!name || !name.trim()) return res.status(400).json({ message: '知识名称必填' })
    if (name.trim().length > 20) return res.status(400).json({ message: '知识名称最多 20 个字' })
    patch.name = name.trim()
  }
  if ('content' in body) {
    if (!content || !content.trim()) return res.status(400).json({ message: '知识内容必填' })
    patch.content = content.trim()
  }
  if ('type' in body) {
    if (!KNOWLEDGE_TYPES.includes(type)) return res.status(400).json({ message: '知识类型无效' })
    patch.type = type
  }

  const existing = await db.find('knowledges', id)
  if (!existing) return res.status(404).json({ message: '知识不存在' })

  // 敏感词检测
  const checkText = `${patch.name ?? existing.name} ${patch.content ?? existing.content}`
  const sensModel = await resolveModelConfig('sensitive').catch(() => null)
  const sens = await llmSensitiveCheck(checkText, sensModel)
  if (!sens.safe) {
    return res.status(400).json({
      message: '检测到敏感词，已拦截：' + (sens.hits || []).join('、'),
      hits: sens.hits,
      source: sens.source
    })
  }

  patch.status = 'pending'
  patch.reason = '编辑知识待审核'
  patch.compareStatus = '更新'
  patch.updatedAt = nowStamp()

  const updated = await db.update('knowledges', id, patch)
  if (!updated) return res.status(404).json({ message: '知识不存在' })
  const finalRec = await db.find('knowledges', id)
  res.json(normalize(finalRec))
})

// PUT /api/v1/assets/knowledges/:id/status  —— 管理员审核（通过/驳回）
router.put('/assets/knowledges/:id/status', async (req, res) => {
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
  const updated = await db.update('knowledges', id, patch)
  if (!updated) return res.status(404).json({ message: '知识不存在' })
  const finalRec = await db.find('knowledges', id)
  res.json(normalize(finalRec))
})

// DELETE /api/v1/assets/knowledges/:id
router.delete('/assets/knowledges/:id', async (req, res) => {
  const id = Number(req.params.id)
  const ok = await db.remove('knowledges', id)
  if (!ok) return res.status(404).json({ message: '知识不存在' })
  res.status(204).send()
})

export default router
