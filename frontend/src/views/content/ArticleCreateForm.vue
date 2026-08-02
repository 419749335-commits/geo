<template>
  <div class="page-container">
    <div class="page-header">
      <a-breadcrumb>
        <a-breadcrumb-item>
          <router-link to="/content/articles/create">文章管理</router-link>
        </a-breadcrumb-item>
        <a-breadcrumb-item>{{ pageTitle }}</a-breadcrumb-item>
      </a-breadcrumb>
      <h2 style="margin: 12px 0 0">{{ pageTitle }}</h2>
    </div>

    <a-card class="content-card" :bordered="false" :loading="loading">
      <a-form :model="form" layout="vertical" class="article-form">
        <a-form-item label="文章标题" required :help="`${titleLen} / 30`">
          <a-input
            v-model="form.title"
            placeholder="请输入5-30个字符的文章标题"
            :max-length="30"
            allow-clear
            show-word-limit
          />
        </a-form-item>

        <a-form-item v-if="!isEdit" label="选择关键词组" required>
          <a-select v-model="form.keywordGroupId" placeholder="请选择关键词组" allow-clear @change="onGroupChange">
            <a-option v-for="g in groups" :key="g.id" :value="g.id">{{ g.name }}</a-option>
          </a-select>
        </a-form-item>

        <a-form-item v-if="!isEdit" label="词组配置">
          <div class="word-config-row">
            <a-select v-model="form.wordConfig.region" placeholder="地区词" allow-clear>
              <a-option v-for="w in selectedGroup?.regionWords || []" :key="w" :value="w">{{ w }}</a-option>
            </a-select>
            <a-select v-model="form.wordConfig.reputation" placeholder="口碑词" allow-clear>
              <a-option v-for="w in selectedGroup?.reputationWords || []" :key="w" :value="w">{{ w }}</a-option>
            </a-select>
            <a-select v-model="form.wordConfig.keyword" placeholder="关键词" allow-clear>
              <a-option v-for="w in selectedGroup?.keywords || []" :key="w" :value="w">{{ w }}</a-option>
            </a-select>
            <a-select v-model="form.wordConfig.industry" placeholder="行业词" allow-clear>
              <a-option v-for="w in selectedGroup?.industryWords || []" :key="w" :value="w">{{ w }}</a-option>
            </a-select>
            <a-select v-model="form.wordConfig.question" placeholder="哪家好" allow-clear>
              <a-option v-for="w in selectedGroup?.questionWords || []" :key="w" :value="w">{{ w }}</a-option>
            </a-select>
            <span class="word-config-tip">说明：关键词与行业词必须选择</span>
          </div>
        </a-form-item>

        <a-form-item label="封面" required>
          <div class="cover-uploader" @click="triggerUpload">
            <div v-if="form.cover" class="cover-preview">
              <img :src="form.cover" alt="cover" />
              <div class="cover-mask" @click.stop="removeCover">删除</div>
            </div>
            <div v-else class="cover-placeholder">
              <icon-plus class="cover-icon" />
              <div>点击上传</div>
            </div>
          </div>
          <input ref="fileInput" type="file" accept="image/*" style="display: none" @change="onFileChange" />
        </a-form-item>

        <a-form-item label="文章内容" required>
          <simple-rich-editor v-model="form.content" placeholder="请输入文章内容" />
        </a-form-item>

        <a-form-item>
          <a-space>
            <a-button type="primary" class="primary-gradient" :loading="submitting" @click="submit">保存</a-button>
            <a-button @click="router.back()">取消</a-button>
          </a-space>
        </a-form-item>
      </a-form>
    </a-card>
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { IconPlus } from '@arco-design/web-vue/es/icon'
import { Message } from '@arco-design/web-vue'
import api from '@/api/index.js'
import SimpleRichEditor from './components/SimpleRichEditor.vue'

const router = useRouter()
const route = useRoute()
const fileInput = ref(null)
const groups = ref([])
const submitting = ref(false)
const loading = ref(false)

const editId = computed(() => {
  const id = route.query.id
  return id ? Number(id) : null
})
const isEdit = computed(() => !!editId.value)
const pageTitle = computed(() => (isEdit.value ? '编辑文章' : '新增文章'))

const form = ref({
  title: '',
  keywordGroupId: null,
  wordConfig: { region: '', reputation: '', keyword: '', industry: '', question: '' },
  cover: '',
  content: '',
  status: '待确认'
})

const titleLen = computed(() => (form.value.title || '').length)

const selectedGroup = computed(() => groups.value.find((g) => g.id === form.value.keywordGroupId))

function onGroupChange() {
  form.value.wordConfig = { region: '', reputation: '', keyword: '', industry: '', question: '' }
}

function triggerUpload() {
  if (!fileInput.value) return
  fileInput.value.click()
}

function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = (e) => resolve(e.target.result)
    reader.onerror = reject
    reader.readAsDataURL(file)
  })
}

async function onFileChange(e) {
  const file = e.target.files?.[0]
  if (!file) return
  if (file.size > 5 * 1024 * 1024) {
    Message.error('封面图片不能超过 5MB')
    return
  }
  try {
    form.value.cover = await fileToBase64(file)
    Message.success('封面上传成功')
  } catch {
    Message.error('封面上传失败')
  }
}

function removeCover() {
  form.value.cover = ''
}

async function submit() {
  if (!form.value.title || form.value.title.length < 5 || form.value.title.length > 30) {
    Message.error('文章标题需为 5-30 个字符')
    return
  }

  // 编辑模式：仅校验并保存标题 / 封面 / 内容
  if (isEdit.value) {
    if (!form.value.cover) {
      Message.error('请上传封面')
      return
    }
    if (!form.value.content || form.value.content.length < 10) {
      Message.error('请输入文章内容')
      return
    }
    submitting.value = true
    try {
      await api.updateArticle(editId.value, {
        title: form.value.title,
        cover: form.value.cover,
        content: form.value.content
      })
      Message.success('文章已更新')
      router.push('/content/articles/create')
    } catch (e) {
      Message.error(e.message || '保存失败')
    } finally {
      submitting.value = false
    }
    return
  }

  if (!form.value.keywordGroupId) {
    Message.error('请选择关键词组')
    return
  }
  if (!form.value.wordConfig.keyword || !form.value.wordConfig.industry) {
    Message.error('关键词与行业词必须选择')
    return
  }
  if (!form.value.cover) {
    Message.error('请上传封面')
    return
  }
  if (!form.value.content || form.value.content.length < 10) {
    Message.error('请输入文章内容')
    return
  }

  const group = selectedGroup.value
  const payload = {
    title: form.value.title,
    keyword: group?.name || '',
    keywordGroupId: form.value.keywordGroupId,
    wordConfig: form.value.wordConfig,
    cover: form.value.cover,
    content: form.value.content
  }

  submitting.value = true
  try {
    await api.createArticle({
      ...payload,
      taskType: '单篇创作',
      status: '待确认',
      publishCount: 0,
      creator: localStorage.getItem('geo_company') || localStorage.getItem('geo_name') || '系统'
    })
    Message.success('文章已保存')
    router.push('/content/articles/create')
  } catch (e) {
    Message.error(e.message || '保存失败')
  } finally {
    submitting.value = false
  }
}

onMounted(async () => {
  loading.value = true
  try {
    groups.value = await api.keywordGroups()
    if (isEdit.value) {
      const article = await api.article(editId.value)
      form.value.title = article.title || ''
      form.value.keywordGroupId = article.keywordGroupId || null
      form.value.wordConfig = article.wordConfig || { region: '', reputation: '', keyword: '', industry: '', question: '' }
      form.value.cover = article.cover || ''
      form.value.content = article.content || ''
      form.value.status = article.status || '待确认'
    }
  } catch (e) {
    Message.error(e.message || '加载失败')
  } finally {
    loading.value = false
  }
})
</script>

<style scoped>
.article-form {
  max-width: 960px;
}
.word-config-row {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}
.word-config-row :deep(.arco-select) {
  width: 140px;
}
.word-config-tip {
  color: var(--text-3);
  font-size: 13px;
}
.cover-uploader {
  width: 120px;
  height: 120px;
  border: 1px dashed var(--divider);
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  overflow: hidden;
  background: var(--bg-2);
  transition: border-color 0.2s;
}
.cover-uploader:hover {
  border-color: var(--brand-cyan);
}
.cover-placeholder {
  text-align: center;
  color: var(--text-3);
  font-size: 13px;
}
.cover-icon {
  font-size: 24px;
  margin-bottom: 6px;
}
.cover-preview {
  position: relative;
  width: 100%;
  height: 100%;
}
.cover-preview img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.cover-mask {
  position: absolute;
  inset: 0;
  background: rgba(0, 0, 0, 0.5);
  color: #fff;
  display: flex;
  align-items: center;
  justify-content: center;
  opacity: 0;
  transition: opacity 0.2s;
}
.cover-preview:hover .cover-mask {
  opacity: 1;
}
</style>
