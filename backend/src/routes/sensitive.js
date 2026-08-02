import express from 'express'
import db from '../db.js'
import { requireRole } from '../middleware/auth.js'
import { SENSITIVE_WORDS } from '../services/llm.js'

const router = express.Router()

// GET /api/v1/settings/sensitive-words —— 列出敏感词（仅管理员）
router.get('/settings/sensitive-words', requireRole('admin'), async (req, res) => {
  try {
    let rows = await db.all('sensitiveWords')
    if (!rows || !rows.length) {
      // 首次访问：用内置兜底词库初始化，管理员可直接编辑保存
      const init = SENSITIVE_WORDS.map((w) => ({ word: w }))
      for (const r of init) await db.insert('sensitiveWords', r)
      rows = init
    }
    const words = rows.map((r) => (r && r.word ? r.word : '')).filter(Boolean)
    res.json({ words })
  } catch (e) {
    res.status(500).json({ message: '读取敏感词失败：' + e.message })
  }
})

// PUT /api/v1/settings/sensitive-words —— 整体保存（仅管理员）
// 接收 { words: string[] }，去重/去空白后整表替换
router.put('/settings/sensitive-words', requireRole('admin'), async (req, res) => {
  try {
    const body = req.body || {}
    const incoming = Array.isArray(body.words) ? body.words : []
    const words = Array.from(
      new Set(incoming.map((w) => String(w || '').trim()).filter(Boolean))
    )
    const exist = await db.all('sensitiveWords')
    for (const r of exist) {
      await db.remove('sensitiveWords', r.id)
    }
    for (const w of words) {
      await db.insert('sensitiveWords', { word: w })
    }
    res.json({ words, count: words.length })
  } catch (e) {
    res.status(500).json({ message: '保存敏感词失败：' + e.message })
  }
})

export default router
