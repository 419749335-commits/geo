<template>
  <div class="login-wrap">
    <!-- 左侧品牌区 -->
    <div class="brand-panel">
      <div class="brand-top">
        <img src="/logo.png" alt="GEO智擎" class="brand-logo-img" />
        <span class="brand-name">GEO智擎</span>
      </div>
      <div class="brand-hero">
        <h1>让品牌被<br />每一个 AI 记住</h1>
        <p>AI 搜索优化（GEO）运营中台 · 模拟真人提问，监测品牌在各大模型回答中的提及与引用</p>
      </div>
      <ul class="brand-feats">
        <li><span class="feat-dot" /> 关键词营销定位，自动生成拟真探测问题</li>
        <li><span class="feat-dot" /> 每日调度 11+ 大模型，解析引用与转化曝光</li>
        <li><span class="feat-dot" /> 发布文章被引用即完成「布信源」闭环</li>
      </ul>
      <div class="brand-foot">© 2026 GEO智擎 · AI 搜索优化运营中台</div>
    </div>

    <!-- 右侧表单区 -->
    <div class="form-panel">
      <a-card class="login-card" :bordered="false">
        <div class="login-title">欢迎登录</div>
        <div class="login-sub">使用企业账号进入运营中台</div>
        <a-form :model="form" @submit-success="onSubmit" layout="vertical">
          <a-form-item field="phone" label="手机号" :rules="[{ required: true, message: '请输入手机号' }]">
            <a-input v-model="form.phone" placeholder="请输入手机号" allow-clear size="large">
              <template #prefix><icon-phone /></template>
            </a-input>
          </a-form-item>
          <a-form-item field="password" label="密码" :rules="[{ required: true, message: '请输入密码' }]">
            <a-input-password v-model="form.password" placeholder="请输入密码" allow-clear size="large">
              <template #prefix><icon-lock /></template>
            </a-input-password>
          </a-form-item>
          <a-button type="primary" long size="large" html-type="submit" :loading="loading">登 录</a-button>
        </a-form>
        <div class="login-tip">演示账号：13800000000 / 123456（企业）· admin / admin（管理员）</div>
      </a-card>
    </div>
  </div>
</template>

<script setup>
import { reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { Message } from '@arco-design/web-vue'
import api from '@/api/index.js'

const router = useRouter()
const form = reactive({ phone: '', password: '' })
const loading = ref(false)

async function onSubmit() {
  loading.value = true
  try {
    const res = await api.login(form.phone, form.password)
    localStorage.setItem('geo_token', res.token || 'mock-token')
    localStorage.setItem('geo_role', res.role || 'enterprise')
    localStorage.setItem('geo_name', res.name || '')
    localStorage.setItem('geo_company', res.company || '')
    Message.success('登录成功')
    router.push('/dashboard')
  } finally {
    loading.value = false
  }
}
</script>

<style scoped>
.login-wrap {
  height: 100vh;
  display: flex;
  background: var(--bg);
}
/* 左 */
.brand-panel {
  flex: 1.1;
  position: relative;
  color: #fff;
  padding: 48px 56px;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background:
    radial-gradient(circle at 80% 0%, rgba(59, 108, 255, 0.22), transparent 55%),
    radial-gradient(circle at 10% 90%, rgba(34, 211, 238, 0.18), transparent 50%),
    linear-gradient(160deg, #0a0f1d 0%, #0d1322 60%, #0a1326 100%);
  border-right: 1px solid var(--card-border);
}
.brand-panel::after {
  content: '';
  position: absolute;
  right: -120px;
  top: -120px;
  width: 380px;
  height: 380px;
  background: radial-gradient(circle, rgba(34, 211, 238, 0.18), transparent 70%);
}
.brand-top {
  display: flex;
  align-items: center;
  gap: 12px;
  z-index: 1;
}
.brand-logo-img {
  width: 40px;
  height: 40px;
  border-radius: 11px;
  object-fit: contain;
  background: rgba(255, 255, 255, 0.08);
  padding: 4px;
  box-shadow: 0 0 18px rgba(34, 211, 238, 0.25);
}
.brand-name {
  font-size: 20px;
  font-weight: 700;
  letter-spacing: 0.5px;
}
.brand-hero {
  margin-top: 12vh;
  z-index: 1;
}
.brand-hero h1 {
  font-size: 42px;
  line-height: 1.25;
  font-weight: 800;
  margin: 0 0 18px;
  background: linear-gradient(120deg, #ffffff 30%, #22d3ee 100%);
  -webkit-background-clip: text;
  background-clip: text;
  -webkit-text-fill-color: transparent;
}
.brand-hero p {
  color: rgba(255, 255, 255, 0.66);
  font-size: 15px;
  line-height: 1.7;
  max-width: 420px;
}
.brand-feats {
  list-style: none;
  padding: 0;
  margin: auto 0 0;
  display: flex;
  flex-direction: column;
  gap: 14px;
  z-index: 1;
}
.brand-feats li {
  display: flex;
  align-items: center;
  gap: 10px;
  color: rgba(255, 255, 255, 0.8);
  font-size: 14px;
}
.feat-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--brand-cyan);
  box-shadow: 0 0 0 4px rgba(34, 211, 238, 0.2), 0 0 14px rgba(34, 211, 238, 0.6);
}
.brand-foot {
  margin-top: 32px;
  color: rgba(255, 255, 255, 0.4);
  font-size: 12px;
  z-index: 1;
}
/* 右 */
.form-panel {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  background:
    radial-gradient(circle at 50% 40%, rgba(59, 108, 255, 0.1), transparent 60%),
    var(--bg);
}
.login-card {
  width: 384px;
  border-radius: 16px;
  padding: 16px 8px;
  background: var(--card-bg) !important;
  border: 1px solid var(--card-border) !important;
  box-shadow: 0 24px 60px -24px rgba(0, 0, 0, 0.6);
  backdrop-filter: blur(12px);
}
.login-title {
  font-size: 24px;
  font-weight: 800;
  text-align: center;
  color: var(--text);
}
.login-sub {
  text-align: center;
  color: var(--text-3);
  margin: 8px 0 28px;
  font-size: 14px;
}
.login-tip {
  text-align: center;
  color: var(--text-muted);
  font-size: 12px;
  margin-top: 18px;
}
</style>
