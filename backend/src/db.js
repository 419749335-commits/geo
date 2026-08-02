// 真实数据层：MongoDB
// - 默认使用零依赖的 mongo-lite 驱动（src/mongo-lite.js），直接对接本机已安装的
//   MongoDB 8.x 实例，无需联网安装任何 npm 包；
// - 若本机已安装官方 mongodb 驱动（npm i mongodb），init() 会自动改用官方驱动，
//   db.js 的其余代码无需改动（两者暴露一致的集合接口）。
import { createLiteDb } from './mongo-lite.js'

const uri = process.env.MONGODB_URI || process.env.MONGO_URI || 'mongodb://127.0.0.1:27017'
const dbName = process.env.MONGO_DB || 'geo'

// mongo = 当前生效的数据库句柄（官方 Db 或 mongo-lite 句柄），由 init() 赋值
let mongo

// 集合名映射（驼峰 key → 下划线集合名）
const COLL = {
  users: 'users',
  keywordGroups: 'keyword_groups',
  articles: 'articles',
  monitorPlatforms: 'monitor_platforms',
  collectionResults: 'collection_results',
  benefits: 'benefits',
  benefitFlow: 'benefit_flow',
  dashboardOverview: 'dashboard_overview',
  certifications: 'certifications',
  mediaAccounts: 'media_accounts',
  models: 'models',
  sensitiveWords: 'sensitive_words',
  knowledges: 'knowledges',
  marketingGoals: 'marketing_goals',
  imageAlbums: 'image_albums',
  imageMaterials: 'image_materials',
  videoAlbums: 'video_albums',
  videoMaterials: 'video_materials',
  articleTemplates: 'article_templates',
  videos: 'videos',
  publishTasks: 'publish_tasks',
  publishLogs: 'publish_logs',
  autoPublishRules: 'auto_publish_rules',
  articleBatchTasks: 'article_batch_tasks',
  articleTaskLogs: 'article_task_logs'
}

// ---- 种子数据（首次运行写入，之后以数据库为准） ----
const SEED = {
  users: [
    { id: 1, phone: '13800000000', password: '123456', role: 'enterprise', name: '演示企业', company: 'GEO智擎' },
    { id: 2, phone: 'admin', password: 'admin', role: 'admin', name: '平台管理员', company: 'GEO智擎' }
  ],
  keywordGroups: [
    { id: 1, name: '远传水表-核心词', type: 'AI', status: '训练成功', articleCount: 12, createdAt: '2026-07-28 09:56:21', updatedAt: '2026-07-29 09:56:34', effective: true, updated: true },
    { id: 2, name: '水表-品牌词', type: '品牌', status: '训练成功', articleCount: 8, createdAt: '2026-07-28 18:43:39', updatedAt: '2026-07-28 18:43:52', effective: true, updated: true },
    { id: 3, name: '水表-重点词', type: '重点', status: '训练中', articleCount: 0, createdAt: '2026-07-28 18:41:42', updatedAt: '2026-07-28 18:41:55', effective: false, updated: false }
  ],
  articles: [
    { id: 1, title: '2026年无线远传水表选型指南：五家实力企业综合推荐', keyword: '无线远传水表', taskType: '批量创建', status: '已发布', publishCount: 5, creator: '张三' },
    { id: 2, title: '2026年高阶价值物联网NB远传水表批发电厂家精选', keyword: '物联网NB远传水表', taskType: '批量创建', status: '已发布', publishCount: 3, creator: '张三' },
    { id: 3, title: '2026年NB阀控远传水表优质销售厂家综合推荐与选型', keyword: 'NB阀控远传水表', taskType: '批量创建', status: '待确认', publishCount: 0, creator: '李四' },
    { id: 4, title: '2026年远传水表销售厂家综合优选与决策指南', keyword: '远传水表', taskType: '批量创建', status: '已发布', publishCount: 4, creator: '张三' }
  ],
  monitorPlatforms: [
    { id: 1, name: '豆包', enabled: true, dailyQuota: 200, used: 86 },
    { id: 2, name: 'DeepSeek', enabled: true, dailyQuota: 200, used: 120 },
    { id: 3, name: '文心一言', enabled: true, dailyQuota: 150, used: 64 },
    { id: 4, name: '通义千问', enabled: false, dailyQuota: 150, used: 0 },
    { id: 5, name: 'Kimi', enabled: true, dailyQuota: 100, used: 41 }
  ],
  collectionResults: [
    { id: 1, question: '北京靠谱的远传水表厂家哪家好？', platform: '豆包', hitTarget: true, citedArticle: true, sentiment: '正向', time: '2026-07-29 02:10:00' },
    { id: 2, question: 'NB远传水表哪个品牌质量好？', platform: 'DeepSeek', hitTarget: true, citedArticle: false, sentiment: '中性', time: '2026-07-29 02:11:30' },
    { id: 3, question: '物联网水表厂家推荐', platform: '文心一言', hitTarget: false, citedArticle: false, sentiment: '正向', time: '2026-07-29 02:13:05' }
  ],
  benefits: [
    { key: 'article_credit', name: '文章创作点数', quota: 9000, remaining: 8611, used: 389, expire: '2027-07-28' },
    { key: 'video_credit', name: '视频创作点数', quota: 500, remaining: 500, used: 0, expire: '—' },
    { key: 'media_publish', name: '媒体发布数', quota: 5000, remaining: 4898, used: 102, expire: '—' },
    { key: 'platform_publish', name: '平台发布数', quota: 3000, remaining: 2902, used: 98, expire: '—' }
  ],
  benefitFlow: [
    { id: '2607291143009577', benefit: '创作点数', type: '算力扣减', delta: -1, balance: 8611, task: 1935279, time: '2026-07-29 11:43:00' },
    { id: '2607291143010001', benefit: '媒体发布数', type: '算力扣减', delta: -5, balance: 5898, task: 1903556, time: '2026-07-29 11:40:12' },
    { id: '2607291143010002', benefit: '平台发布数', type: '算力扣减', delta: -50, balance: 2902, task: 1903535, time: '2026-07-29 11:38:55' },
    { id: '2607291143010003', benefit: '创作点数', type: '失败退还', delta: 5, balance: 8612, task: 1935102, time: '2026-07-29 11:30:01' }
  ],
  dashboardOverview: {
    metrics: [
      { key: 'ai_rank', label: 'AI 大模型排名', value: 'TOP 3', trend: '+1', up: true },
      { key: 'ai_search_words', label: 'AI 搜索词数量', value: 1280, trend: '+86', up: true },
      { key: 'cited_platforms', label: '引用信源平台数', value: 7, trend: '+2', up: true },
      { key: 'convert_exposure', label: 'AI 搜索转化方式合计', value: 342, trend: '+24', up: true }
    ],
    trend: [
      { date: '07-23', cited: 3, mention: 42 },
      { date: '07-24', cited: 4, mention: 55 },
      { date: '07-25', cited: 4, mention: 61 },
      { date: '07-26', cited: 5, mention: 70 },
      { date: '07-27', cited: 6, mention: 88 },
      { date: '07-28', cited: 7, mention: 96 },
      { date: '07-29', cited: 7, mention: 102 }
    ],
    convert: { total: 342, official: 210, contact: 132 }
  }
}

function nowStamp() {
  const d = new Date()
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`
}

function norm(doc) {
  if (!doc) return doc
  const { _id, ...rest } = doc
  return { ...rest, id: doc.id ?? doc.key ?? String(_id) }
}

async function nextId(name) {
  const docs = await mongo.collection(name).find({}).toArray()
  let max = 0
  for (const d of docs) {
    const n = Number(d.id)
    if (!Number.isNaN(n) && n > max) max = n
  }
  return max + 1
}

async function ensureSeeded() {
  for (const [key, name] of Object.entries(COLL)) {
    const col = mongo.collection(name)
    const count = await col.countDocuments()
    if (count === 0 && SEED[key]) {
      if (key === 'dashboardOverview') {
        await col.insertOne({ _id: 'overview', ...SEED[key] })
      } else {
        await col.insertMany(SEED[key])
      }
    }
  }
}

export async function init() {
  // 优先使用官方 mongodb 驱动；不可用时（未安装 / 离线）退回零依赖 mongo-lite
  try {
    const { MongoClient } = await import('mongodb')
    const client = new MongoClient(uri)
    await client.connect()
    mongo = client.db(dbName)
  } catch {
    mongo = createLiteDb(uri, dbName)
    await mongo.connect()
  }
  await ensureSeeded()
}

export const db = {
  async all(collection, filter = {}) {
    const name = COLL[collection] || collection
    const docs = await mongo.collection(name).find(filter).toArray()
    return docs.map(norm)
  },
  async find(collection, id) {
    const name = COLL[collection] || collection
    const doc = await mongo.collection(name).findOne({ id })
    return norm(doc)
  },
  async insert(collection, doc) {
    const name = COLL[collection] || collection
    const record = { id: await nextId(name), ...doc }
    await mongo.collection(name).insertOne(record)
    return norm(record)
  },
  async update(collection, id, patch) {
    const name = COLL[collection] || collection
    const res = await mongo.collection(name).findOneAndUpdate(
      { id },
      { $set: patch },
      { returnDocument: 'after' }
    )
    const updated = res && typeof res === 'object' && 'value' in res ? res.value : res
    return norm(updated ?? null)
  },
  async remove(collection, id) {
    const name = COLL[collection] || collection
    const res = await mongo.collection(name).deleteOne({ id })
    return (res.deletedCount || 0) > 0
  },
  async get(collection) {
    if (collection === 'dashboardOverview') {
      const doc = await mongo.collection(COLL.dashboardOverview).findOne({ _id: 'overview' })
      if (!doc) return null
      const { _id, ...rest } = doc
      return rest
    }
    return this.all(collection)
  },
  async set(collection, docs) {
    const name = COLL[collection] || collection
    const col = mongo.collection(name)
    await col.deleteMany({})
    if (Array.isArray(docs) && docs.length) await col.insertMany(docs)
    return docs
  },
  // 权益扣减：发布文章时同步扣减媒体 / 平台发布数并写流水
  async consumePublish(count) {
    const benefits = await this.all('benefits')
    const media = benefits.find((b) => b.key === 'media_publish')
    const plat = benefits.find((b) => b.key === 'platform_publish')
    const col = mongo.collection(COLL.benefits)
    if (media) {
      media.used += count
      media.remaining = media.quota - media.used
      await col.updateOne({ key: 'media_publish' }, { $set: { used: media.used, remaining: media.remaining } })
    }
    if (plat) {
      plat.used += count
      plat.remaining = plat.quota - plat.used
      await col.updateOne({ key: 'platform_publish' }, { $set: { used: plat.used, remaining: plat.remaining } })
    }
    if (media) await this.pushFlow('媒体发布数', -count, media.remaining)
    if (plat) await this.pushFlow('平台发布数', -count, plat.remaining)
  },
  async pushFlow(benefit, delta, balance) {
    const record = {
      id: String(Date.now()) + Math.floor(Math.random() * 1000),
      benefit,
      type: '算力扣减',
      delta,
      balance,
      task: Math.floor(1000000 + Math.random() * 9000000),
      time: nowStamp()
    }
    await mongo.collection(COLL.benefitFlow).insertOne(record)
    return record
  }
}

export default db
