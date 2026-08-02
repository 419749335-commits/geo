import express from 'express'
import db from '../db.js'
import { llmSensitiveCheck, generateExpandWords, llmConfigured, resolveModelConfig } from '../services/llm.js'

const router = express.Router()

const DEFAULT_TIME = '2026-07-28 00:00:00'

function nowStamp() {
  const d = new Date()
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`
}

function toLines(v) {
  if (Array.isArray(v)) return v.filter(Boolean)
  if (typeof v === 'string') return v.split(/\r?\n/).map((s) => s.trim()).filter(Boolean)
  return []
}

function normalizeGroup(doc) {
  if (!doc) return doc
  return {
    ...doc,
    createdAt: doc.createdAt || DEFAULT_TIME,
    updatedAt: doc.updatedAt || doc.createdAt || DEFAULT_TIME,
    effective: doc.effective ?? (doc.status === '训练成功' || doc.status === '生效中'),
    updated: doc.updated ?? false,
    regionWords: toLines(doc.regionWords),
    reputationWords: toLines(doc.reputationWords),
    keywords: toLines(doc.keywords),
    industryWords: toLines(doc.industryWords),
    questionWords: toLines(doc.questionWords),
    brandWords: toLines(doc.brandWords),
    attributeWords: toLines(doc.attributeWords),
    focusWords: toLines(doc.focusWords),
    industrySynonyms: toLines(doc.industrySynonyms)
  }
}

function combineWords(doc) {
  return [
    doc.name,
    ...toLines(doc.regionWords),
    ...toLines(doc.reputationWords),
    ...toLines(doc.keywords),
    ...toLines(doc.industryWords),
    ...toLines(doc.questionWords),
    ...toLines(doc.brandWords),
    ...toLines(doc.attributeWords),
    ...toLines(doc.focusWords),
    ...toLines(doc.industrySynonyms)
  ].join(' ')
}

// 异步训练：敏感词过滤已在提交时完成；此处调用大模型拓展词生成并回填
async function trainGroup(id) {
  try {
    const rec = await db.find('keywordGroups', id)
    if (!rec) return
    const modelConfig = await resolveModelConfig('keyword_train').catch(() => null)
    const gen = await generateExpandWords({ productName: rec.name, keywords: rec.keywords, modelConfig })
    // 关键词由用户填写，模型不生成、不覆盖；其余 4 类每类最多取 10 个
    await db.update('keywordGroups', id, {
      regionWords: (gen.regionWords || []).slice(0, 10),
      reputationWords: (gen.reputationWords || []).slice(0, 10),
      keywords: Array.from(new Set(rec.keywords || [])),
      industryWords: (gen.industryWords || []).slice(0, 10),
      questionWords: (gen.questionWords || []).slice(0, 10),
      status: '训练成功',
      effective: true,
      updated: true,
      trainedAt: nowStamp(),
      trainSource: gen.source
    })
  } catch (e) {
    console.error('[trainGroup] fail', e)
    await db.update('keywordGroups', id, { status: '训练失败', updatedAt: nowStamp() }).catch(() => {})
  }
}

// GET /api/v1/assets/keyword-groups?type=品牌
router.get('/assets/keyword-groups', async (req, res) => {
  let rows = await db.all('keywordGroups')
  if (req.query.type) {
    rows = rows.filter((r) => r.type === req.query.type)
  }
  res.json(rows.map(normalizeGroup))
})

// POST /api/v1/assets/keyword-groups  —— 新建词组（提交后过滤+训练中）
router.post('/assets/keyword-groups', async (req, res) => {
  const body = req.body || {}
  const { name, type, status, effective } = body
  if (!name) return res.status(400).json({ message: '词组名称必填' })
  const isBrand = type === '品牌'
  const isFocus = type === '重点'
  const keywords = toLines(body.keywords)
  const industryWords = toLines(body.industryWords)
  const brandWords = toLines(body.brandWords)
  const attributeWords = toLines(body.attributeWords)
  const focusWords = toLines(body.focusWords)
  if (isBrand) {
    if (!brandWords.length) return res.status(400).json({ message: '品牌词必填' })
    if (!attributeWords.length) return res.status(400).json({ message: '属性词必填' })
  } else if (isFocus) {
    if (!focusWords.length) return res.status(400).json({ message: '重点词必填' })
    if (focusWords.length > 100) return res.status(400).json({ message: '重点词最多支持 100 个' })
  } else {
    if (!keywords.length) return res.status(400).json({ message: '关键词必填' })
  }
  // 1) 敏感词过滤（先本地词库，可叠加 LLM 复核）
  const draft = { name, regionWords: body.regionWords, reputationWords: body.reputationWords, keywords, industryWords, questionWords: body.questionWords, brandWords, attributeWords, focusWords, industrySynonyms: body.industrySynonyms }
  const sensModel = await resolveModelConfig('sensitive').catch(() => null)
  const sens = await llmSensitiveCheck(combineWords(draft), sensModel)
  if (!sens.safe) {
    return res.status(400).json({
      message: '检测到敏感词，已拦截：' + (sens.hits || []).join('、'),
      hits: sens.hits,
      source: sens.source
    })
  }
  // 2) 落库
  const now = nowStamp()
  const rec = await db.insert('keywordGroups', {
    name,
    type: type || 'AI',
    status: isBrand || isFocus ? '生效中' : '训练中',
    articleCount: 0,
    createdAt: now,
    updatedAt: now,
    effective: true,
    updated: false,
    regionWords: toLines(body.regionWords),
    reputationWords: toLines(body.reputationWords),
    keywords,
    industryWords,
    questionWords: toLines(body.questionWords),
    brandWords,
    attributeWords,
    focusWords,
    enterpriseProperty: body.enterpriseProperty || '制造业',
    industrySynonyms: toLines(body.industrySynonyms),
    sensitiveChecked: true,
    trainSource: isBrand || isFocus ? 'manual' : (llmConfigured ? 'pending-llm' : 'pending-local')
  })
  // 3) 异步训练（仅 AI 搜索词需要大模型拓词；品牌词/重点词为人工维护，直接生效）
  if (!isBrand && !isFocus) {
    trainGroup(rec.id).catch((e) => console.error('[trainGroup] start fail', e))
  }
  res.status(201).json(normalizeGroup(rec))
})

// PUT /api/v1/assets/keyword-groups/:id
router.put('/assets/keyword-groups/:id', async (req, res) => {
  const id = Number(req.params.id)
  const body = req.body || {}
  if ('keywords' in body && !toLines(body.keywords).length) {
    return res.status(400).json({ message: '关键词必填' })
  }
  if ('brandWords' in body && !toLines(body.brandWords).length) {
    return res.status(400).json({ message: '品牌词必填' })
  }
  if ('attributeWords' in body && !toLines(body.attributeWords).length) {
    return res.status(400).json({ message: '属性词必填' })
  }
  if ('focusWords' in body) {
    const focusWords = toLines(body.focusWords)
    if (!focusWords.length) return res.status(400).json({ message: '重点词必填' })
    if (focusWords.length > 100) return res.status(400).json({ message: '重点词最多支持 100 个' })
  }
  const payload = { ...body, updatedAt: nowStamp(), updated: true }
  // 禁止前端改写创建时间
  delete payload.createdAt
  // 将词字段统一转为数组存储
  ;['regionWords', 'reputationWords', 'keywords', 'industryWords', 'questionWords', 'brandWords', 'attributeWords', 'focusWords', 'industrySynonyms'].forEach((k) => {
    if (k in payload) payload[k] = toLines(payload[k])
  })
  const updated = await db.update('keywordGroups', id, payload)
  if (!updated) return res.status(404).json({ message: '词组不存在' })
  // 编辑时若改了名称或任一词字段，重新走训练流程（品牌词/重点词为人工维护，不训练）
  const isBrand = body.type === '品牌'
  const isFocus = body.type === '重点'
  const retrain = !isBrand && !isFocus && ('name' in body || ['regionWords', 'reputationWords', 'keywords', 'industryWords', 'questionWords'].some((k) => k in body))
  if (retrain) {
    const draft = await db.find('keywordGroups', id)
    const sensModel = await resolveModelConfig('sensitive').catch(() => null)
    const sens = await llmSensitiveCheck(combineWords(draft), sensModel)
    if (!sens.safe) return res.status(400).json({ message: '检测到敏感词，已拦截：' + (sens.hits || []).join('、'), hits: sens.hits })
    await db.update('keywordGroups', id, { status: '训练中', updatedAt: nowStamp() })
    trainGroup(id).catch((e) => console.error('[trainGroup] start fail', e))
  }
  const finalRec = await db.find('keywordGroups', id)
  res.json(normalizeGroup(finalRec))
})

// POST /api/v1/assets/keyword-groups/:id/train  —— 重新训练（仅 AI 搜索词）
router.post('/assets/keyword-groups/:id/train', async (req, res) => {
  const id = Number(req.params.id)
  const rec = await db.find('keywordGroups', id)
  if (!rec) return res.status(404).json({ message: '词组不存在' })
  if (rec.type === '品牌' || rec.type === '重点') return res.status(400).json({ message: '该类型词组为人工维护，不支持重新训练' })
  const sensModel = await resolveModelConfig('sensitive').catch(() => null)
  const sens = await llmSensitiveCheck(combineWords(rec), sensModel)
  if (!sens.safe) {
    return res.status(400).json({ message: '检测到敏感词，已拦截：' + (sens.hits || []).join('、'), hits: sens.hits })
  }
  await db.update('keywordGroups', id, { status: '训练中', updatedAt: nowStamp() })
  trainGroup(id).catch((e) => console.error('[trainGroup] start fail', e))
  const finalRec = await db.find('keywordGroups', id)
  res.json(normalizeGroup(finalRec))
})

// DELETE /api/v1/assets/keyword-groups/:id
router.delete('/assets/keyword-groups/:id', async (req, res) => {
  const id = Number(req.params.id)
  const ok = await db.remove('keywordGroups', id)
  if (!ok) return res.status(404).json({ message: '词组不存在' })
  res.json({ success: true })
})

export default router
