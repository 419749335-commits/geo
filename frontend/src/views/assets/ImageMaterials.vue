<template>
  <div class="page-container">
    <a-card class="assets-card" :bordered="false">
      <div class="page-header">
        <div class="page-title">图片素材中心</div>
      </div>

      <div class="materials-body">
        <!-- 左侧图集列表 -->
        <div class="album-sidebar">
          <div class="sidebar-header">
            <div class="sidebar-title">
              <span>图集列表</span>
              <a-button type="text" size="mini" class="add-album-btn" @click="openAlbumModal">
                <template #icon><icon-plus /></template>
              </a-button>
            </div>
          </div>
          <a-input
            v-model="albumSearch"
            placeholder="请输入图集名称"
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
              暂无图集，点击 + 创建
            </div>
          </div>
        </div>

        <!-- 右侧图片区域 -->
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
              上传图片
            </a-button>
          </div>

          <div v-if="batchMode && selectedImageIds.length" class="batch-bar">
            <span>已选 {{ selectedImageIds.length }} 张</span>
            <a-button type="primary" status="danger" size="small" @click="batchDelete">批量删除</a-button>
          </div>

          <div v-if="filteredMaterials.length === 0" class="empty-grid">
            <div class="empty-icon"><icon-image /></div>
            <p>暂无图片，点击「上传图片」添加</p>
          </div>

          <div v-else class="image-grid">
            <div
              v-for="item in filteredMaterials"
              :key="item.id"
              class="image-card"
              :class="{ selected: batchMode && selectedImageIds.includes(item.id) }"
              @click="toggleSelectImage(item.id)"
            >
              <div class="image-cover">
                <img :src="item.url" :alt="item.name" />
                <div v-if="batchMode" class="select-mask">
                  <icon-check v-if="selectedImageIds.includes(item.id)" class="select-check" />
                </div>
                <a-dropdown v-if="!batchMode" position="bottom" trigger="hover">
                  <div class="more-btn"><icon-more /></div>
                  <template #content>
                    <a-doption @click="deleteImage(item)">删除</a-doption>
                  </template>
                </a-dropdown>
              </div>
              <div class="image-info">
                <div class="image-name" :title="item.name">{{ item.name }}</div>
                <div class="image-date">{{ item.createdAt }}</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- 新建/编辑图集 -->
      <a-modal
        v-model:visible="albumModalVisible"
        :title="albumModalMode === 'edit' ? '编辑图集' : '新建图集'"
        :on-before-ok="confirmAlbum"
        @cancel="albumModalVisible = false"
      >
        <a-form :model="albumForm" layout="vertical">
          <a-form-item label="图集名称" required>
            <a-input v-model="albumForm.name" placeholder="请输入图集名称" :max-length="30" show-word-limit />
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
            <div class="form-tip">绑定后，该图集下的图片可用于对应词组的内容生成。</div>
          </a-form-item>
        </a-form>
      </a-modal>

      <!-- 上传图片 -->
      <a-modal
        v-model:visible="uploadModalVisible"
        title="上传图片"
        :on-before-ok="confirmUpload"
        @cancel="uploadModalVisible = false"
      >
        <div class="upload-form">
          <a-form-item label="添加图片" required>
            <a-upload
              v-model:file-list="uploadFileList"
              :auto-upload="false"
              :show-file-list="true"
              accept="image/jpeg,image/jpg,image/png"
              class="upload-uploader"
              @change="onUploadChange"
            >
              <template #upload-button>
                <div class="upload-trigger">
                  <icon-plus class="upload-plus" />
                  <div>点击上传</div>
                </div>
              </template>
            </a-upload>
          </a-form-item>
          <div class="upload-tip">
            图片大小不能超过5M，支持JPG、PNG、JPEG图片格式，最小尺寸要求：800 * 500 px
          </div>
        </div>
      </a-modal>
    </a-card>
  </div>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import {
  IconImage,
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
const selectedImageIds = ref([])
const uploading = ref(false)

const albumModalVisible = ref(false)
const albumModalMode = ref('create')
const editingAlbumId = ref(null)
const albumForm = reactive({ name: '', boundKeywordGroupIds: [] })

const uploadModalVisible = ref(false)
const uploadFileList = ref([])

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

async function refreshAlbums() {
  try {
    albums.value = await api.imageAlbums()
    if (albums.value.length && !selectedAlbumId.value) {
      selectedAlbumId.value = albums.value[0].id
    }
    if (selectedAlbumId.value && !albums.value.find((a) => a.id === selectedAlbumId.value)) {
      selectedAlbumId.value = albums.value[0]?.id || null
    }
  } catch (e) {
    Message.error(e.message || '加载图集失败')
  }
}

async function refreshMaterials() {
  if (!selectedAlbumId.value) {
    materials.value = []
    return
  }
  try {
    const rows = await api.imageMaterials({ albumId: selectedAlbumId.value })
    materials.value = rows
    selectedImageIds.value = []
  } catch (e) {
    Message.error(e.message || '加载图片失败')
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
  selectedImageIds.value = []
  refreshMaterials()
}

function onTabChange() {
  selectedImageIds.value = []
}

function toggleBatch() {
  batchMode.value = !batchMode.value
  selectedImageIds.value = []
}

function toggleSelectImage(id) {
  if (!batchMode.value) return
  const idx = selectedImageIds.value.indexOf(id)
  if (idx > -1) {
    selectedImageIds.value.splice(idx, 1)
  } else {
    selectedImageIds.value.push(id)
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
    Message.warning('请输入图集名称')
    return false
  }
  try {
    const payload = {
      name: albumForm.name.trim(),
      boundKeywordGroupIds: albumForm.boundKeywordGroupIds
    }
    if (albumModalMode.value === 'edit') {
      await api.updateImageAlbum(editingAlbumId.value, payload)
      Message.success('图集已更新')
    } else {
      const created = await api.createImageAlbum(payload)
      selectedAlbumId.value = created.id
      Message.success('图集已创建')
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
    title: '确认删除图集',
    content: `删除图集「${album.name}」将同时删除其下所有图片，确定继续吗？`,
    okText: '删除',
    cancelText: '取消',
    onOk: async () => {
      try {
        await api.deleteImageAlbum(album.id)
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
    Message.warning('请先选择或创建图集')
    return
  }
  uploadFileList.value = []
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

function checkImageDimensions(file, minWidth, minHeight) {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => {
      if (img.naturalWidth < minWidth || img.naturalHeight < minHeight) {
        reject(new Error(`图片尺寸不能小于 ${minWidth} * ${minHeight} px`))
      } else {
        resolve()
      }
    }
    img.onerror = () => reject(new Error('图片解析失败'))
    img.src = URL.createObjectURL(file)
  })
}

function onUploadChange(fileList) {
  // 选择文件时即时校验格式与大小，不通过的标记为 error
  const allowed = ['image/jpeg', 'image/jpg', 'image/png']
  fileList.forEach((item) => {
    if (!item.file || item.status !== 'init') return
    if (!allowed.includes(item.file.type)) {
      item.status = 'error'
      item.response = '仅支持 JPG、PNG、JPEG 格式'
    } else if (item.file.size > 5 * 1024 * 1024) {
      item.status = 'error'
      item.response = '图片大小不能超过 5M'
    }
  })
}

async function confirmUpload() {
  const waiting = uploadFileList.value.filter((item) => item.status !== 'error')
  if (!waiting.length) {
    Message.warning('请先添加图片')
    return false
  }

  uploading.value = true
  let successCount = 0
  let failCount = 0

  for (const item of waiting) {
    const file = item.file
    if (!file) continue
    try {
      await checkImageDimensions(file, 800, 500)
      const base64 = await readFileAsBase64(file)
      await api.createImageMaterial({
        albumId: selectedAlbumId.value,
        name: file.name,
        url: base64,
        size: file.size,
        mimeType: file.type
      })
      item.status = 'done'
      successCount++
    } catch (e) {
      item.status = 'error'
      item.response = e.message || '上传失败'
      failCount++
    }
  }

  uploading.value = false
  await refreshMaterials()

  if (successCount && !failCount) {
    Message.success(`成功上传 ${successCount} 张图片`)
    uploadModalVisible.value = false
    return true
  }
  if (successCount && failCount) {
    Message.warning(`上传完成：成功 ${successCount} 张，失败 ${failCount} 张`)
    return false
  }
  Message.error('图片上传失败，请检查格式、大小或尺寸后重试')
  return false
}

function deleteImage(item) {
  Modal.confirm({
    title: '确认删除',
    content: `确定删除图片「${item.name}」吗？`,
    okText: '删除',
    cancelText: '取消',
    onOk: async () => {
      try {
        await api.deleteImageMaterial(item.id)
        Message.success('已删除')
        await refreshMaterials()
      } catch (e) {
        Message.error(e.message || '删除失败')
      }
    }
  })
}

function batchDelete() {
  if (!selectedImageIds.value.length) return
  Modal.confirm({
    title: '确认批量删除',
    content: `确定删除选中的 ${selectedImageIds.value.length} 张图片吗？`,
    okText: '删除',
    cancelText: '取消',
    onOk: async () => {
      try {
        await Promise.all(selectedImageIds.value.map((id) => api.deleteImageMaterial(id)))
        Message.success('已批量删除')
        batchMode.value = false
        selectedImageIds.value = []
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

/* 左侧图集 */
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
  grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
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
.image-cover img {
  width: 100%;
  height: 100%;
  object-fit: cover;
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
