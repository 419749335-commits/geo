import express from 'express'
import db from '../db.js'

const router = express.Router()

// GET /api/v1/collection/results
router.get('/collection/results', async (req, res) => {
  res.json(await db.all('collectionResults'))
})

// POST /api/v1/collection/results  —— 模拟采集引擎写入一条探测结果
router.post('/collection/results', async (req, res) => {
  const { question, platform, hitTarget, citedArticle, sentiment } = req.body || {}
  if (!question || !platform) {
    return res.status(400).json({ message: '问题与监测平台必填' })
  }
  const d = new Date()
  const p = (n) => String(n).padStart(2, '0')
  const time = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`
  const rec = await db.insert('collectionResults', {
    question,
    platform,
    hitTarget: !!hitTarget,
    citedArticle: !!citedArticle,
    sentiment: sentiment || '中性',
    time
  })
  res.status(201).json(rec)
})

export default router
