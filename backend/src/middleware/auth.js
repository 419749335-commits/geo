// 鉴权中间件 + 会话管理（真实 Bearer Token，替代原 mock-token）
import crypto from 'node:crypto'
import db from '../db.js'

// token -> session { userId, role, name, expiresAt }
const sessions = new Map()

function issueToken(user) {
  const token = crypto.randomBytes(24).toString('hex')
  const expiresAt = Date.now() + 24 * 60 * 60 * 1000 // 24h
  sessions.set(token, {
    userId: user.id,
    role: user.role,
    name: user.name,
    company: user.company || '',
    expiresAt
  })
  return token
}

// 校验 Bearer Token，失败返回 401
export function requireAuth(req, res, next) {
  const header = req.headers.authorization || ''
  const token = header.startsWith('Bearer ') ? header.slice(7) : ''
  const session = token ? sessions.get(token) : null
  if (!session || session.expiresAt < Date.now()) {
    return res.status(401).json({ message: '未登录或登录已过期' })
  }
  req.session = session
  next()
}

// 校验 Bearer Token 且角色匹配，否则 401 / 403
export function requireRole(allowed) {
  const roles = Array.isArray(allowed) ? allowed : [allowed]
  return (req, res, next) => {
    const header = req.headers.authorization || ''
    const token = header.startsWith('Bearer ') ? header.slice(7) : ''
    const session = token ? sessions.get(token) : null
    if (!session || session.expiresAt < Date.now()) {
      return res.status(401).json({ message: '未登录或登录已过期' })
    }
    if (!roles.includes(session.role)) {
      return res.status(403).json({ message: '权限不足：仅管理员可访问' })
    }
    req.session = session
    next()
  }
}

export { issueToken, sessions }
export default { requireAuth, requireRole, issueToken, sessions }
