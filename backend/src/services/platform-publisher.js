// 多平台文章发布适配器
// 目标：为「发全域」中绑定的每一个媒体渠道提供统一的 publishToXxx(account, article) 入口。
// - 微信公众号：真实调用微信 API（见 wechat.js）。
// - 其他平台：目前多数平台没有公开/可直接申请的内容发布 API，或需要专项授权。
//   这里先统一实现「凭证校验 + 内容格式化 + 发布入口」的框架；
//   未接入真实 API 的平台默认抛错说明，若设置 PUBLISH_SIMULATE=1 则模拟成功，便于联调 UI。

import { publishToWechat } from './wechat.js'

const SIMULATE = process.env.PUBLISH_SIMULATE === '1'

// ============ 通用工具 ============

export function plainText(html) {
  return String(html || '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<[^>]+>/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

export function cleanHtml(html, allowedTags = []) {
  if (!html) return ''
  let s = String(html)
  // 去掉 style / class / id
  s = s.replace(/\s+(style|class|id)="[^"]*"/gi, '')
  // 去掉危险标签
  s = s.replace(/<\/?(script|style|iframe|head|meta|link|noscript)[^>]*>/gi, '')
  // 如果指定了允许标签，则移除不允许的标签（保留内容）
  if (allowedTags.length > 0) {
    const keep = new Set(allowedTags.map((t) => t.toLowerCase()))
    // 先处理结束标签，再处理开始标签
    s = s.replace(/<\/?([a-z0-9]+)[^>]*>/gi, (match, tag) => {
      const t = tag.toLowerCase()
      if (keep.has(t)) return match
      return ''
    })
  }
  return s
}

export function base64ToBuffer(base64) {
  const m = /^data:(image\/\w+);base64,(.+)$/.exec(base64 || '')
  const buf = Buffer.from(m ? m[2] : base64, 'base64')
  return { buffer: buf, mime: m ? m[1] : 'image/jpeg', ext: m ? m[1].split('/')[1] : 'jpg' }
}

export function ensureCredentials(account, needAppKey = true, needAppSecret = true) {
  const platform = account.platform || '平台'
  if (needAppKey && !account.appKey) {
    throw new Error(`${platform} 未配置 AppKey / AppID，请在「立身份 → 媒体渠道」补全`)
  }
  if (needAppSecret && !account.appSecret) {
    throw new Error(`${platform} 未配置 AppSecret / 密钥，请在「立身份 → 媒体渠道」补全`)
  }
}

// ============ 平台未接入时的统一占位 ============

function createStubPublisher(platformName, tips = '') {
  return async function publishStub(account, article) {
    ensureCredentials(account, true, true)
    if (SIMULATE) {
      return {
        success: true,
        message: `[模拟发布] ${platformName} 真实 API 尚未接入，本次仅在系统内记录发布日志`,
        simulated: true
      }
    }
    const extra = tips || `请前往 ${platformName} 内容后台手动发布，或联系技术支持接入开放 API。`
    throw new Error(`${platformName} 开放接口尚未接入。${extra}`)
  }
}

// ============ 各平台发布入口 ============

export { publishToWechat }

export const publishToToutiao = createStubPublisher('今日头条', '今日头条号（mp.toutiao.com）需申请「头条内容开放平台」权限。')
export const publishToBaijiahao = createStubPublisher('百家号', '百家号（baijiahao.baidu.com）需申请「百度内容开放平台」内容发布接口。')
export const publishToSohu = createStubPublisher('搜狐号', '搜狐号（mp.sohu.com）暂未提供公开内容发布 API。')
export const publishToXiaohongshu = createStubPublisher('小红书', '小红书开放平台（open.xiaohongshu.com）需申请「创作者服务」内容发布权限。')
export const publishToWangyi = createStubPublisher('网易号', '网易号（mp.163.com）暂未提供公开内容发布 API。')
export const publishToBilibili = createStubPublisher('哔哩哔哩', '哔哩哔哩（member.bilibili.com）专栏/图文发布需申请开放平台或 web 授权方案。')
export const publishToQiehao = createStubPublisher('企鹅号', '企鹅号（om.qq.com）需申请「腾讯内容开放平台」内容发布接口。')
export const publishToSmzdm = createStubPublisher('值得买', '什么值得买（www.smzdm.com）暂未提供公开内容发布 API。')
export const publishToDouyin = createStubPublisher('抖音', '抖音开放平台（open.douyin.com）需申请「视频/图文发布」权限。')
export const publishToKuaishou = createStubPublisher('快手', '快手开放平台（open.kuaishou.com）需申请「内容发布」权限。')
export const publishToXiecheng = createStubPublisher('携程', '携程旅行家/社区内容接口需申请专项合作权限。')

// ============ 统一分发入口 ============

const PLATFORM_HANDLERS = {
  微信公众号: publishToWechat,
  今日头条: publishToToutiao,
  百家号: publishToBaijiahao,
  搜狐号: publishToSohu,
  小红书: publishToXiaohongshu,
  网易号: publishToWangyi,
  哔哩哔哩: publishToBilibili,
  企鹅号: publishToQiehao,
  值得买: publishToSmzdm,
  抖音: publishToDouyin,
  快手: publishToKuaishou,
  携程: publishToXiecheng
}

export async function publishToPlatform(account, article) {
  const platform = account.platform
  const handler = PLATFORM_HANDLERS[platform]
  if (!handler) {
    throw new Error(`不支持的平台类型：${platform}`)
  }
  return handler(account, article)
}

export function getSupportedPlatforms() {
  return Object.keys(PLATFORM_HANDLERS)
}

export default {
  publishToWechat,
  publishToToutiao,
  publishToBaijiahao,
  publishToSohu,
  publishToXiaohongshu,
  publishToWangyi,
  publishToBilibili,
  publishToQiehao,
  publishToSmzdm,
  publishToDouyin,
  publishToKuaishou,
  publishToXiecheng,
  publishToPlatform,
  getSupportedPlatforms
}
