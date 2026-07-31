<template>
  <div class="page-container">
    <div class="page-header">
      <div>
        <h2>图片素材</h2>
        <div class="sub">素材库 · 图片资产管理（PRD §3.3）</div>
      </div>
    </div>

    <a-card class="module-card" :bordered="false">
      <div class="module-body">
        <div class="module-icon"><icon-image /></div>
        <h3>图片素材库即将接入</h3>
        <p class="module-desc">
          用于集中管理品牌图片素材（Logo、产品图、场景图等），为内容创作与全域发布提供素材支撑。
        </p>
        <a-tag class="coming-tag">敬请期待</a-tag>
      </div>
    </a-card>
  </div>
</template>

<script setup>
import { IconImage } from '@arco-design/web-vue/es/icon'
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
.coming-tag {
  background: rgba(255, 255, 255, 0.04);
  color: var(--text-3);
  border: 1px solid var(--card-border);
  border-radius: 999px;
}
</style>
