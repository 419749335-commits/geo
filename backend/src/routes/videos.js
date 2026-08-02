import express from 'express'
import db from '../db.js'

const router = express.Router()

// GET /api/v1/videos
router.get('/videos', async (req, res) => {
  res.json(await db.all('videos'))
})

// POST /api/v1/videos
router.post('/videos', async (req, res) => {
  const { title, keyword, status, duration, creator } = req.body || {}
  if (!title) return res.status(400).json({ message: '视频标题必填' })
  const video = await db.insert('videos', {
    title,
    keyword: keyword || '',
    status: status || '待确认',
    duration: duration || '',
    creator: creator || '系统'
  })
  res.status(201).json(video)
})

// PUT /api/v1/videos/:id
router.put('/videos/:id', async (req, res) => {
  const id = Number(req.params.id)
  const updated = await db.update('videos', id, req.body || {})
  if (!updated) return res.status(404).json({ message: '视频不存在' })
  res.json(updated)
})

// DELETE /api/v1/videos/:id
router.delete('/videos/:id', async (req, res) => {
  const id = Number(req.params.id)
  const ok = await db.remove('videos', id)
  if (!ok) return res.status(404).json({ message: '视频不存在' })
  res.json({ success: true })
})

export default router
