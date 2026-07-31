import express from 'express'
import db from '../db.js'

const router = express.Router()

// GET /api/v1/articles
router.get('/articles', async (req, res) => {
  res.json(await db.all('articles'))
})

// POST /api/v1/articles  —— 新建文章，已发布则扣减发布权益
router.post('/articles', async (req, res) => {
  const { title, keyword, taskType, status, publishCount, creator } = req.body || {}
  if (!title) return res.status(400).json({ message: '标题必填' })
  const article = await db.insert('articles', {
    title,
    keyword: keyword || '',
    taskType: taskType || '批量创建',
    status: status || '待确认',
    publishCount: Number(publishCount) || 0,
    creator: creator || '系统'
  })
  if (article.status === '已发布' && article.publishCount > 0) {
    await db.consumePublish(article.publishCount)
  }
  res.status(201).json(article)
})

// PUT /api/v1/articles/:id
router.put('/articles/:id', async (req, res) => {
  const id = Number(req.params.id)
  const updated = await db.update('articles', id, req.body || {})
  if (!updated) return res.status(404).json({ message: '文章不存在' })
  res.json(updated)
})

// DELETE /api/v1/articles/:id
router.delete('/articles/:id', async (req, res) => {
  const id = Number(req.params.id)
  const ok = await db.remove('articles', id)
  if (!ok) return res.status(404).json({ message: '文章不存在' })
  res.json({ success: true })
})

export default router
