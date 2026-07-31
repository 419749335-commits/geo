<template>
  <div class="page-container">
    <div class="page-header">
      <div>
        <h2>立身份</h2>
        <div class="sub">企业认证 · 官网智能体 · 新闻媒体 · 授权平台</div>
      </div>
    </div>

    <a-card class="identity-card" :bordered="false">
      <a-tabs class="card-tabs" default-active-key="cert" type="line" size="large">
        <a-tab-pane key="cert" title="企业认证">
          <!-- 加载中 -->
          <a-spin v-if="loading" tip="加载中..." class="cert-spin" />

          <!-- 已认证 -->
          <div v-else-if="cert && cert.status === 'approved'" class="result-panel">
            <a-result status="success" title="企业认证已通过">
              <template #subtitle>
                您的企业身份已认证，可正常使用 GEO 智擎全部能力。
              </template>
            </a-result>
            <a-descriptions :column="1" bordered class="cert-desc">
              <a-descriptions-item label="企业名称">{{ cert.name }}</a-descriptions-item>
              <a-descriptions-item label="认证类型">{{ cert.type === 'personal' ? '个人' : '企业' }}</a-descriptions-item>
              <a-descriptions-item label="营业执照">
                <a-image v-if="cert.licenseData" :src="cert.licenseData" width="120" />
                <span v-else>{{ cert.licenseName || '—' }}</span>
              </a-descriptions-item>
              <a-descriptions-item label="提交时间">{{ cert.submittedAt }}</a-descriptions-item>
              <a-descriptions-item label="审核人">{{ cert.reviewer }}</a-descriptions-item>
              <a-descriptions-item label="审核时间">{{ cert.reviewedAt }}</a-descriptions-item>
            </a-descriptions>
            <a-button class="primary-gradient re-submit" @click="startResubmit">重新提交认证</a-button>
          </div>

          <!-- 审核中 -->
          <div v-else-if="cert && cert.status === 'pending'" class="result-panel">
            <a-result status="info" title="认证审核中">
              <template #subtitle>
                已收到您的认证材料，平台将在 1-2 个工作日内完成审核。
              </template>
            </a-result>
            <a-descriptions :column="1" bordered class="cert-desc">
              <a-descriptions-item label="企业名称">{{ cert.name }}</a-descriptions-item>
              <a-descriptions-item label="认证类型">{{ cert.type === 'personal' ? '个人' : '企业' }}</a-descriptions-item>
              <a-descriptions-item label="营业执照">
                <a-image v-if="cert.licenseData" :src="cert.licenseData" width="120" />
                <span v-else>{{ cert.licenseName || '—' }}</span>
              </a-descriptions-item>
              <a-descriptions-item label="提交时间">{{ cert.submittedAt }}</a-descriptions-item>
            </a-descriptions>
          </div>

          <!-- 已驳回 / 未提交：展示表单 -->
          <div v-else class="form-panel">
            <a-alert v-if="cert && cert.status === 'rejected'" type="error" class="reject-alert">
              <template #title>上次认证未通过</template>
              驳回原因：{{ cert.rejectReason || '材料不符合要求，请重新提交。' }}
            </a-alert>
            <a-form :model="form" layout="vertical" class="cert-form">
              <a-form-item label="企业名称" required>
                <a-input v-model="form.name" placeholder="请输入营业执照上的企业全称" />
              </a-form-item>
              <a-form-item label="营业执照" required>
                <a-upload
                  action="/"
                  :auto-upload="false"
                  :limit="1"
                  :file-list="fileList"
                  accept="image/*,.pdf"
                  @change="onFileChange"
                  @before-remove="() => true"
                />
                <div v-if="form.licenseData" class="license-preview">
                  <img v-if="isImage" :src="form.licenseData" alt="营业执照预览" />
                  <span v-else class="file-hint">已选择文件：{{ form.licenseName }}</span>
                </div>
              </a-form-item>
              <a-form-item label="认证类型">
                <a-radio-group v-model="form.type" type="button">
                  <a-radio value="enterprise">企业</a-radio>
                  <a-radio value="personal">个人</a-radio>
                </a-radio-group>
              </a-form-item>
              <a-button
                type="primary"
                class="primary-gradient"
                :loading="submitting"
                @click="submit"
              >
                {{ cert && cert.status === 'rejected' ? '重新提交认证' : '提交认证' }}
              </a-button>
            </a-form>
          </div>
        </a-tab-pane>
        <a-tab-pane key="website" title="官网智能体">
          <div class="module-placeholder">官网智能体配置（站点、域名、SSL、ICP、模板）——待接入</div>
        </a-tab-pane>
        <a-tab-pane key="news" title="新闻媒体">
          <news-media />
        </a-tab-pane>
        <a-tab-pane key="channel" title="授权平台">
          <media-channel />
        </a-tab-pane>
      </a-tabs>
    </a-card>
  </div>
</template>

<script setup>
import { onMounted, reactive, ref, computed } from 'vue'
import { Message } from '@arco-design/web-vue'
import api from '@/api/index.js'
import MediaChannel from './MediaChannel.vue'
import NewsMedia from './NewsMedia.vue'

const loading = ref(false)
const submitting = ref(false)
const cert = ref(null)
const fileList = ref([])
const form = reactive({ name: '', type: 'enterprise', licenseName: '', licenseData: '' })

const isImage = computed(() => /\.(png|jpe?g|gif|webp|bmp)$/i.test(form.licenseName || ''))

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result)
    reader.onerror = reject
    reader.readAsDataURL(file)
  })
}

async function onFileChange(fileItem, fileListRes) {
  fileList.value = fileListRes
  const file = fileItem && (fileItem.file || fileItem.raw)
  if (!file) return
  form.licenseName = file.name
  try {
    form.licenseData = await readFileAsDataUrl(file)
  } catch {
    Message.error('营业执照读取失败，请重试')
  }
}

function startResubmit() {
  // 用已通过的信息预填，便于重新提交
  form.name = cert.value?.name || ''
  form.type = cert.value?.type || 'enterprise'
  form.licenseName = cert.value?.licenseName || ''
  form.licenseData = cert.value?.licenseData || ''
  cert.value = null
}

async function submit() {
  if (!form.name.trim()) {
    Message.warning('请填写企业名称')
    return
  }
  if (!form.licenseData) {
    Message.warning('请上传营业执照')
    return
  }
  submitting.value = true
  try {
    const saved = await api.submitCertification({
      name: form.name.trim(),
      type: form.type,
      licenseName: form.licenseName,
      licenseData: form.licenseData
    })
    cert.value = saved
    Message.success('认证已提交，等待平台审核')
  } catch (e) {
    Message.error(e.message || '提交失败')
  } finally {
    submitting.value = false
  }
}

onMounted(async () => {
  loading.value = true
  try {
    cert.value = await api.certification()
  } catch (e) {
    Message.error(e.message || '加载认证信息失败')
  } finally {
    loading.value = false
  }
})
</script>

<style scoped>
.identity-card {
  overflow: hidden;
}
.form-panel {
  padding: 8px 4px 12px;
}
.cert-form {
  max-width: 520px;
}
.cert-spin {
  padding: 48px 0;
  display: flex;
  justify-content: center;
}
.result-panel {
  padding: 8px 4px 12px;
}
.cert-desc {
  max-width: 560px;
  margin: 8px 0 16px;
}
.re-submit {
  margin-top: 8px;
}
.license-preview {
  margin-top: 10px;
}
.license-preview img {
  max-width: 220px;
  max-height: 160px;
  border-radius: 8px;
  border: 1px solid var(--card-border);
}
.file-hint {
  color: var(--text-3);
  font-size: 13px;
}
.reject-alert {
  max-width: 560px;
  margin-bottom: 16px;
}
.module-placeholder {
  color: var(--text-muted);
  font-size: 13px;
  padding: 36px 8px;
  text-align: center;
  background: rgba(255, 255, 255, 0.03);
  border: 1px dashed var(--card-border);
  border-radius: var(--radius);
}
</style>
