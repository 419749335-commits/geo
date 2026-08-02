<template>
  <div class="page-container">
    <a-card class="assets-card" :bordered="false">
      <div class="page-header">
        <div class="page-title">视频素材中心</div>
      </div>

      <div class="materials-body">
        <!-- 左侧视频集列表 -->
        <div class="album-sidebar">
          <div class="sidebar-header">
            <div class="sidebar-title">
              <span>视频集列表</span>
              <a-button type="text" size="mini" class="add-album-btn" @click="openAlbumModal">
                <template #icon><icon-plus /></template>
              </a-button>
            </div>
          </div>
          <a-input
            v-model="albumSearch"
            placeholder="请输入视频集名称"
            allow-clear
            class="album-search"
          >
            <template #prefix><icon-search /></template>
          </a-input>
          <div class="album-list">
            <div
              v-for="album in filteredAlbums"
              :key="album.id"
              class="album-item"
              :class="{ active: selectedAlbumId === album.id }"
              @click="selectAlbum(album.id)"
            >
              <a-checkbox :model-value="selectedAlbumId === album.id" class="album-checkbox" />
              <span class="album-name" :title="album.name">{{ album.name }}</span>
              <a-dropdown position="right" trigger="hover" @click.stop>
                <div class="album-more" @click.stop><icon-more /></div>
                <template #content>
                  <a-doption @click.stop="openEditAlbum(album)">编辑</a-doption>
                  <a-doption @click.stop="deleteAlbum(album)">删除</a-doption>
                </template>
              </a-dropdown>
            </div>
            <div v-if="filteredAlbums.length === 0" class="album-empty">
              暂无视频集，点击 + 创建
            </div>
          </div>
        </div>

        <!-- 右侧视频区域 -->
        <div class="materials-main">
          <a-tabs v-model:active-key="activeTab" type="rounded" class="material-tabs" @change="onTabChange">
            <a-tab-pane key="active" title="已生效" />
            <a-tab-pane key="pending" title="待生效" />
          </a-tabs>

          <div class="toolbar">
            <a-button type="outline" class="batch-btn" @click="toggleBatch">
              {{ batchMode ? '取消管理' : '批量管理' }}
            </a-button>
            <a-button type="primary" class="primary-gradient" :disabled="!selectedAlbumId" @click="openUploadModal">
              <template #icon><icon-plus /></template>
              上传视频
            </a-button>
          </div>

          <div v-if="batchMode && selectedVideoIds.length" class="batch-bar">
            <span>已选 {{ selectedVideoIds.length }} 个</span>
            <a-button type="primary" status="danger" size="small" @click="batchDelete">批量删除</a-button>
          </div>

          <div v-if="filteredMaterials.length === 0" class="empty-grid">
            <div class="empty-icon"><icon-video-camera /></div>
            <p>暂无视频，点击「上传视频」添加</p>
          </div>

          <div v-else class="image-grid">
            <div
              v-for="item in filteredMaterials"
              :key="item.id"
              class="image-card"
              :class="{ selected: batchMode && selectedVideoIds.includes(item.id) }"
              @click="toggleSelectVideo(item.id)"
            >
              <div class="image-cover">
                <video :src="item.url" muted preload="metadata" />
                <div class="video-type">{{ formatMime(item.mimeType) }}</div>
                <div v-if="batchMode" class="select-mask">
                  <icon-check v-if="selectedVideoIds.includes(item.id)" class="select-check" />
                </div>
                <a-dropdown v-if="!batchMode" position="bottom" trigger="hover">
                  <div class="more-btn"><icon-more /></div>
                  <template #content>
                    <a-doption @click="deleteVideo(item)">删除</a-doption>
                  </template>
                </a-dropdown>
              </div>
              <div class="image-info">
                <div class="image-name" :title="item.name">{{ item.name }}</div>
                <div class="image-date">{{ item.createdAt }} · {{ formatSize(item.size) }}</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- 新建/编辑视频集 -->
      <a-modal
        v-model:visible="albumModalVisible"
        :title="albumModalMode === 'edit' ? '编辑视频集' : '新建视频集'"
        :on-before-ok="confirmAlbum"
        @cancel="albumModalVisible = false"
      >
        <a-form :model="albumForm" layout="vertical">
          <a-form-item label="视频集名称" required>
            <a-input v-model="albumForm.name" placeholder="请输入视频集名称" :max-length="30" show-word-limit />
          </a-form-item>
          <a-form-item label="绑定词组">
            <a-select
              v-model="albumForm.boundKeywordGroupIds"
              placeholder="请选择绑定词组"
              multiple
              allow-search
              allow-clear
              :max-tag-count="2"
            >
              <a-option
                v-for="group in keywordGroups"
                :key="group.id"
                :value="group.id"
                :label="groupLabel(group)"
              >
                <span>{{ groupLabel(group) }}</span>
              </a-option>
            </a-select>
            <div class="form-tip">绑定后，该视频集下的视频可用于对应词组的内容生成。</div>
          </a-form-item>
        </a-form>
      </a-modal>

      <!-- 上传视频 -->
      <a-modal
        v-model:visible="uploadModalVisible"
        title="上传视频"
        :footer="false"
        @cancel="uploadModalVisible = false"
      >
        <div class="upload-form">
          <a-form-item label="添加视频" required>
            <a-upload
              :custom-request="customUpload"
              :show-upload-list="false"
              accept="video/mp4,video/webm,video/quicktime,video/x-msvideo"
              class="upload-uploader"
            >
              <div class="upload-trigger">
                <icon-plus class="upload-plus" />
                <div>点击上传</div>
              </div>
            </a-upload>
          </a-form-item>
          <div class="upload-tip">
            视频大小不能超过10M，支持MP4、WebM、MOV、AVI视频格式。大文件后续可接入对象存储。
          </div>
          <div v-if="uploading" class="upload-status">正在上传…</div>
        </div>
      </a-modal>
    </a-card>
  </div>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import {
  IconVideoCamera,
  IconPlus,
  IconSearch,
  IconMore,
  IconCheck
} from '@arco-design/web-vue/es/icon'
import { Modal, Message } from '@arco-design/web-vue'
import api from '@/api/index.js'

const albums = ref([])
const materials = ref([])
const keywordGroups = ref([])
const albumSearch = ref('')
const selectedAlbumId = ref(null)
const activeTab = ref('active')
const batchMode = ref(false)
const selectedVideoIds = ref([])
const uploading = ref(false)

const albumModalVisible = ref(false)
const albumModalMode = ref('create')
const editingAlbumId = ref(null)
const albumForm = reactive({ name: '', boundKeywordGroupIds: [] })

const uploadModalVisible = ref(false)

const filteredAlbums = computed(() => {
  if (!albumSearch.value) return albums.value
  const kw = albumSearch.value.toLowerCase()
  return albums.value.filter((a) => a.name.toLowerCase().includes(kw))
})

const filteredMaterials = computed(() => {
  return materials.value.filter((m) => m.status === activeTab.value)
})

function groupLabel(group) {
  const typeMap = { AI: 'AI搜索词', 品牌: '品牌词', 重点: '重点词' }
  const type = typeMap[group.type] || group.type || '词组'
  return `${type}-${group.name}`
}

function formatSize(bytes) {
  if (!bytes) return '0 B'
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function formatMime(mime) {
  const map = {
    'video/mp4': 'MP4',
    'video/webm': 'WebM',
    'video/quicktime': 'MOV',
    'video/x-msvideo': 'AVI'
  }
  return map[mime] || 'VIDEO'
}

async function refreshAlbums() {
  try {
    albums.value = await api.videoAlbums()
    if (albums.value.length && !selectedAlbumId.value) {
      selectedAlbumId.value = albums.value[0].id
    }
    if (selectedAlbumId.value && !albums.value.find((a) => a.id === selectedAlbumId.value)) {
      selectedAlbumId.value = albums.value[0]?.id || null
    }
  } catch (e) {
    Message.error(e.message || '加载视频集失败')
  }
}

async function refreshMaterials() {
  if (!selectedAlbumId.value) {
    materials.value = []
    return
  }
  try {
    const rows = await api.videoMaterials({ albumId: selectedAlbumId.value })
    materials.value = rows
    selectedVideoIds.value = []
  } catch (e) {
    Message.error(e.message || '加载视频失败')
  }
}

async function refreshKeywordGroups() {
  try {
    keywordGroups.value = await api.keywordGroups()
  } catch (e) {
    keywordGroups.value = []
  }
}

onMounted(async () => {
  await Promise.all([refreshAlbums(), refreshKeywordGroups()])
  await refreshMaterials()
})

function selectAlbum(id) {
  selectedAlbumId.value = id
  batchMode.value = false
  selectedVideoIds.value = []
  refreshMaterials()
}

function onTabChange() {
  selectedVideoIds.value = []
}

function toggleBatch() {
  batchMode.value = !batchMode.value
  selectedVideoIds.value = []
}

function toggleSelectVideo(id) {
  if (!batchMode.value) return
  const idx = selectedVideoIds.value.indexOf(id)
  if (idx > -1) {
    selectedVideoIds.value.splice(idx, 1)
  } else {
    selectedVideoIds.value.push(id)
  }
}

function openAlbumModal() {
  albumModalMode.value = 'create'
  editingAlbumId.value = null
  albumForm.name = ''
  albumForm.boundKeywordGroupIds = []
  albumModalVisible.value = true
}

function openEditAlbum(album) {
  albumModalMode.value = 'edit'
  editingAlbumId.value = album.id
  albumForm.name = album.name
  albumForm.boundKeywordGroupIds = album.boundKeywordGroupIds || []
  albumModalVisible.value = true
}

async function confirmAlbum() {
  if (!albumForm.name || !albumForm.name.trim()) {
    Message.warning('请输入视频集名称')
    return false
  }
  try {
    const payload = {
      name: albumForm.name.trim(),
      boundKeywordGroupIds: albumForm.boundKeywordGroupIds
    }
    if (albumModalMode.value === 'edit') {
      await api.updateVideoAlbum(editingAlbumId.value, payload)
      Message.success('视频集已更新')
    } else {
      const created = await api.createVideoAlbum(payload)
      selectedAlbumId.value = created.id
      Message.success('视频集已创建')
    }
    albumModalVisible.value = false
    await refreshAlbums()
    await refreshMaterials()
    return true
  } catch (e) {
    Message.error(e.message || '保存失败')
    return false
  }
}

function deleteAlbum(album) {
  Modal.confirm({
    title: '确认删除视频集',
    content: `删除视频集「${album.name}」将同时删除其下所有视频，确定继续吗？`,
    okText: '删除',
    cancelText: '取消',
    onOk: async () => {
      try {
        await api.deleteVideoAlbum(album.id)
        Message.success('已删除')
        await refreshAlbums()
        await refreshMaterials()
      } catch (e) {
        Message.error(e.message || '删除失败')
      }
    }
  })
}

function openUploadModal() {
  if (!selectedAlbumId.value) {
    Message.warning('请先选择或创建视频集')
    return
  }
  uploadModalVisible.value = true
}

function readFileAsBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result)
    reader.onerror = reject
    reader.readAsDataURL(file)
  })
}

async function customUpload(option) {
  const file = option.fileItem.file
  if (!file) return

  const allowed = ['video/mp4', 'video/webm', 'video/quicktime', 'video/x-msvideo']
  if (!allowed.includes(file.type)) {
    Message.error('仅支持 MP4、WebM、MOV、AVI 格式')
    option.onError && option.onError(new Error('格式不支持'))
    return
  }
  if (file.size > 10 * 1024 * 1024) {
    Message.error('视频大小不能超过 10M')
    option.onError && option.onError(new Error('大小超限'))
    return
  }

  uploading.value = true
  try {
    const base64 = await readFileAsBase64(file)
    await api.createVideoMaterial({
      albumId: selectedAlbumId.value,
      name: file.name,
      url: base64,
      size: file.size,
      mimeType: file.type
    })
    Message.success('视频上传成功')
    option.onSuccess && option.onSuccess()
    uploadModalVisible.value = false
    await refreshMaterials()
  } catch (e) {
    Message.error(e.message || '上传失败')
    option.onError && option.onError(e)
  } finally {
    uploading.value = false
  }
}

function deleteVideo(item) {
  Modal.confirm({
    title: '确认删除',
    content: `确定删除视频「${item.name}」吗？`,
    okText: '删除',
    cancelText: '取消',
    onOk: async () => {
      try {
        await api.deleteVideoMaterial(item.id)
        Message.success('已删除')
        await refreshMaterials()
      } catch (e) {
        Message.error(e.message || '删除失败')
      }
    }
  })
}

function batchDelete() {
  if (!selectedVideoIds.value.length) return
  Modal.confirm({
    title: '确认批量删除',
    content: `确定删除选中的 ${selectedVideoIds.value.length} 个视频吗？`,
    okText: '删除',
    cancelText: '取消',
    onOk: async () => {
      try {
        await Promise.all(selectedVideoIds.value.map((id) => api.deleteVideoMaterial(id)))
        Message.success('已批量删除')
        batchMode.value = false
        selectedVideoIds.value = []
        await refreshMaterials()
      } catch (e) {
        Message.error(e.message || '批量删除失败')
      }
    }
  })
}
</script>

<style scoped>
.assets-card {
  overflow: hidden;
}
.page-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16px 20px;
  border-bottom: 1px solid var(--divider);
}
.page-title {
  font-size: 16px;
  font-weight: 600;
  color: var(--text);
}

.materials-body {
  display: flex;
  min-height: 520px;
}

/* 左侧视频集 */
.album-sidebar {
  width: 240px;
  flex-shrink: 0;
  border-right: 1px solid var(--divider);
  padding: 16px;
  display: flex;
  flex-direction: column;
}
.sidebar-header {
  margin-bottom: 12px;
}
.sidebar-title {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 14px;
  font-weight: 600;
  color: var(--text);
}
.add-album-btn {
  color: var(--text-2);
}
.album-search {
  margin-bottom: 12px;
}
.album-list {
  flex: 1;
  overflow-y: auto;
}
.album-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 9px 10px;
  border-radius: 6px;
  cursor: pointer;
  transition: background 0.15s;
  color: var(--text);
  font-size: 13px;
}
.album-item:hover {
  background: var(--color-fill-2);
}
.album-item.active {
  background: rgba(22, 93, 255, 0.12);
  color: #165dff;
}
.album-checkbox {
  flex-shrink: 0;
}
.album-name {
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.album-more {
  width: 22px;
  height: 22px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 4px;
  color: var(--text-3);
  opacity: 0;
  transition: opacity 0.15s, background 0.15s;
}
.album-item:hover .album-more {
  opacity: 1;
}
.album-more:hover {
  background: var(--color-fill-3);
  color: var(--text);
}
.album-empty {
  padding: 24px 8px;
  text-align: center;
  color: var(--text-3);
  font-size: 13px;
}

/* 右侧主区域 */
.materials-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
}
.material-tabs {
  padding: 12px 20px 0;
}
.material-tabs :deep(.arco-tabs-nav) {
  margin-bottom: 0;
}

.toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 14px 20px;
  border-bottom: 1px solid var(--divider);
}
.batch-btn {
  color: var(--text);
  border-color: var(--card-border);
  background: transparent;
}
.batch-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 20px;
  background: rgba(22, 93, 255, 0.08);
  color: var(--text);
  font-size: 13px;
}

.empty-grid {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  color: var(--text-3);
  padding: 60px 20px;
}
.empty-icon {
  width: 64px;
  height: 64px;
  border-radius: 16px;
  background: var(--brand-gradient);
  display: flex;
  align-items: center;
  justify-content: center;
  color: #fff;
  font-size: 30px;
  margin-bottom: 16px;
}

.image-grid {
  flex: 1;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
  gap: 16px;
  padding: 16px 20px;
  overflow-y: auto;
}
.image-card {
  border-radius: 8px;
  overflow: hidden;
  background: var(--color-bg-2);
  border: 1px solid var(--card-border);
  cursor: pointer;
  transition: box-shadow 0.15s, transform 0.15s;
}
.image-card:hover {
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.2);
}
.image-card.selected {
  border-color: #165dff;
  box-shadow: 0 0 0 2px rgba(22, 93, 255, 0.3);
}
.image-cover {
  position: relative;
  aspect-ratio: 16 / 10;
  overflow: hidden;
  background: var(--color-fill-2);
}
.image-cover video {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.video-type {
  position: absolute;
  bottom: 8px;
  left: 8px;
  padding: 2px 6px;
  border-radius: 4px;
  background: rgba(0, 0, 0, 0.55);
  color: #fff;
  font-size: 11px;
  line-height: 1.4;
}
.select-mask {
  position: absolute;
  inset: 0;
  background: rgba(22, 93, 255, 0.35);
  display: flex;
  align-items: center;
  justify-content: center;
}
.select-check {
  color: #fff;
  font-size: 28px;
}
.more-btn {
  position: absolute;
  top: 8px;
  right: 8px;
  width: 26px;
  height: 26px;
  border-radius: 4px;
  background: rgba(0, 0, 0, 0.4);
  color: #fff;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  opacity: 0;
  transition: opacity 0.15s;
}
.image-card:hover .more-btn {
  opacity: 1;
}
.image-info {
  padding: 10px 12px;
}
.image-name {
  font-size: 13px;
  color: var(--text);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  margin-bottom: 4px;
}
.image-date {
  font-size: 12px;
  color: var(--text-3);
}

.form-tip {
  font-size: 12px;
  color: var(--text-3);
  margin-top: 6px;
  line-height: 1.5;
}

.upload-form {
  padding: 8px 4px;
}
.upload-uploader :deep(.arco-upload-wrapper) {
  display: block;
}
.upload-trigger {
  width: 120px;
  height: 120px;
  border: 1px dashed var(--card-border);
  border-radius: 8px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  color: var(--text-2);
  cursor: pointer;
  transition: border-color 0.15s, color 0.15s;
}
.upload-trigger:hover {
  border-color: #165dff;
  color: #165dff;
}
.upload-plus {
  font-size: 24px;
  margin-bottom: 6px;
}
.upload-tip {
  font-size: 12px;
  color: var(--text-3);
  line-height: 1.7;
  margin-top: 12px;
}
.upload-status {
  margin-top: 12px;
  color: var(--text-2);
  font-size: 13px;
}
</style>
