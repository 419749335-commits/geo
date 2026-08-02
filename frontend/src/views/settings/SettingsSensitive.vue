<template>
  <div class="sensitive-page">
    <a-card class="sensitive-card" :bordered="false">
      <template #title>
        <div class="card-title">
          <span>敏感词配置</span>
          <a-tag color="arcoblue">仅管理员</a-tag>
        </div>
      </template>

      <a-alert class="tip" type="info">
        每行一个敏感词，保存后立即生效。新增 / 编辑 / 重新训练关键词时，系统会按本词库实时过滤，命中即拦截保存。
      </a-alert>

      <div class="editor">
        <a-textarea
          v-model="text"
          placeholder="每行输入一个敏感词，例如：&#10;色情&#10;赌博&#10;毒品"
          :auto-size="{ minRows: 14, maxRows: 22 }"
          :disabled="loading || saving"
        />
      </div>

      <div class="footer">
        <span class="count">共 {{ wordCount }} 个</span>
        <a-space>
          <a-button @click="load" :loading="loading">重新加载</a-button>
          <a-button type="primary" :loading="saving" @click="save">保存</a-button>
        </a-space>
      </div>
    </a-card>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { Message } from '@arco-design/web-vue'
import api from '@/api'

const text = ref('')
const loading = ref(false)
const saving = ref(false)

const wordCount = computed(() =>
  text.value.split(/\r?\n/).map((s) => s.trim()).filter(Boolean).length
)

async function load() {
  loading.value = true
  try {
    const res = await api.sensitiveWords()
    const words = Array.isArray(res.words) ? res.words : []
    text.value = words.join('\n')
  } catch (e) {
    Message.error(e.message || '加载失败')
  } finally {
    loading.value = false
  }
}

async function save() {
  const lines = text.value.split(/\r?\n/).map((s) => s.trim()).filter(Boolean)
  saving.value = true
  try {
    const res = await api.saveSensitiveWords(lines)
    text.value = (res.words || lines).join('\n')
    Message.success('保存成功，已生效' + (res.count != null ? `（${res.count} 个）` : ''))
  } catch (e) {
    Message.error(e.message || '保存失败')
  } finally {
    saving.value = false
  }
}

onMounted(load)
</script>

<style scoped>
.sensitive-page {
  padding: 4px;
}
.sensitive-card {
  max-width: 880px;
}
.card-title {
  display: flex;
  align-items: center;
  gap: 8px;
}
.tip {
  margin-bottom: 16px;
}
.editor {
  margin-bottom: 16px;
}
.footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.count {
  color: var(--color-text-3);
  font-size: 13px;
}
</style>
