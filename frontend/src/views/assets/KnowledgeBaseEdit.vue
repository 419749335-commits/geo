<template>
  <div class="page-container">
    <a-card class="edit-card" :bordered="false">
      <div class="edit-header">
        <div class="breadcrumb">
          <span class="breadcrumb-parent" @click="goBack">企业知识库</span>
          <span class="breadcrumb-divider">/</span>
          <span class="breadcrumb-current">{{ modeText }}</span>
        </div>
        <a-button v-if="isDetail" type="primary" class="primary-gradient" @click="switchEdit">
          <template #icon><icon-edit /></template>
          编辑
        </a-button>
      </div>

      <a-form :model="form" layout="vertical" class="knowledge-form">
        <a-form-item
          field="name"
          label="知识名称"
          :rules="isDetail ? [] : [{ required: true, message: '请输入知识名称' }]"
          :required="!isDetail"
          asterisk-position="end"
        >
          <a-input
            v-model="form.name"
            placeholder="请输入知识名称，字数控制在20个字以内"
            :max-length="20"
            :disabled="isDetail"
            allow-clear
            show-word-limit
          />
        </a-form-item>

        <a-form-item
          field="type"
          label="知识类型"
          :required="!isDetail"
          asterisk-position="end"
        >
          <a-radio-group v-model="form.type" :disabled="isDetail">
            <a-radio value="普通知识">普通知识</a-radio>
            <a-radio value="联系方式">联系方式</a-radio>
            <a-radio value="官网链接">官网链接</a-radio>
          </a-radio-group>
        </a-form-item>

        <a-form-item
          field="content"
          label="知识内容"
          :rules="isDetail ? [] : [{ required: true, message: '请输入知识内容' }]"
          :required="!isDetail"
          asterisk-position="end"
        >
          <a-textarea
            v-model="form.content"
            placeholder="请输入知识内容"
            :auto-size="{ minRows: 16, maxRows: 16 }"
            :disabled="isDetail"
            class="knowledge-content"
          />
        </a-form-item>
      </a-form>

      <div class="form-notice">
        <div class="notice-title">填写说明：</div>
        <div class="notice-body">
          考虑安全合规要求，请勿输入商业邮箱、网址，以及符号“.”“@”&lt;&gt;{}[]（也包含在内）。
        </div>
      </div>

      <div class="edit-footer">
        <a-button @click="goBack">{{ isDetail ? '返回' : '取消' }}</a-button>
        <template v-if="!isDetail">
          <a-button type="primary" class="primary-gradient" :loading="submitting" @click="onSubmit">
            保存
          </a-button>
        </template>
      </div>
    </a-card>
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { IconEdit } from '@arco-design/web-vue/es/icon'
import { Message } from '@arco-design/web-vue'
import api from '@/api/index.js'

const route = useRoute()
const router = useRouter()

const id = computed(() => {
  const raw = route.query.id
  return raw ? Number(raw) : null
})
const mode = computed(() => route.query.mode || (id.value ? 'detail' : 'edit'))
const isDetail = computed(() => mode.value === 'detail')
const modeText = computed(() => {
  if (isDetail.value) return '知识详情'
  return id.value ? '编辑知识' : '新增知识'
})

const form = ref({
  name: '',
  type: '普通知识',
  content: ''
})
const submitting = ref(false)

async function loadRecord() {
  if (!id.value) {
    form.value = { name: '', type: '普通知识', content: '' }
    return
  }
  try {
    const rec = await api.knowledge(id.value)
    if (!rec) {
      Message.error('知识不存在')
      goBack()
      return
    }
    form.value = {
      name: rec.name || '',
      type: rec.type || '普通知识',
      content: rec.content || ''
    }
  } catch (e) {
    Message.error(e.message || '加载失败')
  }
}

onMounted(loadRecord)

function switchEdit() {
  router.push(`/assets/marketing/knowledge/edit?id=${id.value}&mode=edit`)
}

function goBack() {
  router.push('/assets/marketing/knowledge')
}

function validateForm() {
  const { name, content } = form.value
  if (!name || !name.trim()) {
    Message.warning('请输入知识名称')
    return false
  }
  if (name.trim().length > 20) {
    Message.warning('知识名称最多 20 个字')
    return false
  }
  if (!content || !content.trim()) {
    Message.warning('请输入知识内容')
    return false
  }
  return true
}

async function onSubmit() {
  if (!validateForm()) return
  submitting.value = true
  try {
    const payload = {
      name: form.value.name.trim(),
      type: form.value.type,
      content: form.value.content.trim()
    }
    if (id.value) {
      await api.updateKnowledge(id.value, payload)
      Message.success('已保存，提交审核后可在待生效中查看')
    } else {
      await api.createKnowledge(payload)
      Message.success('已创建，提交审核后可在待生效中查看')
    }
    goBack()
  } catch (e) {
    Message.error(e.message || '操作失败')
  } finally {
    submitting.value = false
  }
}
</script>

<style scoped>
.edit-card {
  overflow: hidden;
}
.edit-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16px 20px;
  border-bottom: 1px solid var(--divider);
}
.breadcrumb {
  font-size: 16px;
  font-weight: 600;
  color: var(--text);
}
.breadcrumb-parent {
  color: var(--text-2);
  cursor: pointer;
}
.breadcrumb-parent:hover {
  color: #165dff;
}
.breadcrumb-divider {
  margin: 0 8px;
  color: var(--text-3);
}
.breadcrumb-current {
  color: var(--text);
}

.knowledge-form {
  padding: 20px 20px 0;
}
.knowledge-form :deep(.arco-form-label) {
  font-weight: 500;
  color: var(--text);
}
.knowledge-form :deep(.arco-radio-label) {
  color: var(--text);
}
.knowledge-content :deep(.arco-textarea) {
  resize: none;
}

.form-notice {
  margin: 0 20px 20px;
  padding: 14px 16px;
  background: rgba(134, 144, 156, 0.08);
  border-radius: var(--radius);
}
.notice-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--text);
  margin-bottom: 6px;
}
.notice-body {
  font-size: 13px;
  color: var(--text-2);
  line-height: 1.6;
}

.edit-footer {
  display: flex;
  justify-content: flex-end;
  align-items: center;
  gap: 12px;
  padding: 14px 20px;
  border-top: 1px solid var(--divider);
}
</style>
