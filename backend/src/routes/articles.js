import express from 'express'
import db from '../db.js'
import { publishArticle } from '../services/publisher.js'

const router = express.Router()

// GET /api/v1/articles
router.get('/articles', async (req, res) => {
  res.json(await db.all('articles'))
})

// GET /api/v1/articles/:id —— 文章详情（含关联批量任务元数据）
router.get('/articles/:id', async (req, res) => {
  const id = Number(req.params.id)
  const article = await db.find('articles', id)
  if (!article) return res.status(404).json({ message: '文章不存在' })

  let task = null
  if (article.batchTaskId) {
    task = await db.find('articleBatchTasks', article.batchTaskId)
  }

  res.json({
    ...article,
    taskName: task?.taskName || '',
    prompts: task?.prompts || [],
    conversionGoals: task?.conversionGoals || [],
    titleOptimize: task?.titleOptimize ?? false,
    modelName: task?.modelName || '',
    keywordGroup: task?.keywordGroup || article.keyword || '',
    useTimeliness: task?.useTimeliness ?? false
  })
})

// POST /api/v1/articles  —— 新建文章，已发布则扣减发布权益
router.post('/articles', async (req, res) => {
  const body = req.body || {}
  const { title, keyword, taskType, status, publishCount, creator, keywordGroupId, wordConfig, cover, content } = body
  if (!title) return res.status(400).json({ message: '标题必填' })
  const article = await db.insert('articles', {
    title,
    keyword: keyword || '',
    taskType: taskType || '批量创建',
    status: status || '待确认',
    publishCount: Number(publishCount) || 0,
    creator: creator || '系统',
    keywordGroupId: keywordGroupId || null,
    wordConfig: wordConfig || {},
    cover: cover || '',
    content: content || ''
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

// POST /api/v1/articles/:id/publish —— 选择渠道一键发布
router.post('/articles/:id/publish', async (req, res) => {
  const id = Number(req.params.id)
  const { channelIds } = req.body || {}
  const creator = req.session.company || req.session.name || '系统'
  try {
    const result = await publishArticle(req.session.userId, id, channelIds, creator)
    res.json(result)
  } catch (e) {
    res.status(400).json({ message: e.message, results: e.results || [] })
  }
})

// POST /api/v1/articles/batch-confirm —— 批量确认（仅允许待确认→已确认）
router.post('/articles/batch-confirm', async (req, res) => {
  const { ids } = req.body || {}
  if (!Array.isArray(ids) || ids.length === 0) {
    return res.status(400).json({ message: '请选择要确认的文章' })
  }
  const all = await db.all('articles')
  const idSet = new Set(ids.map((id) => Number(id)))
  const targets = all.filter((a) => idSet.has(Number(a.id)) && a.status === '待确认')
  if (targets.length === 0) {
    return res.status(400).json({ message: '所选文章均不是待确认状态' })
  }
  for (const article of targets) {
    await db.update('articles', Number(article.id), { status: '已确认' })
  }
  res.json({ updated: targets.length })
})

// DELETE /api/v1/articles/:id
router.delete('/articles/:id', async (req, res) => {
  const id = Number(req.params.id)
  const ok = await db.remove('articles', id)
  if (!ok) return res.status(404).json({ message: '文章不存在' })
  res.json({ success: true })
})

export default router
