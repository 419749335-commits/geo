import express from 'express'
import db from '../db.js'
import { issueToken } from '../middleware/auth.js'

const router = express.Router()

// POST /api/v1/user/login
// 演示：手机号+密码匹配种子用户则返回对应身份；否则按企业账号放行（演示方便）
router.post('/user/login', async (req, res) => {
  const { phone_number, password } = req.body || {}
  if (!phone_number || !password) {
    return res.status(400).json({ message: '手机号与密码必填' })
  }
  const users = await db.all('users')
  let user = users.find((u) => u.phone === String(phone_number) && u.password === password)
  if (!user) {
    // 演示兜底：任意手机号+密码以企业账号登录
    user = { id: 0, role: 'enterprise', name: '演示企业', company: 'GEO智擎' }
  }
  const token = issueToken(user)
  res.json({
    token,
    role: user.role,
    name: user.name,
    company: user.company || '',
    expires_in: 86400
  })
})

export default router
