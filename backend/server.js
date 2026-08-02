import express from 'express'
import cors from 'cors'
import authRouter from './src/routes/auth.js'
import dashboardRouter from './src/routes/dashboard.js'
import articlesRouter from './src/routes/articles.js'
import accountRouter from './src/routes/account.js'
import settingsRouter from './src/routes/settings.js'
import modelsRouter from './src/routes/models.js'
import sensitiveRouter from './src/routes/sensitive.js'
import collectionRouter from './src/routes/collection.js'
import assetsRouter from './src/routes/assets.js'
import knowledgesRouter from './src/routes/knowledges.js'
import goalsRouter from './src/routes/goals.js'
import imageAlbumsRouter from './src/routes/image-albums.js'
import imageMaterialsRouter from './src/routes/image-materials.js'
import videoAlbumsRouter from './src/routes/video-albums.js'
import videoMaterialsRouter from './src/routes/video-materials.js'
import articleTemplatesRouter from './src/routes/article-templates.js'
import videosRouter from './src/routes/videos.js'
import publishRouter from './src/routes/publish.js'
import articleBatchTasksRouter from './src/routes/article-batch-tasks.js'
import identityRouter from './src/routes/identity.js'
import mediaAccountsRouter from './src/routes/media-accounts.js'
import { requireAuth } from './src/middleware/auth.js'
import { init } from './src/db.js'
import { startScheduler } from './src/services/task-scheduler.js'
import { startAutoPublishScheduler } from './src/services/auto-publish-scheduler.js'
import { readFileSync, existsSync } from 'fs'

// 零依赖读取 backend/.env（LLM 配置等），不覆盖已有环境变量
try {
  const envPath = new URL('./.env', import.meta.url)
  if (existsSync(envPath)) {
    const text = readFileSync(envPath, 'utf-8')
    for (const line of text.split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/i)
      if (m && !(m[1] in process.env)) {
        process.env[m[1]] = m[2].replace(/^["']|["']$/g, '')
      }
    }
    console.log('[env] loaded backend/.env')
  }
} catch (e) {
  console.warn('[env] skip', e.message)
}

const app = express()
// 默认 3003：本机 3001/3002 已被环境内的其他进程占用，3003 为本项目后端稳定端口
const PORT = process.env.PORT || 3003

app.use(cors())
app.use(express.json({ limit: '100mb' }))
app.use(express.urlencoded({ extended: true, limit: '100mb' }))

// 健康检查
app.get('/api/v1/health', (req, res) => {
  res.json({ status: 'ok', time: new Date().toISOString() })
})

// 登录接口（免鉴权）
app.use('/api/v1', authRouter)

// 其余接口统一校验 Bearer Token（替代原 mock 免登录）
app.use('/api/v1', requireAuth, dashboardRouter)
app.use('/api/v1', requireAuth, articlesRouter)
app.use('/api/v1', requireAuth, accountRouter)
app.use('/api/v1', requireAuth, settingsRouter)
app.use('/api/v1', requireAuth, modelsRouter)
app.use('/api/v1', requireAuth, sensitiveRouter)
app.use('/api/v1', requireAuth, collectionRouter)
app.use('/api/v1', requireAuth, assetsRouter)
app.use('/api/v1', requireAuth, identityRouter)
app.use('/api/v1', requireAuth, mediaAccountsRouter)
app.use('/api/v1', requireAuth, knowledgesRouter)
app.use('/api/v1', requireAuth, goalsRouter)
app.use('/api/v1', requireAuth, imageAlbumsRouter)
app.use('/api/v1', requireAuth, imageMaterialsRouter)
app.use('/api/v1', requireAuth, videoAlbumsRouter)
app.use('/api/v1', requireAuth, videoMaterialsRouter)
app.use('/api/v1', requireAuth, articleTemplatesRouter)
app.use('/api/v1', requireAuth, videosRouter)
app.use('/api/v1', requireAuth, publishRouter)
app.use('/api/v1', requireAuth, articleBatchTasksRouter)

// 兜底 404
app.use('/api', (req, res) => {
  res.status(404).json({ message: '接口不存在' })
})

// 先初始化数据库（连接 MongoDB + 种子数据），再启动 HTTP 服务
init()
  .then(() => {
    // 启动文章批量创作异步调度器 / Worker
    startScheduler()
    // 启动文章自动发布定时调度器
    startAutoPublishScheduler()
    app.listen(PORT, () => {
      console.log(`[geo-platform-backend] API running at http://localhost:${PORT}`)
    })
  })
  .catch((err) => {
    console.error('[geo-platform-backend] 数据库初始化失败，服务未启动：', err)
    process.exit(1)
  })
