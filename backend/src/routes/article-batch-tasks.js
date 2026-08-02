import express from 'express'
import db from '../db.js'
import { dispatchNow } from '../services/task-scheduler.js'

const router = express.Router()

function nowStamp() {
  const d = new Date()
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`
}

async function nextTaskId() {
  const docs = await db.all('articleBatchTasks')
  let max = 1000000
  for (const d of docs) {
    const n = Number(d.taskId)
    if (!Number.isNaN(n) && n > max) max = n
  }
  return max + 1
}

// 兼容前端展示的状态文案
function statusText(st) {
  return { 0: '待启动', 1: '执行中', 2: '执行完成', 3: '执行失败', 4: '暂停' }[st] ?? '待启动'
}

function normalize(task) {
  if (!task) return task
  const ts = task.task_status ?? 0
  const finished = task.finished_count ?? task.generatedCount ?? 0
  const target = task.target_count ?? task.articleCount ?? 0
  return {
    ...task,
    taskId: String(task.taskId || task.id),
    task_status: ts,
    status: statusText(ts),
    finished_count: finished,
    target_count: target,
    generatedCount: finished,
    articleCount: target
  }
}

// GET /api/v1/article-batch-tasks?taskName=&keyword=&status=&startDate=&endDate=
router.get('/article-batch-tasks', async (req, res) => {
  let rows = await db.all('articleBatchTasks')
  rows = rows.map(normalize)
  const { taskName, keyword, status, startDate, endDate } = req.query || {}
  if (taskName) {
    const kw = taskName.toLowerCase()
    rows = rows.filter((r) => (r.taskName || '').toLowerCase().includes(kw))
  }
  if (keyword) rows = rows.filter((r) => r.keywordGroup === keyword)
  if (status !== undefined && status !== '') {
    // status 可传数字 task_status 或文案
    rows = rows.filter((r) =>
      String(r.task_status) === String(status) || r.status === status
    )
  }
  if (startDate || endDate) {
    rows = rows.filter((r) => {
      const t = r.createdAt || ''
      if (startDate && t < startDate) return false
      if (endDate && t > endDate + ' 23:59:59') return false
      return true
    })
  }
  rows.sort((a, b) => Number(b.taskId) - Number(a.taskId))
  res.json(rows)
})

// POST /api/v1/article-batch-tasks —— 保存任务（规则1：use_valid 分支）
router.post('/article-batch-tasks', async (req, res) => {
  const body = req.body || {}
  const {
    taskName,
    publishMethod,
    useTimeliness,
    titleOptimize,
    conversionGoals,
    knowledges,
    modelId,
    modelName,
    keywordGroupId,
    keywordGroup,
    prompts,
    imageAlbumIds,
    imageAlbums,
    articleCount,
    useValid,
    isCycleTask,
    cycleCron
  } = body

  // 必填校验
  if (!taskName) return res.status(400).json({ message: '任务名称必填' })
  if (!keywordGroupId) return res.status(400).json({ message: '引用词组必填' })
  if (!publishMethod) return res.status(400).json({ message: '发布方式必填' })
  if (!modelId && !modelName) return res.status(400).json({ message: 'AI大模型必选' })
  if (!prompts || !prompts.length) return res.status(400).json({ message: '文章提示词必选' })
  const genCount = Number(articleCount) || 1
  if (genCount < 1 || genCount > 200) return res.status(400).json({ message: '生成文章数需为 1~200' })

  const group = await db.find('keywordGroups', Number(keywordGroupId))
  if (!group) return res.status(404).json({ message: '引用词组不存在' })

  const valid = Number(useValid) === 0 ? 0 : 1 // 默认仅落库(1)，0 表示保存后立即执行
  const now = nowStamp()
  const taskId = await nextTaskId()
  const creator = req.session?.company || req.session?.name || '系统'

  const task = await db.insert('articleBatchTasks', {
    taskId,
    taskName,
    taskType: '自动任务',
    publishMethod: publishMethod || '平台发布',
    useTimeliness: useTimeliness !== false,
    titleOptimize: titleOptimize !== false,
    use_valid: valid,
    conversionGoals: Array.isArray(conversionGoals) ? conversionGoals : [],
    knowledges: Array.isArray(knowledges) ? knowledges : [],
    modelId: modelId || null,
    modelName: modelName || '',
    keywordGroupId: Number(keywordGroupId),
    keywordGroup: keywordGroup || group.name,
    prompts: Array.isArray(prompts) ? prompts : [],
    imageAlbumIds: Array.isArray(imageAlbumIds) ? imageAlbumIds.map(Number) : [],
    imageAlbums: Array.isArray(imageAlbums) ? imageAlbums : [],
    articleCount: genCount,
    target_count: genCount,
    finished_count: 0,
    task_status: 0, // 待启动
    is_cycle_task: Number(isCycleTask) === 1 ? 1 : 0,
    cycle_cron: Number(isCycleTask) === 1 ? cycleCron || '' : '',
    start_time: '',
    end_time: '',
    fail_reason: '',
    locked_by: '',
    locked_at: '',
    creator,
    createdAt: now,
    updatedAt: now
  })

  // 规则1：use_valid=0（否）保存后自动触发
  if (valid === 0) {
    await dispatchNow(task.id)
  }

  res.status(201).json(normalize(task))
})

// GET /api/v1/article-batch-tasks/:id —— 任务详情（含文章列表 + 执行日志）
router.get('/article-batch-tasks/:id', async (req, res) => {
  const id = Number(req.params.id)
  const doc = await db.find('articleBatchTasks', id)
  if (!doc) return res.status(404).json({ message: '任务不存在' })
  const taskMeta = {
    taskName: doc.taskName || '',
    prompts: doc.prompts || [],
    conversionGoals: doc.conversionGoals || [],
    titleOptimize: doc.titleOptimize ?? false,
    modelName: doc.modelName || '',
    keywordGroup: doc.keywordGroup || '',
    useTimeliness: doc.useTimeliness ?? false
  }
  const articles = (await db.all('articles'))
    .filter((a) => a.batchTaskId === id)
    .map((a) => ({ ...taskMeta, ...a }))
  const logs = (await db.all('articleTaskLogs')).filter((l) => l.taskId === id)
  res.json({ ...normalize(doc), articles, logs })
})

// POST /api/v1/article-batch-tasks/:id/start —— 模式A：手动触发执行
router.post('/article-batch-tasks/:id/start', async (req, res) => {
  const id = Number(req.params.id)
  const task = await db.find('articleBatchTasks', id)
  if (!task) return res.status(404).json({ message: '任务不存在' })
  if (task.task_status !== 0) {
    return res.status(400).json({ message: `仅“待启动”状态可启动，当前状态：${statusText(task.task_status)}` })
  }
  await dispatchNow(id)
  res.json({ success: true, task_status: 1 })
})

// POST /api/v1/article-batch-tasks/:id/pause —— 暂停（置4）
router.post('/article-batch-tasks/:id/pause', async (req, res) => {
  const id = Number(req.params.id)
  const task = await db.find('articleBatchTasks', id)
  if (!task) return res.status(404).json({ message: '任务不存在' })
  if (task.task_status === 2 || task.task_status === 3) {
    return res.status(400).json({ message: '已完成/失败的任务不可暂停' })
  }
  await db.update('articleBatchTasks', id, {
    task_status: 4,
    locked_by: '',
    locked_at: '',
    updatedAt: nowStamp()
  })
  res.json({ success: true, task_status: 4 })
})

// POST /api/v1/article-batch-tasks/:id/terminate —— 终止（置4，清空进度锁）
router.post('/article-batch-tasks/:id/terminate', async (req, res) => {
  const id = Number(req.params.id)
  const task = await db.find('articleBatchTasks', id)
  if (!task) return res.status(404).json({ message: '任务不存在' })
  await db.update('articleBatchTasks', id, {
    task_status: 4,
    locked_by: '',
    locked_at: '',
    updatedAt: nowStamp()
  })
  res.json({ success: true, task_status: 4 })
})

// POST /api/v1/article-batch-tasks/:id/clone —— 复制任务（快速复用配置）
router.post('/article-batch-tasks/:id/clone', async (req, res) => {
  const id = Number(req.params.id)
  const src = await db.find('articleBatchTasks', id)
  if (!src) return res.status(404).json({ message: '源任务不存在' })
  const now = nowStamp()
  const taskId = await nextTaskId()
  const creator = req.session?.company || req.session?.name || '系统'
  const copy = await db.insert('articleBatchTasks', {
    taskId,
    taskName: src.taskName + ' - 副本',
    taskType: src.taskType || '自动任务',
    publishMethod: src.publishMethod,
    useTimeliness: src.useTimeliness,
    titleOptimize: src.titleOptimize,
    use_valid: 1, // 复制后默认仅落库，等待手动触发
    conversionGoals: src.conversionGoals || [],
    knowledges: src.knowledges || [],
    modelId: src.modelId,
    modelName: src.modelName,
    keywordGroupId: src.keywordGroupId,
    keywordGroup: src.keywordGroup,
    prompts: src.prompts || [],
    imageAlbumIds: src.imageAlbumIds || [],
    imageAlbums: src.imageAlbums || [],
    articleCount: src.target_count || src.articleCount || 1,
    target_count: src.target_count || src.articleCount || 1,
    finished_count: 0,
    task_status: 0,
    is_cycle_task: 0,
    cycle_cron: '',
    start_time: '',
    end_time: '',
    fail_reason: '',
    locked_by: '',
    locked_at: '',
    creator,
    createdAt: now,
    updatedAt: now
  })
  res.status(201).json(normalize(copy))
})

// DELETE /api/v1/article-batch-tasks/:id —— 级联删除文章与日志
router.delete('/article-batch-tasks/:id', async (req, res) => {
  const id = Number(req.params.id)
  const ok = await db.remove('articleBatchTasks', id)
  if (!ok) return res.status(404).json({ message: '任务不存在' })
  const articles = await db.all('articles')
  for (const a of articles) {
    if (a.batchTaskId === id) await db.remove('articles', a.id)
  }
  const logs = await db.all('articleTaskLogs')
  for (const l of logs) {
    if (l.taskId === id) await db.remove('articleTaskLogs', l.id)
  }
  res.json({ success: true })
})

export default router
