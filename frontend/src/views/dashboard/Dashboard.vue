<template>
  <div class="page-container">
    <!-- 页头 -->
    <div class="page-header dash-head">
      <div class="dash-title-area">
        <div class="dash-title-row">
          <h2>数据看板</h2>
        </div>
        <p>实时追踪品牌在 AI 搜索中的引用、提及与转化表现</p>
      </div>
      <div class="date-badge">
        <icon-calendar />
        <span>数据日期：{{ today }}</span>
      </div>
    </div>

    <!-- 4 指标卡 -->
    <div class="metric-grid">
      <div
        v-for="(m, i) in metrics"
        :key="m.key"
        class="metric-card"
        :style="{ '--accent': accents[i] }"
      >
        <div class="metric-icon" :style="{ background: accents[i] }">
          <component :is="m.icon" />
        </div>
        <div class="metric-body">
          <div class="metric-label">{{ m.label }}</div>
          <div class="metric-value">{{ m.value }}</div>
          <div class="metric-trend" :class="m.up ? 'up' : 'down'">
            <component :is="m.up ? IconArrowRise : IconArrowFall" />
            <span>{{ m.trend }}</span>
            <span class="metric-trend-text">较上期</span>
          </div>
        </div>
      </div>
    </div>

    <!-- 图表区 -->
    <div class="chart-grid">
      <div class="chart-card">
        <div class="chart-card-head">
          <div class="chart-title">引用 / 提及趋势（近 7 日）</div>
          <div class="chart-legend">
            <span class="lg lg-cyan"><i /> 文章被引用</span>
            <span class="lg lg-amber"><i /> 品牌提及次数</span>
          </div>
        </div>
        <v-chart class="echart" :option="lineOption" autoresize />
      </div>

      <div class="chart-card">
        <div class="chart-card-head">
          <div class="chart-title">AI 搜索转化方式占比</div>
        </div>
        <v-chart class="echart" :option="pieOption" autoresize />
      </div>
    </div>

    <!-- 口径说明 -->
    <div class="note-card">
      <div class="note-head">
        <icon-info-circle class="note-icon" />
        <span>口径说明</span>
      </div>
      <ul class="note-list">
        <li><b class="text-glow-cyan">AI 大模型排名</b>：品牌在主流大模型回答中进入前列的综合排名。</li>
        <li><b class="text-glow-cyan">AI 搜索词数量</b>：被探测命中品牌/转化目标的 AI 搜索问题总数。</li>
        <li><b class="text-glow-cyan">引用信源平台数</b>：本平台已发布文章被其引用（建立信源关系）的大模型平台数量。</li>
        <li><b class="text-glow-cyan">AI 搜索转化方式合计</b>：AI 回答中曝光官网链接 / 联系方式的总次数。</li>
        <li>闭环逻辑：<b>已发布文章被大模型引用即完成「布信源」</b>，数据由采集引擎每日自动跑产生。</li>
      </ul>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted, computed } from 'vue'
import {
  IconArrowRise,
  IconArrowFall,
  IconInfoCircle,
  IconDashboard,
  IconSearch,
  IconShareAlt,
  IconThumbUp,
  IconCalendar
} from '@arco-design/web-vue/es/icon'
import api from '@/api/index.js'

const today = new Date().toISOString().slice(0, 10)

const accents = ['#3b6cff', '#22d3ee', '#8b5cf6', '#fb923c']

const overview = ref(null)
onMounted(async () => {
  try {
    overview.value = await api.dashboardOverview()
  } catch (e) {
    console.error('加载看板数据失败', e)
  }
})

const metrics = computed(() =>
  (overview.value?.metrics ?? []).map((m, i) => ({
    ...m,
    icon: [IconDashboard, IconSearch, IconShareAlt, IconThumbUp][i]
  }))
)

const lineOption = computed(() => {
  const t = overview.value?.trend ?? []
  return {
    backgroundColor: 'transparent',
    grid: { left: 40, right: 20, top: 30, bottom: 30 },
    tooltip: {
      trigger: 'axis',
      backgroundColor: 'rgba(13,19,34,0.92)',
      borderColor: 'rgba(56,108,226,0.3)',
      textStyle: { color: '#f0f5ff' }
    },
    xAxis: {
      type: 'category',
      data: t.map((d) => d.date),
      axisLine: { lineStyle: { color: 'rgba(125,140,179,0.3)' } },
      axisLabel: { color: '#7d8cb3' }
    },
    yAxis: {
      type: 'value',
      splitLine: { lineStyle: { color: 'rgba(83,109,168,0.12)' } },
      axisLabel: { color: '#7d8cb3' }
    },
    series: [
      {
        name: '文章被引用',
        type: 'line',
        smooth: true,
        symbol: 'circle',
        symbolSize: 7,
        data: t.map((d) => d.cited),
        lineStyle: { width: 3, color: '#22d3ee' },
        itemStyle: { color: '#22d3ee' },
        areaStyle: {
          color: {
            type: 'linear',
            x: 0, y: 0, x2: 0, y2: 1,
            colorStops: [
              { offset: 0, color: 'rgba(34,211,238,0.35)' },
              { offset: 1, color: 'rgba(34,211,238,0)' }
            ]
          }
        }
      },
      {
        name: '品牌提及次数',
        type: 'line',
        smooth: true,
        symbol: 'circle',
        symbolSize: 7,
        data: t.map((d) => d.mention),
        lineStyle: { width: 3, color: '#fbbf24' },
        itemStyle: { color: '#fbbf24' },
        areaStyle: {
          color: {
            type: 'linear',
            x: 0, y: 0, x2: 0, y2: 1,
            colorStops: [
              { offset: 0, color: 'rgba(251,191,36,0.22)' },
              { offset: 1, color: 'rgba(251,191,36,0)' }
            ]
          }
        }
      }
    ]
  }
})

const pieOption = computed(() => {
  const c = overview.value?.convert ?? { total: 0, official: 0, contact: 0 }
  return {
  backgroundColor: 'transparent',
  tooltip: {
    trigger: 'item',
    backgroundColor: 'rgba(13,19,34,0.92)',
    borderColor: 'rgba(56,108,226,0.3)',
    textStyle: { color: '#f0f5ff' }
  },
  legend: {
    bottom: 0,
    textStyle: { color: '#b8c4e4' },
    icon: 'circle'
  },
  series: [
    {
      name: '转化方式占比',
      type: 'pie',
      radius: ['52%', '74%'],
      center: ['50%', '44%'],
      avoidLabelOverlap: false,
      itemStyle: { borderColor: '#0d1321', borderWidth: 3 },
      label: {
        show: true,
        position: 'center',
        formatter: `${c.total}\n总曝光`,
        fontSize: 20,
        fontWeight: 'bold',
        color: '#f0f5ff',
        lineHeight: 24
      },
      data: [
        { value: c.official, name: '官网链接曝光', itemStyle: { color: '#3b6cff' } },
        { value: c.contact, name: '联系方式曝光', itemStyle: { color: '#22d3ee' } }
      ]
    }
  ]
  }
})
</script>

<style scoped>
.dash-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.dash-title-area {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.dash-title-row {
  display: flex;
  align-items: center;
  gap: 12px;
}
.dash-title-row h2 {
  margin: 0;
}
.date-badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: var(--text-2);
  font-size: 12px;
  padding: 4px 12px;
  border-radius: 999px;
  background: rgba(16, 24, 40, 0.7);
  border: 1px solid rgba(59, 108, 255, 0.22);
  backdrop-filter: blur(8px);
}
.date-badge :deep(svg) {
  color: var(--brand-cyan);
  font-size: 13px;
}

/* 指标卡 */
.metric-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 16px;
  margin-bottom: 16px;
}
.metric-card {
  display: flex;
  align-items: center;
  gap: 16px;
  background: var(--card-bg);
  border: 1px solid var(--card-border);
  border-left: 3px solid var(--accent);
  border-radius: var(--radius);
  padding: 18px 20px;
  box-shadow: var(--shadow-card);
  backdrop-filter: blur(12px);
  position: relative;
  overflow: hidden;
}
.metric-card::after {
  content: '';
  position: absolute;
  right: -30px;
  top: -30px;
  width: 120px;
  height: 120px;
  background: radial-gradient(circle, var(--accent), transparent 70%);
  opacity: 0.12;
}
.metric-icon {
  width: 48px;
  height: 48px;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #fff;
  font-size: 22px;
  box-shadow: 0 6px 18px -4px var(--accent);
  flex-shrink: 0;
}
.metric-label {
  color: var(--text-3);
  font-size: 13px;
}
.metric-value {
  font-size: 26px;
  font-weight: 800;
  color: var(--text);
  line-height: 1.3;
}
.metric-trend {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  margin-top: 2px;
}
.metric-trend.up {
  color: #f87171;
}
.metric-trend.down {
  color: #34d399;
}
.metric-trend-text {
  color: var(--text-muted);
  margin-left: 2px;
}

/* 图表 */
.chart-grid {
  display: grid;
  grid-template-columns: 1.5fr 1fr;
  gap: 16px;
  margin-bottom: 16px;
}
.chart-card {
  background: var(--card-bg);
  border: 1px solid var(--card-border);
  border-radius: var(--radius);
  padding: 18px 20px;
  box-shadow: var(--shadow-card);
  backdrop-filter: blur(12px);
}
.chart-card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;
}
.chart-title {
  font-size: 15px;
  font-weight: 600;
  color: var(--text);
}
.chart-legend {
  display: flex;
  gap: 16px;
  font-size: 12px;
  color: var(--text-3);
}
.lg {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.lg i {
  width: 10px;
  height: 4px;
  border-radius: 2px;
  display: inline-block;
}
.lg-cyan i {
  background: #22d3ee;
}
.lg-amber i {
  background: #fbbf24;
}
.echart {
  height: 260px;
  width: 100%;
}

/* 口径说明 */
.note-card {
  background: var(--card-bg);
  border: 1px solid var(--card-border);
  border-radius: var(--radius);
  padding: 18px 22px;
  box-shadow: var(--shadow-card);
  backdrop-filter: blur(12px);
}
.note-head {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 15px;
  font-weight: 600;
  color: var(--text);
  margin-bottom: 10px;
}
.note-icon {
  color: var(--brand-cyan);
  font-size: 18px;
}
.note-list {
  margin: 0;
  padding-left: 18px;
  color: var(--text-2);
  font-size: 13px;
  line-height: 2;
}
.note-list b {
  color: var(--text);
  font-weight: 600;
}
</style>
