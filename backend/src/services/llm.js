// 大模型服务层（零依赖：Node 22 全局 fetch）
// - 敏感词过滤：本地词库兜底 + 可选 LLM 复核
// - 拓展词生成：OpenAI 兼容接口（默认 DeepSeek），未配置 key 时回退本地规则生成器
// - 模型来源优先级：① 系统设置中按「应用场景」分配的模型（数据库）② backend/.env 环境变量
//   若两者都未配置，则走本地规则生成器兜底
// - 应用场景（scenario）：keyword_train=关键词训练, content_gen=内容生成,
//   sensitive=敏感词检测, default=通用默认

import db from '../db.js'

const LLM_BASE_URL = process.env.LLM_BASE_URL || 'https://api.deepseek.com/v1/chat/completions'
const LLM_API_KEY = process.env.LLM_API_KEY || ''
const LLM_MODEL = process.env.LLM_MODEL || 'deepseek-chat'

// 应用场景常量
export const SCENARIOS = ['keyword_train', 'content_gen', 'sensitive', 'default']

// 把模型记录转为调用配置
function toConfig(m) {
  return {
    provider: (m && m.provider) || 'custom',
    baseUrl: (m && m.baseUrl) || 'https://api.deepseek.com/v1/chat/completions',
    apiKey: (m && m.apiKey) || '',
    model: (m && m.model) || 'deepseek-chat'
  }
}

// 按应用场景解析可用的模型配置：
// 规则：启用(enabled) + 有 apiKey 的模型中，先精确匹配 scenario，再回退 default，
// 最后回退到 .env 环境变量；都没有则返回 null（调用方走本地兜底）。
export async function resolveModelConfig(scenario) {
  let models = []
  try {
    models = await db.all('models')
  } catch {
    models = []
  }
  const enabled = models.filter((m) => m.enabled !== false && m.apiKey)
  const byScenario = enabled.find((m) => m.scenario === scenario)
  if (byScenario) return toConfig(byScenario)
  const def = enabled.find((m) => m.scenario === 'default')
  if (def) return toConfig(def)
  if (LLM_API_KEY) return { baseUrl: LLM_BASE_URL, apiKey: LLM_API_KEY, model: LLM_MODEL }
  return null
}

// 本地敏感词库（违规内容类，避免政治类词汇；可作为数据库为空时的兜底，并可被后台配置覆盖）
export const SENSITIVE_WORDS = [
  // 色情
  '色情', '裸聊', '约炮', '淫秽', '成人电影',
  // 赌博
  '赌博', '博彩', '赌球', '老虎机', '彩票私彩',
  // 毒品
  '毒品', '冰毒', '海洛因', '大麻', '摇头丸',
  // 违禁品/诈骗
  '枪支', '管制刀具', '仿制枪', '诈骗', '传销', '刷单返利',
  // 暴力/违法
  '杀人', '绑架', '勒索', '制造炸弹', '违禁药品'
]

// 内存缓存：敏感词库（60s TTL），避免每次保存都查库
let _sensitiveCache = null
let _sensitiveCacheAt = 0
const SENSITIVE_TTL = 60 * 1000

async function loadSensitiveWords() {
  const now = Date.now()
  if (_sensitiveCache && now - _sensitiveCacheAt < SENSITIVE_TTL) return _sensitiveCache
  try {
    const rows = await db.all('sensitiveWords')
    const words = Array.from(
      new Set((rows || []).map((r) => (r && r.word ? r.word : '').trim()).filter(Boolean))
    )
    if (words.length) {
      _sensitiveCache = words
      _sensitiveCacheAt = now
      return words
    }
  } catch (e) {
    console.warn('[sensitive] 读取敏感词库失败，使用兜底词库：', e.message)
  }
  return SENSITIVE_WORDS
}

export async function localSensitiveCheck(text) {
  const words = await loadSensitiveWords()
  const hits = []
  const t = text || ''
  for (const w of words) {
    if (w && t.includes(w)) hits.push(w)
  }
  return hits
}

export async function llmSensitiveCheck(text, modelConfig) {
  const localHits = await localSensitiveCheck(text)
  const cfg = modelConfig || null
  if (!cfg || !cfg.apiKey) {
    return { safe: localHits.length === 0, hits: localHits, source: 'local' }
  }
  try {
    const prompt =
      '请严格检查以下文本是否包含色情、赌博、毒品、暴力、诈骗、违禁品等违法违规内容。' +
      '只输出 JSON，不要其它内容，格式：{"safe":true或false,"hits":["命中的词"]}。' +
      '待检测文本：' + (text || '')
    const data = await chatCompletion(prompt, 0, cfg)
    const parsed = JSON.parse(extractJson(data))
    return {
      safe: parsed.safe !== false,
      hits: Array.isArray(parsed.hits) ? parsed.hits : localHits,
      source: 'llm'
    }
  } catch {
    return { safe: localHits.length === 0, hits: localHits, source: 'local-fallback' }
  }
}

// ---- 拓展词生成 ----

function buildPrompt({ productName, keywords }) {
  const core = (Array.isArray(keywords) && keywords.length ? keywords.join('、') : productName) || productName
  return `任务目标：基于产品名称【${productName || core}】和核心关键词【${core}】，生成搜索拓展词。
重要说明：核心关键词已由用户提供，你【不需要】生成关键词，只需生成下面 4 类拓展词。

必须输出的 4 个分类（严格按此顺序，每个分类单独成块，并用【分类名】标注）：
【地区词】国内省市、城市名称，用于地域搜索；
【口碑词】形容商家实力、品质、靠谱程度的修饰形容词；
【行业词】厂家、工厂、供应商、定制、批发这类商业身份词汇；
【问答词】用户提问句式，如哪家好、哪里买、多少钱这类疑问短语。

数量要求（必须严格遵守）：
1.每个分类只生成 5 到 10 条，绝不能超过 10 条；
2.不要输出关键词分类。

格式要求：
1.每一类词汇一条占一行，不要标点符号；
2.贴合B2B工业品、实体工厂采购搜索习惯；
3.词汇不要重复，符合百度/抖音搜索引擎用户真实搜索习惯；
4.严格区分 4 个板块，清晰标注【地区词】【口碑词】【行业词】【问答词】；
5.参考示例词汇风格，不要生成口语化无效词汇。

参考示例库：
地区词参考：北京、上海、广州、深圳
口碑词参考：比较好的、靠谱的、有实力的、专业的、知名的、优秀的、性价比高的、信誉好的
行业词参考：厂家、制造厂、供应商、生产厂家、源头厂家、批发厂家、定制厂家
问答词参考：哪家好、哪家强、哪家靠谱、哪个好、哪家专业、哪家可靠、有哪些、找哪家

用户输入的核心关键词：${core}
接下来请按照规范输出 4 类拓展词（地区词、口碑词、行业词、问答词），每类 5-10 条。`
}

export async function generateExpandWords({ productName, keywords, modelConfig }) {
  const cfg = modelConfig || null
  if (!cfg || !cfg.apiKey) {
    return { ...mockGenerate(productName, keywords), source: 'local' }
  }
  try {
    const raw = await chatCompletion(buildPrompt({ productName, keywords }), 0.8, cfg)
    const parsed = parseCategories(raw)
    if (parsed && Object.keys(parsed).length) {
      return { ...parsed, source: 'llm' }
    }
    return { ...mockGenerate(productName, keywords), source: 'local-fallback' }
  } catch {
    return { ...mockGenerate(productName, keywords), source: 'local-fallback' }
  }
}

// ---- 本地规则生成器（兜底） ----

const REGION_POOL = [
  '北京', '上海', '广州', '深圳', '天津', '重庆', '杭州', '南京', '苏州', '成都',
  '武汉', '西安', '青岛', '济南', '郑州', '长沙', '合肥', '宁波', '无锡', '佛山',
  '东莞', '福州', '厦门', '昆明', '沈阳', '大连', '哈尔滨', '长春', '石家庄', '太原',
  '南昌', '南宁', '贵阳', '兰州', '海口', '常州', '温州', '嘉兴', '南通', '徐州'
]
const REPUTATION_POOL = [
  '比较好的', '靠谱的', '有实力的', '专业的', '知名的', '优秀的',
  '性价比高的', '信誉好的', '行业知名的', '诚信的', '可靠的', '有名的',
  '值得信赖的', '老牌的', '口碑好的', '实力雄厚的'
]
const INDUSTRY_POOL = [
  '厂家', '制造厂', '供应商', '生产厂家', '源头厂家', '批发厂家', '定制厂家',
  '定做厂家', '订购厂家', '批发商', '销售厂家', '企业', '生产商', '销售公司',
  '供应厂家', '品牌', '品牌公司', '工厂直供', '贴牌厂', 'OEM厂家'
]
const QUESTION_POOL = [
  '哪家好', '哪家强', '哪家靠谱', '哪个好', '哪家专业', '哪家可靠', '有哪些',
  '找哪家', '选哪家', '怎么联系', '推荐几家', '推荐', '怎么选择', '怎么选',
  '口碑推荐', '联系方式', '推荐哪家', '业内推荐', '哪里买', '多少钱'
]

function mockGenerate(productName, keywords) {
  const name = (productName || (Array.isArray(keywords) && keywords[0]) || '产品').trim()
  const core = Array.isArray(keywords) && keywords.length ? keywords : [name]
  const keywordLines = Array.from(new Set(core)).filter(Boolean)
  const questionLines = QUESTION_POOL.slice(0, 10).map((q) => `${name}${q}`)
  return {
    regionWords: REGION_POOL.slice(0, 10),
    reputationWords: REPUTATION_POOL.slice(0, 10),
    keywords: keywordLines,
    industryWords: INDUSTRY_POOL.slice(0, 10),
    questionWords: questionLines
  }
}

// ---- 工具函数 ----

export async function chatCompletion(prompt, temperature = 0.8, modelConfig) {
  const cfg = modelConfig || { provider: 'deepseek', baseUrl: LLM_BASE_URL, apiKey: LLM_API_KEY, model: LLM_MODEL }
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), 60000)
  try {
    const isMiniMax = cfg.provider === 'minimax' || cfg.baseUrl.includes('minimax.chat')
    const body = isMiniMax
      ? JSON.stringify({ model: cfg.model, messages: [{ role: 'user', content: prompt }] })
      : JSON.stringify({
          model: cfg.model,
          messages: [{ role: 'user', content: prompt }],
          temperature
        })
    const resp = await fetch(cfg.baseUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer ' + cfg.apiKey
      },
      body,
      signal: ctrl.signal
    })
    if (!resp.ok) {
      const text = await resp.text().catch(() => '')
      throw new Error(`LLM http ${resp.status} (${cfg.baseUrl}) ${text.slice(0, 120)}`)
    }
    const json = await resp.json()
    // MiniMax v2 格式
    if (isMiniMax) {
      if (json && json.base_resp && json.base_resp.status_code !== 0 && json.base_resp.status_code !== undefined) {
        throw new Error(`MiniMax error ${json.base_resp.status_code}: ${json.base_resp.status_msg || ''}`)
      }
      if (json && typeof json.reply === 'string' && json.reply) return json.reply
      const choice = json?.choices?.[0]
      const msg = choice?.messages?.[0] || choice?.message
      return msg?.text || msg?.content || ''
    }
    // OpenAI 兼容格式
    return json?.choices?.[0]?.message?.content || ''
  } finally {
    clearTimeout(timer)
  }
}

// 测试模型连通性：发送一个最小 prompt，验证 key / 接口可用
export async function testModel(modelConfig) {
  const cfg = modelConfig || null
  if (!cfg || !cfg.apiKey) {
    return { ok: false, message: '请先填写 API Key' }
  }
  try {
    const data = await chatCompletion('你好，请只回复两个字：可用', 0, cfg)
    const ok = typeof data === 'string' && data.trim().length > 0
    return { ok, message: ok ? '连接成功' : '模型无返回内容' }
  } catch (e) {
    return { ok: false, message: '连接失败：' + (e && e.message ? e.message : '未知错误') }
  }
}

function extractJson(text) {
  if (!text) return '{}'
  const i = text.indexOf('{')
  const j = text.lastIndexOf('}')
  if (i >= 0 && j > i) return text.slice(i, j + 1)
  return text
}

function parseCategories(text) {
  const result = { regionWords: [], reputationWords: [], keywords: [], industryWords: [], questionWords: [] }
  const map = {
    地区词: 'regionWords',
    口碑词: 'reputationWords',
    关键词: 'keywords',
    行业词: 'industryWords',
    问答词: 'questionWords'
  }
  const blocks = text.split(/【(.+?)】/)
  for (let i = 1; i < blocks.length; i += 2) {
    const label = blocks[i].trim()
    const key = map[label]
    if (!key) continue
    const lines = blocks[i + 1]
      .split(/\r?\n/)
      .map((s) => s.replace(/^\s*[-*•\d.、]+/, '').trim())
      .filter(Boolean)
      .filter((w) => !w.includes('参考') && !w.includes('示例') && w.length <= 30)
    result[key] = lines.slice(0, 10)
  }
  return result
}

export const llmConfigured = Boolean(LLM_API_KEY)
