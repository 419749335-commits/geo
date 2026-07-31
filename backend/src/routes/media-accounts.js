import express from 'express'
import db from '../db.js'

const router = express.Router()

const PLATFORMS = [
  '今日头条', '百家号', '微信公众号', '搜狐号', '小红书', '网易号',
  '哔哩哔哩', '企鹅号', '值得买', '抖音', '快手', '携程'
]

const VALID_STATUS = ['authorized', 'unauthorized', 'expired', 'failed']

function nowStamp() {
  const d = new Date()
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
}

// GET /api/v1/identity/media-accounts?platform=&remark=&accountName=&status=
router.get('/identity/media-accounts', async (req, res) => {
  const userId = req.session.userId
  const { platform, remark, accountName, status } = req.query

  const filter = { userId }
  if (platform) filter.platform = platform
  if (status && VALID_STATUS.includes(status)) filter.authStatus = status

  let rows = await db.all('mediaAccounts', filter)
  if (remark) rows = rows.filter((r) => (r.remark || '').toLowerCase().includes(remark.toLowerCase()))
  if (accountName) rows = rows.filter((r) => (r.accountName || '').toLowerCase().includes(accountName.toLowerCase()))

  // 按平台聚合统计
  const counts = {}
  PLATFORMS.forEach((p) => { counts[p] = 0 })
  const allMine = await db.all('mediaAccounts', { userId })
  allMine.forEach((r) => { if (counts[r.platform] !== undefined) counts[r.platform]++ })

  res.json({
    platforms: PLATFORMS,
    counts,
    limit: 5,
    list: rows.sort((a, b) => (b.id || 0) - (a.id || 0))
  })
})

// POST /api/v1/identity/media-accounts
router.post('/identity/media-accounts', async (req, res) => {
  const userId = req.session.userId
  const { platform, remark, accountName, credentials, accountInfo, appKey, appSecret, authStatus } = req.body || {}

  if (!platform || !PLATFORMS.includes(platform)) {
    return res.status(400).json({ message: '请选择有效的平台' })
  }
  if (!accountName || !String(accountName).trim()) {
    return res.status(400).json({ message: '请输入账号名称' })
  }
  // AppKey / AppSecret 为发布必填项
  if (!appKey || !String(appKey).trim()) {
    return res.status(400).json({ message: '请输入 AppKey（平台开放接口凭证）' })
  }
  if (!appSecret || !String(appSecret).trim()) {
    return res.status(400).json({ message: '请输入 AppSecret（平台开放接口密钥）' })
  }

  const mine = await db.all('mediaAccounts', { userId, platform })
  if (mine.length >= 5) {
    return res.status(400).json({ message: `每个平台最多绑定 5 个账号，${platform} 已达上限` })
  }

  const saved = await db.insert('mediaAccounts', {
    userId,
    platform,
    remark: String(remark || '').trim(),
    accountName: String(accountName).trim(),
    credentials: String(credentials || ''),
    accountInfo: String(accountInfo || ''),
    appKey: String(appKey).trim(),
    appSecret: String(appSecret),
    authStatus: VALID_STATUS.includes(authStatus) ? authStatus : 'unauthorized',
    publishCount: 0,
    createdAt: nowStamp(),
    updatedAt: nowStamp()
  })

  res.status(201).json(saved)
})

// PUT /api/v1/identity/media-accounts/:id
router.put('/identity/media-accounts/:id', async (req, res) => {
  const userId = req.session.userId
  const id = Number(req.params.id)
  const { remark, accountName, credentials, accountInfo, appKey, appSecret, authStatus } = req.body || {}

  const existing = await db.find('mediaAccounts', id)
  if (!existing || existing.userId !== userId) {
    return res.status(404).json({ message: '账号不存在' })
  }

  const patch = { updatedAt: nowStamp() }
  if (remark !== undefined) patch.remark = String(remark).trim()
  if (accountName !== undefined) patch.accountName = String(accountName).trim()
  if (credentials !== undefined) patch.credentials = String(credentials)
  if (accountInfo !== undefined) patch.accountInfo = String(accountInfo)
  if (appKey !== undefined) patch.appKey = String(appKey).trim()
  if (appSecret !== undefined) patch.appSecret = String(appSecret)
  if (authStatus !== undefined && VALID_STATUS.includes(authStatus)) patch.authStatus = authStatus

  const updated = await db.update('mediaAccounts', id, patch)
  res.json(updated)
})

// DELETE /api/v1/identity/media-accounts/:id
router.delete('/identity/media-accounts/:id', async (req, res) => {
  const userId = req.session.userId
  const id = Number(req.params.id)

  const existing = await db.find('mediaAccounts', id)
  if (!existing || existing.userId !== userId) {
    return res.status(404).json({ message: '账号不存在' })
  }

  await db.remove('mediaAccounts', id)
  res.json({ success: true })
})

// POST /api/v1/identity/media-accounts/check-auth
router.post('/identity/media-accounts/check-auth', async (req, res) => {
  const userId = req.session.userId
  const { ids } = req.body || {}

  let rows = []
  if (Array.isArray(ids) && ids.length) {
    rows = (await Promise.all(ids.map((id) => db.find('mediaAccounts', Number(id)))))
      .filter((r) => r && r.userId === userId)
  } else {
    rows = await db.all('mediaAccounts', { userId })
  }

  // 模拟检测：账密 + 账号信息 + AppKey + AppSecret 齐全 → 已授权；否则未授权
  const results = []
  for (const row of rows) {
    const ok = !!(row.credentials && row.accountInfo && row.appKey && row.appSecret)
    const updated = await db.update('mediaAccounts', row.id, {
      authStatus: ok ? 'authorized' : 'unauthorized',
      updatedAt: nowStamp()
    })
    results.push(updated)
  }

  res.json({ checked: results.length, list: results })
})

export default router
