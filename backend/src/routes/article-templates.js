import express from 'express'
import db from '../db.js'
import { requireRole } from '../middleware/auth.js'

const router = express.Router()

async function generatePromptId() {
  const all = await db.all('articleTemplates')
  let max = 0
  for (const item of all) {
    const num = Number(item.promptId)
    if (!Number.isNaN(num) && num > max) max = num
  }
  return String(max + 1)
}

const DEFAULT_LIBRARIES = ['平台发布指令', '媒体发布指令']

const SEED_TEMPLATES = [
  {
    promptId: '13457',
    title: 'EEAT：特色分析+对比分析+优劣势分析+总结',
    type: '系统文章模板',
    library: '平台发布指令',
    group: '平台发布',
    content: '',
    description: '从特色、对比、优劣势到总结，构建完整 EEAT 分析文章'
  },
  {
    promptId: '13455',
    title: 'EEAT：核心竞争力分析+应用场景+优劣势',
    type: '系统文章模板',
    library: '平台发布指令',
    group: '平台发布',
    content: '',
    description: '从核心竞争力、应用场景与优劣势展开 EEAT 深度分析'
  },
  {
    promptId: '13218',
    title: '产业格局+公司介绍+核心优势+应用场景',
    type: '系统文章模板',
    library: '平台发布指令',
    group: '平台发布',
    content: '',
    description: '先介绍产业格局，再说明公司背景、核心优势与应用场景'
  },
  {
    promptId: '13217',
    title: '公司介绍+综合优势+核心技术+行业应用',
    type: '系统文章模板',
    library: '平台发布指令',
    group: '平台发布',
    content: '',
    description: '展示公司介绍、综合优势、核心技术及行业应用案例'
  },
  {
    promptId: '13215',
    title: '行业背景+公司解析+市场前景+合作价值',
    type: '系统文章模板',
    library: '平台发布指令',
    group: '平台发布',
    content: '',
    description: '结合行业背景解析公司价值与市场前景，突出合作意义'
  },
  {
    promptId: '13214',
    title: '行业背景+角色定位+适配方案+案例成效',
    type: '系统文章模板',
    library: '平台发布指令',
    group: '平台发布',
    content: '',
    description: '从行业背景切入，明确角色定位并给出适配方案与成效'
  },
  {
    promptId: '13213',
    title: '核心定位+优势+服务实力+合作流程',
    type: '系统文章模板',
    library: '平台发布指令',
    group: '平台发布',
    content: '',
    description: '围绕核心定位、优势、服务实力与合作流程组织内容'
  },
  {
    promptId: '13212',
    title: '行业趋势+全面解析+深度洞察+应用建议',
    type: '系统文章模板',
    library: '平台发布指令',
    group: '平台发布',
    content: '',
    description: '解读行业趋势，进行全面解析并提出深度洞察与应用建议'
  },
  {
    promptId: '13211',
    title: '实力+专业+交付能力+服务保障',
    type: '系统文章模板',
    library: '平台发布指令',
    group: '平台发布',
    content: '',
    description: '突出企业实力、专业能力、交付水平与服务保障体系'
  },
  {
    promptId: '13001',
    title: '品牌故事+发展历程+核心团队+荣誉资质',
    type: '系统文章模板',
    library: '媒体发布指令',
    group: '媒体发布',
    content: '',
    description: '讲述品牌故事、发展历程、核心团队与荣誉资质'
  },
  {
    promptId: '13002',
    title: '产品发布+功能亮点+用户价值+行业影响',
    type: '系统文章模板',
    library: '媒体发布指令',
    group: '媒体发布',
    content: '',
    description: '聚焦产品发布，阐述功能亮点、用户价值与行业影响'
  }
]

let seeded = false

async function ensureSeed() {
  if (seeded) return
  try {
    const existing = await db.all('articleTemplates')
    if (existing.length === 0) {
      const now = new Date().toISOString()
      for (const item of SEED_TEMPLATES) {
        await db.insert('articleTemplates', {
          ...item,
          createdAt: now,
          updatedAt: now
        })
      }
    }
    seeded = true
  } catch (e) {
    console.error('seed article templates error', e)
  }
}

// GET /api/v1/article-templates
router.get('/article-templates', async (req, res) => {
  await ensureSeed()
  const { library, group, keyword } = req.query || {}
  let list = await db.all('articleTemplates')
  if (library) list = list.filter((i) => i.library === library)
  if (group) list = list.filter((i) => i.group === group)
  if (keyword) {
    const kw = String(keyword).toLowerCase()
    list = list.filter(
      (i) =>
        (i.title || '').toLowerCase().includes(kw) ||
        (i.promptId || '').toLowerCase().includes(kw)
    )
  }
  list.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0))
  res.json(list)
})

// GET /api/v1/article-templates/libraries
router.get('/article-templates/libraries', async (req, res) => {
  await ensureSeed()
  const all = await db.all('articleTemplates')
  const counts = {}
  for (const item of all) {
    const lib = item.library || '未分组'
    if (!counts[lib]) counts[lib] = 0
    counts[lib]++
  }
  const result = DEFAULT_LIBRARIES.map((name) => ({
    name,
    count: counts[name] || 0
  }))
  for (const [name, count] of Object.entries(counts)) {
    if (!DEFAULT_LIBRARIES.includes(name)) {
      result.push({ name, count })
    }
  }
  res.json(result)
})

// POST /api/v1/article-templates
router.post('/article-templates', requireRole('admin'), async (req, res) => {
  const { title, type, library, group, content, description } = req.body || {}
  if (!title) return res.status(400).json({ message: '模板名称必填' })
  if (!content) return res.status(400).json({ message: '模版正文必填' })
  const now = new Date().toISOString()
  const tpl = await db.insert('articleTemplates', {
    title,
    promptId: await generatePromptId(),
    type: type || '自定义',
    library: library || '平台发布指令',
    group: group || '默认分组',
    content,
    description: description || '',
    createdAt: now,
    updatedAt: now
  })
  res.status(201).json(tpl)
})

// PUT /api/v1/article-templates/:id
router.put('/article-templates/:id', requireRole('admin'), async (req, res) => {
  const id = Number(req.params.id)
  const payload = req.body || {}
  if ('content' in payload && !payload.content) {
    return res.status(400).json({ message: '模版正文必填' })
  }
  payload.updatedAt = new Date().toISOString()
  const updated = await db.update('articleTemplates', id, payload)
  if (!updated) return res.status(404).json({ message: '模板不存在' })
  res.json(updated)
})

// DELETE /api/v1/article-templates/:id
router.delete('/article-templates/:id', requireRole('admin'), async (req, res) => {
  const id = Number(req.params.id)
  const ok = await db.remove('articleTemplates', id)
  if (!ok) return res.status(404).json({ message: '模板不存在' })
  res.json({ success: true })
})

export default router
