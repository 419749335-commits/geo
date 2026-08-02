// 文章发布服务（供路由和定时调度器复用）
import db from '../db.js'
import { publishToPlatform } from './platform-publisher.js'

export async function publishArticle(userId, articleId, channelIds, creator = '系统') {
  const article = await db.find('articles', Number(articleId))
  if (!article) throw new Error('文章不存在')
  if (article.status !== '已确认' && article.status !== '待发布') {
    throw new Error('文章当前状态不可发布（需为已确认/待发布）')
  }

  const accounts = await db.all('mediaAccounts', { userId })
  const idSet = new Set(channelIds.map((cid) => Number(cid)))
  const selected = accounts.filter((a) => idSet.has(Number(a.id)))
  if (selected.length === 0) throw new Error('所选渠道不可用')

  const results = []
  let successCount = 0

  for (const ch of selected) {
    const channelLabel = `${ch.platform}/${ch.accountName}`
    try {
      const r = await publishToPlatform(ch, article)
      await db.insert('publishLogs', {
        title: article.title,
        kind: 'article',
        channel: channelLabel,
        status: '成功',
        message: r.message || '发布成功',
        creator
      })
      results.push({ channel: channelLabel, ok: true, simulated: !!r.simulated, externalId: r.externalId })
      successCount++
    } catch (e) {
      await db.insert('publishLogs', {
        title: article.title,
        kind: 'article',
        channel: channelLabel,
        status: '失败',
        message: e.message,
        creator
      })
      results.push({ channel: channelLabel, ok: false, error: e.message })
    }
  }

  if (successCount === 0) {
    const err = new Error('所有渠道发布失败，请检查渠道凭证')
    err.results = results
    throw err
  }

  const channelSummary = selected.map((s) => `${s.platform}/${s.accountName}`).join(', ')

  await db.insert('publishTasks', {
    title: article.title,
    kind: 'article',
    channel: channelSummary,
    status: '已发布',
    articleId: article.id,
    creator
  })

  const benefits = await db.all('benefits')
  const media = benefits.find((b) => b.key === 'media_publish')
  const plat = benefits.find((b) => b.key === 'platform_publish')
  const need = successCount
  if (media && plat && (media.remaining < need || plat.remaining < need)) {
    throw new Error('媒体/平台发布数不足，无法发布')
  }
  if (need > 0) {
    await db.consumePublish(need)
  }

  const updated = await db.update('articles', Number(articleId), {
    status: '已发布',
    publishCount: (article.publishCount || 0) + need
  })

  return { article: updated, published: need, results }
}

export default { publishArticle }
