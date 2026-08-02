// 文章自动发布定时调度器
// 每 30 秒扫描 auto_publish_rules：找到 enabled=true、status=pending、scheduledAt 已到的任务并执行
import db from '../db.js'
import { publishArticle } from './publisher.js'
import { getNextScheduledAt, formatDateTimeLocal } from './cron.js'

const INTERVAL_MS = 30 * 1000
let timer = null
let running = false

function nowStamp() {
  const d = new Date()
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`
}

async function executeTask(task) {
  // 加简单内存锁：调度器单实例运行，实际场景可扩展为分布式锁
  if (task.status !== 'pending') return
  await db.update('autoPublishRules', task.id, { status: 'running' })

  const userId = task.userId
  const channelIds = Array.isArray(task.channelIds) ? task.channelIds : []
  let articleIds = Array.isArray(task.articleIds) ? task.articleIds : []

  // 未指定文章时，取该用户最新一篇可发布的文章
  if (articleIds.length === 0) {
    const mine = await db.all('articles')
    const candidate = mine
      .filter((a) => a.status === '已确认' || a.status === '待发布')
      .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0))[0]
    if (candidate) articleIds = [candidate.id]
  }

  if (articleIds.length === 0) {
    await db.update('autoPublishRules', task.id, {
      status: 'failed',
      executedAt: nowStamp(),
      message: '没有可发布的文章（需已确认/待发布状态）'
    })
    return
  }

  const creator = '自动发布'
  let totalPublished = 0
  const errors = []

  for (const articleId of articleIds) {
    try {
      const r = await publishArticle(userId, articleId, channelIds, creator)
      totalPublished += r.published || 0
    } catch (e) {
      errors.push(`文章#${articleId}: ${e.message}`)
    }
  }

  const isLoop = task.executeMode === 'loop' && task.cycleCron

  if (errors.length && totalPublished === 0) {
    await db.update('autoPublishRules', task.id, {
      status: 'failed',
      executedAt: nowStamp(),
      message: errors.join('; ')
    })
    return
  }

  if (isLoop) {
    const next = getNextScheduledAt(task.cycleCron)
    if (next) {
      await db.update('autoPublishRules', task.id, {
        status: 'pending',
        scheduledAt: formatDateTimeLocal(next),
        executedAt: nowStamp(),
        message: `本次成功发布 ${totalPublished} 个渠道，下次执行时间 ${formatDateTimeLocal(next)}${errors.length ? '；部分失败：' + errors.join('; ') : ''}`
      })
      return
    }
  }

  await db.update('autoPublishRules', task.id, {
    status: 'completed',
    executedAt: nowStamp(),
    message: errors.length ? `部分成功 ${totalPublished} 个渠道；失败：` + errors.join('; ') : `成功发布 ${totalPublished} 个渠道`
  })
}

async function tick() {
  if (running) return
  running = true
  try {
    const list = await db.all('autoPublishRules', {
      enabled: true,
      status: 'pending'
    })
    const now = Date.now()
    for (const task of list) {
      const scheduledTime = task.scheduledAt ? new Date(task.scheduledAt).getTime() : 0
      if (scheduledTime && scheduledTime <= now) {
        console.log('[auto-publish-scheduler] firing task', task.id, 'scheduledAt=', task.scheduledAt, 'mode=', task.executeMode)
        try {
          await executeTask(task)
        } catch (e) {
          console.error('[auto-publish-scheduler] executeTask error:', e)
          await db.update('autoPublishRules', task.id, {
            status: 'failed',
            executedAt: nowStamp(),
            message: e.message
          })
        }
      }
    }
  } catch (e) {
    console.error('[auto-publish-scheduler] tick error:', e)
  } finally {
    running = false
  }
}

export function startAutoPublishScheduler() {
  if (timer) return
  console.log('[auto-publish-scheduler] started interval=', INTERVAL_MS, 'ms')
  tick().catch(console.error)
  timer = setInterval(tick, INTERVAL_MS)
}

export function stopAutoPublishScheduler() {
  if (timer) {
    clearInterval(timer)
    timer = null
  }
}

export default { startAutoPublishScheduler, stopAutoPublishScheduler }
