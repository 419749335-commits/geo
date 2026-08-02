// 微信公众号真实发布服务
// 流程：获取 access_token → 上传封面(永久素材) → 写入草稿箱 → 提交发布
// 凭证来自「立身份 / 媒体渠道」中绑定的微信公众号账号：appKey = appid，appSecret = appsecret
const BASE = 'https://api.weixin.qq.com/cgi-bin'

// appid -> { token, expireAt }
const tokenCache = new Map()

async function getAccessToken(appid, secret) {
  const cached = tokenCache.get(appid)
  if (cached && cached.expireAt > Date.now() + 5 * 60 * 1000) {
    return cached.token
  }
  const url = `${BASE}/token?grant_type=client_credential&appid=${encodeURIComponent(
    appid
  )}&secret=${encodeURIComponent(secret)}`
  const resp = await fetch(url, { method: 'GET' })
  const data = await resp.json()
  if (data.errcode) {
    const e = new Error(`获取微信 access_token 失败 (${data.errcode} ${data.errmsg})`)
    e.wechat = data
    throw e
  }
  tokenCache.set(appid, {
    token: data.access_token,
    expireAt: Date.now() + (Number(data.expires_in) || 7200) * 1000
  })
  return data.access_token
}

// base64 dataURL -> 微信永久图片素材，返回 media_id
async function uploadThumb(accessToken, base64) {
  const m = /^data:(image\/\w+);base64,(.+)$/.exec(base64 || '')
  const buf = Buffer.from(m ? m[2] : base64, 'base64')
  const form = new FormData()
  form.append('media', new Blob([buf], { type: m ? m[1] : 'image/jpeg' }), 'cover.jpg')
  const resp = await fetch(`${BASE}/material/add_material?type=image&access_token=${accessToken}`, {
    method: 'POST',
    body: form
  })
  const data = await resp.json()
  if (data.errcode) {
    const e = new Error(`上传封面失败 (${data.errcode} ${data.errmsg})`)
    e.wechat = data
    throw e
  }
  return data.media_id
}

async function addDraft(accessToken, article) {
  const resp = await fetch(`${BASE}/draft/add?access_token=${accessToken}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ articles: [article] })
  })
  const data = await resp.json()
  if (data.errcode) {
    const e = new Error(`写入草稿箱失败 (${data.errcode} ${data.errmsg})`)
    e.wechat = data
    throw e
  }
  return data.media_id
}

async function publishDraft(accessToken, mediaId) {
  const resp = await fetch(`${BASE}/freepublish/submit?access_token=${accessToken}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ media_id: mediaId })
  })
  const data = await resp.json()
  if (data.errcode) {
    const e = new Error(`提交发布失败 (${data.errcode} ${data.errmsg})`)
    e.wechat = data
    throw e
  }
  return data.publish_id
}

// 提取纯文本（用于摘要/标题生成）
function plainText(html) {
  return String(html || '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<[^>]+>/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

// 清洗富文本，使其符合微信图文 content 支持的标签
function cleanWechatContent(html) {
  if (!html) return ''
  let s = String(html)
  // 去掉 style / class 属性（微信对行内样式支持有限，且可能截断）
  s = s.replace(/\s+(style|class|id)="[^"]*"/gi, '')
  // 去掉 script / style / iframe / head / meta 等非法标签
  s = s.replace(/<\/?(script|style|iframe|head|meta|link|noscript)[^>]*>/gi, '')
  // div / section 直接去掉标签保留内容
  s = s.replace(/<\/?(div|section)[^>]*>/gi, '')
  // 保留微信支持的结构标签：h1-6/p/br/hr/strong/em/blockquote/code/pre/ul/ol/li/table/thead/tbody/tr/td/th/img/a/span
  return s
}

// 真实发布到微信公众号
// account: { appKey, appSecret, accountName }
// article: { title, content, cover, creator }
// 返回 { mediaId, publishId }
export async function publishToWechat(account, article) {
  const appid = account.appKey
  const secret = account.appSecret
  if (!appid || !secret) {
    throw new Error('微信公众号未配置 appid/appsecret（请在立身份-媒体渠道中补全）')
  }
  const token = await getAccessToken(appid, secret)

  let thumbMediaId = ''
  if (article.cover) {
    try {
      thumbMediaId = await uploadThumb(token, article.cover)
    } catch (e) {
      // 封面失败不阻断发布，仅记录
      thumbMediaId = ''
      console.warn('[wechat] 封面上传失败:', e.message)
    }
  }

  const draft = {
    title: article.title,
    author: article.creator || '',
    digest: plainText(article.content).slice(0, 64),
    content: cleanWechatContent(article.content),
    thumb_media_id: thumbMediaId,
    need_open_comment: 0,
    only_fans_can_comment: 0
  }
  const mediaId = await addDraft(token, draft)
  const publishId = await publishDraft(token, mediaId)
  return { mediaId, publishId }
}

export default { publishToWechat }
