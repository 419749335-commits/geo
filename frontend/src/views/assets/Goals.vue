<template>
  <div class="page-container">
    <div class="page-header">
      <div>
        <h2>营销目标</h2>
        <div class="sub">营销库 · 转化目标与监测品牌（PRD §3.3）</div>
      </div>
    </div>

    <a-card class="module-card" :bordered="false">
      <div class="module-body">
        <div class="module-icon"><icon-bulb /></div>
        <h3>营销目标即将接入</h3>
        <p class="module-desc">
          用于设定品牌在大模型中的转化目标与监测维度，规划支持：
        </p>
        <div class="tag-row">
          <a-tag class="cat-tag">监测品牌（≤10 个）</a-tag>
          <a-tag class="cat-tag">转化目标</a-tag>
          <a-tag class="cat-tag">效果归因</a-tag>
        </div>
        <a-tag class="coming-tag">敬请期待</a-tag>
      </div>
    </a-card>
  </div>
</template>

<script setup>
import { IconBulb } from '@arco-design/web-vue/es/icon'
</script>

<style scoped>
.module-card {
  overflow: hidden;
}
.module-body {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  padding: 56px 24px;
}
.module-icon {
  width: 72px;
  height: 72px;
  border-radius: 20px;
  background: var(--brand-gradient);
  display: flex;
  align-items: center;
  justify-content: center;
  color: #fff;
  font-size: 34px;
  box-shadow: 0 10px 28px -8px rgba(59, 108, 255, 0.5);
  margin-bottom: 20px;
}
.module-body h3 {
  color: var(--text);
  font-size: 18px;
  font-weight: 600;
  margin: 0 0 10px;
}
.module-desc {
  color: var(--text-3);
  font-size: 13px;
  line-height: 1.7;
  max-width: 420px;
  margin: 0 0 18px;
}
.tag-row {
  display: flex;
  gap: 10px;
  margin-bottom: 22px;
}
.cat-tag {
  background: rgba(59, 108, 255, 0.12);
  color: var(--brand-cyan);
  border: 1px solid rgba(59, 108, 255, 0.22);
  border-radius: 999px;
  padding: 2px 12px;
}
.coming-tag {
  background: rgba(255, 255, 255, 0.04);
  color: var(--text-3);
  border: 1px solid var(--card-border);
  border-radius: 999px;
}
</style>
