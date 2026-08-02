// ============================================================
// 文章批量创作 — 异步任务调度器 / Worker 消费者
// ------------------------------------------------------------
// 设计要点：
//  1. 拉模式（pull-based）：调度器周期性扫描数据库中的待执行任务，
//     通过“领取(claim)”原子状态转移领取任务，天然支持多进程部署
//     （共用同一 MongoDB，靠 NODE_ID 锁 + locked_at 防重入）。
//  2. 断点续跑：Worker 从 finished_count 继续生成，进程崩溃/重启后
//     调度器会重新领取 status=1 且锁过期的任务继续跑，不重复生成。
//  3. 限流 / 并发控制：全局最大并发任务数 + 单任务串行生成 + 单篇
//     大模型调用超时与重试，保护 AI 接口不被打爆。
//  4. 容错：大模型调用超时/报错走重试，最终本地兜底生成，单篇失败
//     不影响整体；任务级异常写 fail_reason 并置失败态。
//  5. 执行日志：每篇文章的生成耗时、调用结果、失败原因写入
//     article_task_logs 集合。
// ============================================================
import os from 'node:os'
import db from '../db.js'
import { chatCompletion } from './llm.js'

const NODE_ID = `${os.hostname()}-${process.pid}`
const TICK_MS = 3000
const LOCK_TTL_MS = 60 * 1000 // 锁有效期，超时视为节点失效可由其他节点接管
const MAX_CONCURRENT_TASKS = 3 // 全局最大并发执行任务数
const MAX_RETRY = 3 // 单篇文章大模型调用最大重试次数
const LLM_TIMEOUT_MS = 45000 // 单篇大模型调用超时

const running = new Map() // taskId -> true  进程内快速防重入
let timer = null
let started = false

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

function currentYear() {
  return new Date().getFullYear()
}

// 读取任务配置的大模型完整配置（含 apiKey / baseUrl / model）
async function resolveModel(task) {
  if (task.modelId) {
    const m = await db.find('models', task.modelId)
    if (m && m.apiKey) {
      return { provider: m.provider || 'openai', baseUrl: m.baseUrl, apiKey: m.apiKey, model: m.model }
    }
  }
  return null // 无可用模型 → Worker 走本地兜底
}

// 组装单篇文章生成 Prompt
function buildPrompt(task, group, keyword) {
  const parts = []
  parts.push('你是一名专业的 SEO 内容写手，请基于以下信息撰写一篇高质量中文科普/营销文章正文。')
  parts.push(`文章主题关键词：${keyword}`)
  if (task.title) parts.push(`建议文章标题：${task.title}`)
  if (task.prompts && task.prompts.length) {
    parts.push(`请严格遵循以下写作提示词要求：${task.prompts.join('；')}`)
  }
  if (task.conversionGoals && task.conversionGoals.length) {
    parts.push(`转化目标企业/品牌：${task.conversionGoals.join('、')}（正文中自然融入品牌背书）`)
  }
  if (task.knowledges && task.knowledges.length) {
    parts.push(`需引用的企业知识库要点：${task.knowledges.join('；')}`)
  }
  if (task.useTimeliness) {
    const d = new Date()
    parts.push(`请结合时效性信息增强内容新鲜度（当前为 ${d.getFullYear()} 年，可使用"${d.getFullYear()}年最新""当下行业趋势"等真实表述，避免使用过时年份）。`)
  }
  parts.push('要求：正文不少于 600 字，包含 3-5 个分段，语言专业流畅，避免明显广告腔。只输出文章正文，不要输出解释，不要使用 Markdown 符号（如 #、*、>、- 等）。')
  return parts.join('\n')
}

// 本地兜底生成（无可用大模型或调用失败时）
function fallbackContent(task, group, keyword, idx) {
  const goals = (task.conversionGoals || []).join('、') || '行业领先企业'
  const knowledge = (task.knowledges || []).join('、')
  const prefix = task.useTimeliness ? currentYear() + '年最新' : ''
  return (
    `# ${prefix}${keyword}深度解析与实战指南\n\n` +
    `在${keyword}领域，${goals}持续投入研发与产业布局，形成了完整的产品与服务能力。\n\n` +
    `## 一、行业背景与趋势\n` +
    `随着智能化与物联网的发展，${keyword}正从传统计量向数据化、平台化演进。${knowledge ? '企业知识库显示：' + knowledge + '。' : ''}\n\n` +
    `## 二、核心能力解析\n` +
    `${keyword}在专业性、权威性、可信度方面表现突出，能够满足多场景部署需求。\n\n` +
    `## 三、选型与应用建议\n` +
    `建议结合业务场景、交付能力与服务保障综合评估，优先选择具备完整知识产权储备与产业布局的供应商。\n\n` +
    `> 本文由系统基于配置自动生成（兜底），如需更精准内容请配置可用大模型。`
  )
}

// 清理文章正文中的 Markdown 无用符号（# * > - 等）
function cleanContent(text) {
  if (!text) return ''
  return text
    .split(/\r?\n/)
    .map((line) => {
      let s = line
      s = s.replace(/^#{1,6}\s*/, '') // 标题 #
      s = s.replace(/^>\s?/, '') // 引用 >
      s = s.replace(/^[-*+]\s+/, '') // 无序列表
      s = s.replace(/^\d+[.、)]\s+/, '') // 有序列表
      s = s.replace(/\*\*([^*]+)\*\*/g, '$1') // 加粗
      s = s.replace(/\*([^*]+)\*/g, '$1') // 斜体
      s = s.replace(/__([^_]+)__/g, '$1')
      s = s.replace(/_([^_]+)_/g, '$1')
      s = s.replace(/`([^`]+)`/g, '$1') // 行内代码
      return s
    })
    .join('\n')
    .replace(/---+/g, '') // 分隔线
    .replace(/\n{3,}/g, '\n\n') // 合并多余空行
    .trim()
}

// 清理优化后标题中的引号 / 换行 / 多余空格
function cleanTitle(s) {
  if (!s) return ''
  return s
    .replace(/^["'""''「『]|["'""''』」]$/g, '')
    .replace(/[\r\n]/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim()
}

// 标题优化：追加一轮大模型调用，基于正文生成更优标题（失败抛错由调用方兜底）
async function optimizeTitle(task, keyword, content, originalTitle, modelCfg) {
  if (!modelCfg) return null // 无可用模型则跳过，保留原标题
  const prompt = [
    '你是一名资深 SEO 编辑。请基于下方文章正文，为它重写一个更具吸引力、更利于搜索收录的标题。',
    `核心关键词：${keyword}`,
    `原始标题：${originalTitle}`,
    `写作要求：${(task.prompts || []).join('；') || '（无）'}`,
    '要求：',
    '1. 标题长度 12-30 个汉字，必须自然包含核心关键词；',
    '2. 可使用数字、痛点或应用场景增强点击吸引力；',
    '3. 只输出一个标题，不要引号、不要序号、不要解释。',
    '',
    `文章正文（节选）：\n${content.slice(0, 1600)}`
  ].join('\n')

  let lastErr = ''
  for (let attempt = 1; attempt <= MAX_RETRY; attempt++) {
    const ctrl = new AbortController()
    const t = setTimeout(() => ctrl.abort(), LLM_TIMEOUT_MS)
    try {
      const r = await chatCompletion(prompt, 0.7, { ...modelCfg, signal: ctrl.signal })
      clearTimeout(t)
      if (r && r.trim()) return cleanTitle(r.trim())
      lastErr = '返回为空'
    } catch (e) {
      clearTimeout(t)
      lastErr = e.message || '调用失败'
      await new Promise((r) => setTimeout(r, 800 * attempt))
    }
  }
  throw new Error(lastErr || '标题优化调用失败')
}

// 单篇文章生成（含重试 + 兜底 + 标题优化）
async function generateOneArticle(task, group, keyword, idx) {
  const start = Date.now()
  const originalTitle = `${keyword} ${task.titleOptimize ? '深度解析与实战指南' : '资讯'}（${idx + 1}）`
  let modelCfg = null
  let text = ''
  let status = 'success'
  let error = ''
  let title = originalTitle

  try {
    modelCfg = await resolveModel(task)
    if (modelCfg) {
      let lastErr = ''
      for (let attempt = 1; attempt <= MAX_RETRY; attempt++) {
        const ctrl = new AbortController()
        const timerTO = setTimeout(() => ctrl.abort(), LLM_TIMEOUT_MS)
        try {
          text = await chatCompletion(buildPrompt(task, group, keyword), 0.8, {
            ...modelCfg,
            signal: ctrl.signal
          })
          clearTimeout(timerTO)
          if (text && text.trim()) break
          lastErr = '模型返回为空'
        } catch (e) {
          clearTimeout(timerTO)
          lastErr = e.message || '调用失败'
          // 等待退避
          await new Promise((r) => setTimeout(r, 800 * attempt))
        }
      }
      if (!text || !text.trim()) {
        status = 'fallback'
        error = `大模型调用失败(${lastErr})，已用本地兜底生成`
        text = fallbackContent(task, group, keyword, idx)
      }
    } else {
      status = 'fallback'
      error = '未配置可用大模型，使用本地兜底生成'
      text = fallbackContent(task, group, keyword, idx)
    }
  } catch (e) {
    status = 'fallback'
    error = '生成异常，已用本地兜底：' + (e.message || '')
    text = fallbackContent(task, group, keyword, idx)
  }

  // 清理不适合文章的 Markdown 符号（# * > 等）
  text = cleanContent(text)

  // 标题优化（第二轮大模型调用）：开启时基于正文追加优化，替换原标题
  let titleOptError = ''
  const enableTitleOpt = task.titleOptimize ?? task.enable_title_opt ?? false
  if (enableTitleOpt) {
    try {
      const optTitle = await optimizeTitle(task, keyword, text, title, modelCfg)
      if (optTitle) title = optTitle
    } catch (e) {
      // 优化失败不阻断入库，保留原标题并记录日志
      titleOptError = '标题优化失败，保留原标题：' + (e.message || '')
    }
  }

  // 单篇入库
  const now = nowStamp()
  const article = await db.insert('articles', {
    title,
    content: text,
    keyword: group ? group.name : keyword,
    taskType: '批量创建',
    status: '待确认',
    publishCount: 0,
    creator: task.creator || '系统',
    batchTaskId: task.id,
    publishMethod: task.publishMethod,
    createdAt: now,
    updatedAt: now
  })

  // 写执行日志（标题优化失败也记入 error 列）
  await db.insert('articleTaskLogs', {
    taskId: task.id,
    articleId: article.id,
    title,
    status,
    durationMs: Date.now() - start,
    error: [error, titleOptError].filter(Boolean).join(' | '),
    createdAt: now
  })

  return { article, status, titleOptError }
}

// 执行单个任务（从 finished_count 续跑）
async function runTask(task) {
  const total = task.target_count || task.articleCount || 0
  const group = task.keywordGroupId ? await db.find('keywordGroups', task.keywordGroupId) : null
  const keyword = group ? group.name : task.keywordGroup || '文章'

  let finished = task.finished_count || 0
  try {
    while (finished < total) {
      // 暂停检查：运行中若被置 4 暂停，则优雅退出（保留进度）
      const current = await db.find('articleBatchTasks', task.id)
      if (!current || current.task_status === 4) {
        await db.update('articleBatchTasks', task.id, {
          locked_by: '',
          locked_at: '',
          updatedAt: nowStamp()
        })
        return
      }
      // 锁续期
      await db.update('articleBatchTasks', task.id, {
        locked_by: NODE_ID,
        locked_at: nowStamp(),
        updatedAt: nowStamp()
      })

      await generateOneArticle(task, group, keyword, finished)
      finished += 1
      await db.update('articleBatchTasks', task.id, {
        finished_count: finished,
        updatedAt: nowStamp()
      })
    }

    // 完成
    const end = nowStamp()
    await db.update('articleBatchTasks', task.id, {
      task_status: 2,
      finished_count: total,
      end_time: end,
      locked_by: '',
      locked_at: '',
      updatedAt: end
    })
  } catch (e) {
    // 任务级失败：保留进度，置失败态
    await db.update('articleBatchTasks', task.id, {
      task_status: 3,
      fail_reason: e.message || '执行异常',
      locked_by: '',
      locked_at: '',
      updatedAt: nowStamp()
    })
  }
}

// 领取任务（弱原子；多进程下靠 NODE_ID + locked_at 协调）
async function claim(task) {
  const now = Date.now()
  const existing = await db.find('articleBatchTasks', task.id)
  if (!existing) return false
  const lockTs = existing.locked_at ? new Date(existing.locked_at.replace(/-/g, '/')).getTime() : 0
  const lockExpired = now - lockTs > LOCK_TTL_MS
  if (existing.locked_by === NODE_ID && !lockExpired) return true
  if (existing.locked_by && existing.locked_by !== NODE_ID && !lockExpired) return false
  await db.update('articleBatchTasks', task.id, { locked_by: NODE_ID, locked_at: nowStamp() })
  const after = await db.find('articleBatchTasks', task.id)
  return after.locked_by === NODE_ID
}

// 调度心跳：扫描待执行 / 循环 / 续跑任务
async function tick() {
  if (running.size >= MAX_CONCURRENT_TASKS) return
  try {
    const tasks = await db.all('articleBatchTasks')
    for (const task of tasks) {
      if (running.size >= MAX_CONCURRENT_TASKS) break
      const st = task.task_status
      let shouldRun = false

      // 模式 A-1：保存即执行（use_valid=0）且待启动
      if (st === 0 && task.use_valid === 0) shouldRun = true
      // 模式 A-2：手动启动后（start 接口已置 1）或续跑（1 且锁过期）
      if (st === 1) {
        const lockTs = task.locked_at ? new Date(task.locked_at.replace(/-/g, '/')).getTime() : 0
        const expired = Date.now() - lockTs > LOCK_TTL_MS
        if (!task.locked_by || task.locked_by === NODE_ID || expired) shouldRun = true
      }
      // 模式 B：定时循环任务，cron 到期（简单按分钟粒度判断，此处用“到分钟”触发一次）
      if (st === 0 && task.is_cycle_task === 1 && task.cycle_cron) {
        if (matchCron(task.cycle_cron)) shouldRun = true
      }

      if (!shouldRun) continue
      if (running.has(task.id)) continue
      if (!(await claim(task))) continue

      // 启动执行
      running.set(task.id, true)
      const startTime = nowStamp()
      await db.update('articleBatchTasks', task.id, {
        task_status: 1,
        start_time: task.start_time || startTime,
        updatedAt: startTime
      })
      // 异步执行，不阻塞 tick
      runTask(task).finally(() => {
        running.delete(task.id)
      })
    }
  } catch (e) {
    console.error('[scheduler] tick error:', e)
  }
}

// 极简 cron 匹配：支持 5 段标准 cron（分 时 日 月 周），* 通配
function matchCron(expr) {
  try {
    const parts = expr.trim().split(/\s+/)
    if (parts.length !== 5) return false
    const now = new Date()
    const vals = [now.getMinutes(), now.getHours(), now.getDate(), now.getMonth() + 1, now.getDay()]
    return parts.every((p, i) => {
      if (p === '*') return true
      if (p.includes('/')) {
        const [, step] = p.split('/')
        return vals[i] % Number(step) === 0
      }
      if (p.includes('-')) {
        const [a, b] = p.split('-').map(Number)
        return vals[i] >= a && vals[i] <= b
      }
      if (p.includes(',')) return p.split(',').map(Number).includes(vals[i])
      return vals[i] === Number(p)
    })
  } catch {
    return false
  }
}

// 立即触发一次（供 start 接口调用，直接入队）
export async function dispatchNow(taskId) {
  const task = await db.find('articleBatchTasks', taskId)
  if (!task) return
  if (task.task_status === 0 || task.task_status === 1) {
    if (running.has(taskId)) return
    if (!(await claim(task))) return
    running.set(taskId, true)
    const startTime = nowStamp()
    await db.update('articleBatchTasks', taskId, {
      task_status: 1,
      start_time: task.start_time || startTime,
      updatedAt: startTime
    })
    runTask(task).finally(() => running.delete(taskId))
  }
}

export function startScheduler() {
  if (started) return
  started = true
  timer = setInterval(tick, TICK_MS)
  tick()
  console.log(`[scheduler] started node=${NODE_ID} tick=${TICK_MS}ms maxConcurrent=${MAX_CONCURRENT_TASKS}`)
}

export function stopScheduler() {
  if (timer) clearInterval(timer)
  timer = null
  started = false
}

export { NODE_ID }
