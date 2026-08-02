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
    boundKeywordGroupIds: doc.boundKeywordGroupIds || [],
    status: doc.status || 'active',
    createdAt: doc.createdAt || DEFAULT_TIME,
    updatedAt: doc.updatedAt || doc.createdAt || DEFAULT_TIME
  }
}

// GET /api/v1/assets/image-albums
router.get('/assets/image-albums', async (req, res) => {
  const rows = await db.all('imageAlbums', {})
  res.json(rows.map(normalize))
})

// GET /api/v1/assets/image-albums/:id
router.get('/assets/image-albums/:id', async (req, res) => {
  const id = Number(req.params.id)
  const rec = await db.find('imageAlbums', id)
  if (!rec) return res.status(404).json({ message: '图集不存在' })
  res.json(normalize(rec))
})

// POST /api/v1/assets/image-albums
router.post('/assets/image-albums', async (req, res) => {
  const body = req.body || {}
  const { name, boundKeywordGroupIds } = body
  if (!name || !name.trim()) return res.status(400).json({ message: '图集名称必填' })

  const now = nowStamp()
  const rec = await db.insert('imageAlbums', {
    name: name.trim(),
    boundKeywordGroupIds: Array.isArray(boundKeywordGroupIds) ? boundKeywordGroupIds : [],
    status: 'active',
    createdAt: now,
    updatedAt: now
  })
  res.status(201).json(normalize(rec))
})

// PUT /api/v1/assets/image-albums/:id
router.put('/assets/image-albums/:id', async (req, res) => {
  const id = Number(req.params.id)
  const body = req.body || {}
  const { name, boundKeywordGroupIds } = body
  const patch = {}

  if ('name' in body) {
    if (!name || !name.trim()) return res.status(400).json({ message: '图集名称必填' })
    patch.name = name.trim()
  }
  if ('boundKeywordGroupIds' in body) {
    patch.boundKeywordGroupIds = Array.isArray(boundKeywordGroupIds) ? boundKeywordGroupIds : []
  }

  const existing = await db.find('imageAlbums', id)
  if (!existing) return res.status(404).json({ message: '图集不存在' })

  patch.updatedAt = nowStamp()
  const updated = await db.update('imageAlbums', id, patch)
  if (!updated) return res.status(404).json({ message: '图集不存在' })
  const finalRec = await db.find('imageAlbums', id)
  res.json(normalize(finalRec))
})

// DELETE /api/v1/assets/image-albums/:id
router.delete('/assets/image-albums/:id', async (req, res) => {
  const id = Number(req.params.id)
  // 级联删除图集下的图片
  const materials = await db.all('imageMaterials', { albumId: id })
  for (const m of materials) {
    await db.remove('imageMaterials', m.id)
  }
  const ok = await db.remove('imageAlbums', id)
  if (!ok) return res.status(404).json({ message: '图集不存在' })
  res.status(204).send()
})

export default router
