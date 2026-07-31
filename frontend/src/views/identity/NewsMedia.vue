<template>
  <div class="news-media-page">
    <div class="page-intro">
      新闻媒体是 GEO 智擎内容分发的重要信源背书。以下平台可用于后续软文发布与品牌曝光，请选择符合企业定位的媒体渠道。
    </div>

    <!-- 官方媒体 -->
    <div class="media-section">
      <div class="section-title">
        <span class="section-icon official">官</span>
        官方媒体
        <span class="section-count">{{ OFFICIAL.length }} 家</span>
      </div>
      <div class="media-grid">
        <div v-for="item in OFFICIAL" :key="item.name" class="media-card" :title="item.domain || item.name">
          <div class="media-logo" :style="{ background: item.color }">{{ item.abbr }}</div>
          <div class="media-name">{{ item.name }}</div>
          <div v-if="item.domain" class="media-domain">{{ item.domain }}</div>
        </div>
      </div>
    </div>

    <!-- 行业媒体 -->
    <div class="media-section">
      <div class="section-title">
        <span class="section-icon industry">行</span>
        行业媒体
        <span class="section-count">{{ INDUSTRY.length }} 家</span>
      </div>
      <div class="media-grid">
        <div v-for="item in INDUSTRY" :key="item.name" class="media-card" :title="item.domain || item.name">
          <div class="media-logo" :style="{ background: item.color }">{{ item.abbr }}</div>
          <div class="media-name">{{ item.name }}</div>
          <div v-if="item.domain" class="media-domain">{{ item.domain }}</div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
// 颜色池，按截图中各 logo 的主色调近似取值
const COLORS = [
  '#ef4444', '#f97316', '#f59e0b', '#84cc16', '#10b981',
  '#06b6d4', '#3b82f6', '#6366f1', '#8b5cf6', '#a855f7',
  '#ec4899', '#f43f5e', '#0ea5e9', '#14b8a6', '#22c55e'
]
function colorOf(name, offset = 0) {
  let hash = 0
  for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash)
  return COLORS[(Math.abs(hash) + offset) % COLORS.length]
}
function abbrOf(name) {
  // 取品牌名中前两个能代表品牌的字；若包含英文/数字则取前两位
  const en = name.match(/[A-Za-z0-9]+/)
  if (en) return en[0].slice(0, 2).toUpperCase()
  return name.slice(0, 2)
}

const OFFICIAL = [
  { name: '中原经济网', domain: 'www.zyjjw.cn' },
  { name: '山西科技报' },
  { name: '河南新闻网' },
  { name: '科技新闻网' },
  { name: '亮点黔西南', domain: 'ldqxn.com' },
  { name: '咸宁新闻网' },
  { name: '耒阳新闻网', domain: 'www.ly-rm.cn' },
  { name: '邢台网' },
  { name: '中国嘉鱼网', domain: 'www.cnjiayu.com.cn' },
  { name: '四平新闻网' },
  { name: '淄博新闻网', domain: 'www.zbnews.net' },
  { name: '红安网', domain: 'www.redhongan.com' },
  { name: '景德镇新闻网' },
  { name: '云上团风' },
  { name: '盐城网', domain: '0515yc.cn' },
  { name: '中国台州网', domain: 'www.taizhou.com.cn' },
  { name: '浏阳网', domain: 'liuyang.com.cn' }
].map((item) => ({ ...item, abbr: abbrOf(item.name), color: colorOf(item.name) }))

const INDUSTRY = [
  { name: '商业品牌网' },
  { name: '黔浪网', domain: 'www.qsina.cn' },
  { name: '商业新知' },
  { name: '博客园', domain: 'cnblogs.com' },
  { name: '涂料在线', domain: 'www.coatingol.com' },
  { name: '沥青在线', domain: 'www.sinoasphalt.com' },
  { name: '华网' },
  { name: '列举网', domain: 'lieju.com' },
  { name: '百业网', domain: 'baiyewang.com' },
  { name: 'W10系统网' },
  { name: '飘仙建站' },
  { name: '中机在线' },
  { name: '中国化工', domain: 'OKMART.COM' },
  { name: '中国土流网', domain: 'NTW400.COM' },
  { name: 'OK资讯网', domain: 'OKBGH.COM' },
  { name: '深圳资讯网', domain: 'SZFTX.COM' },
  { name: '千百顺网络营销' }
].map((item) => ({ ...item, abbr: abbrOf(item.name), color: colorOf(item.name, 5) }))
</script>

<style scoped>
.news-media-page {
  padding: 0 4px;
}
.page-intro {
  color: var(--text-2);
  font-size: 13px;
  line-height: 1.7;
  margin-bottom: 20px;
  padding: 14px 16px;
  background: rgba(59, 108, 255, 0.06);
  border: 1px solid rgba(59, 108, 255, 0.12);
  border-radius: var(--radius);
}

.media-section {
  margin-bottom: 28px;
}
.section-title {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 16px;
  font-weight: 600;
  color: var(--text);
  margin-bottom: 16px;
}
.section-icon {
  width: 26px;
  height: 26px;
  border-radius: 6px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #fff;
  font-size: 12px;
  font-weight: 700;
}
.section-icon.official {
  background: linear-gradient(135deg, #3b6cff, #22d3ee);
}
.section-icon.industry {
  background: linear-gradient(135deg, #34d399, #10b981);
}
.section-count {
  margin-left: auto;
  font-size: 12px;
  font-weight: 500;
  color: var(--text-3);
  background: rgba(255, 255, 255, 0.06);
  padding: 2px 10px;
  border-radius: 999px;
}

.media-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(148px, 1fr));
  gap: 14px;
}
.media-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  padding: 18px 12px;
  background: var(--card-bg);
  border: 1px solid var(--card-border);
  border-radius: var(--radius);
  text-align: center;
  transition: all 0.2s ease;
  cursor: default;
  min-height: 124px;
}
.media-card:hover {
  transform: translateY(-2px);
  border-color: rgba(59, 108, 255, 0.35);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.12);
}
.media-logo {
  width: 48px;
  height: 48px;
  border-radius: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #fff;
  font-size: 16px;
  font-weight: 700;
  letter-spacing: 0.5px;
  flex-shrink: 0;
}
.media-name {
  font-size: 13px;
  font-weight: 500;
  color: var(--text);
  line-height: 1.35;
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.media-domain {
  font-size: 11px;
  color: var(--text-3);
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
