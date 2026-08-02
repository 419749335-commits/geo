import express from 'express'
import db from '../db.js'

const router = express.Router()

const DEFAULT_TIME = '2026-07-28 00:00:00'
const ALLOWED_TYPES = ['image/jpeg', 'image/jpg', 'image/png']
const MAX_SIZE = 5 * 1024 * 1024 // 5MB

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
    albumId: doc.albumId,
    name: doc.name || '',
    url: doc.url || '',
    size: doc.size || 0,
    mimeType: doc.mimeType || '',
    status: doc.status || 'active',
    createdAt: doc.createdAt || DEFAULT_TIME,
    updatedAt: doc.updatedAt || doc.createdAt || DEFAULT_TIME
  }
}

// GET /api/v1/assets/image-materials?albumId=&status=
router.get('/assets/image-materials', async (req, res) => {
  const { albumId, status } = req.query
  const filter = {}
  if (albumId) filter.albumId = Number(albumId)
  if (status) filter.status = status
  const rows = await db.all('imageMaterials', filter)
  res.json(rows.map(normalize))
})

// GET /api/v1/assets/image-materials/:id
router.get('/assets/image-materials/:id', async (req, res) => {
  const id = Number(req.params.id)
  const rec = await db.find('imageMaterials', id)
  if (!rec) return res.status(404).json({ message: '图片不存在' })
  res.json(normalize(rec))
})

// POST /api/v1/assets/image-materials
// 图片以 base64 data URL 形式存入 MongoDB，避免依赖 multer 等多媒体中间件
router.post('/assets/image-materials', async (req, res) => {
  const body = req.body || {}
  const { albumId, name, url, size, mimeType } = body

  if (!albumId) return res.status(400).json({ message: '图集 ID 必填' })
  if (!name || !name.trim()) return res.status(400).json({ message: '图片名称必填' })
  if (!url || !url.startsWith('data:image/')) {
    return res.status(400).json({ message: '图片数据无效，请上传 JPG/PNG 图片' })
  }
  if (!ALLOWED_TYPES.includes(mimeType)) {
    return res.status(400).json({ message: '仅支持 JPG、PNG、JPEG 格式' })
  }
  if (size > MAX_SIZE) {
    return res.status(400).json({ message: '图片大小不能超过 5M' })
  }

  const album = await db.find('imageAlbums', Number(albumId))
  if (!album) return res.status(404).json({ message: '图集不存在' })

  const now = nowStamp()
  const rec = await db.insert('imageMaterials', {
    albumId: Number(albumId),
    name: name.trim(),
    url,
    size: size || 0,
    mimeType,
    status: 'active',
    createdAt: now,
    updatedAt: now
  })
  res.status(201).json(normalize(rec))
})

// PUT /api/v1/assets/image-materials/:id
router.put('/assets/image-materials/:id', async (req, res) => {
  const id = Number(req.params.id)
  const body = req.body || {}
  const { name, status } = body
  const patch = {}

  if ('name' in body) patch.name = name.trim()
  if ('status' in body && ['active', 'pending'].includes(status)) patch.status = status

  const existing = await db.find('imageMaterials', id)
  if (!existing) return res.status(404).json({ message: '图片不存在' })

  patch.updatedAt = nowStamp()
  const updated = await db.update('imageMaterials', id, patch)
  if (!updated) return res.status(404).json({ message: '图片不存在' })
  const finalRec = await db.find('imageMaterials', id)
  res.json(normalize(finalRec))
})

// DELETE /api/v1/assets/image-materials/:id
router.delete('/assets/image-materials/:id', async (req, res) => {
  const id = Number(req.params.id)
  const ok = await db.remove('imageMaterials', id)
  if (!ok) return res.status(404).json({ message: '图片不存在' })
  res.status(204).send()
})

export default router
