import express from 'express'
import db from '../db.js'
import { issueToken } from '../middleware/auth.js'

const router = express.Router()

// POST /api/v1/user/login
// 仅允许 users 集合中已注册且密码匹配的账号登录；未注册/密码错误一律拒绝
router.post('/user/login', async (req, res) => {
  const { phone_number, password } = req.body || {}
  if (!phone_number || !password) {
    return res.status(400).json({ message: '手机号与密码必填' })
  }
  const users = await db.all('users')
  const user = users.find((u) => u.phone === String(phone_number) && u.password === password)
  if (!user) {
    return res.status(401).json({ message: '账号或密码错误，或未注册' })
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
