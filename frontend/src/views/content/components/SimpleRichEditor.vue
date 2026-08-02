<template>
  <div class="rich-editor">
    <div class="editor-toolbar">
      <a-button type="text" size="mini" @click="exec('bold')">
        <icon-bold />
      </a-button>
      <a-button type="text" size="mini" @click="exec('italic')">
        <icon-italic />
      </a-button>
      <a-button type="text" size="mini" @click="exec('underline')">
        <icon-underline />
      </a-button>
      <a-divider direction="vertical" class="tool-divider" />
      <a-button type="text" size="mini" @click="exec('justifyLeft')">
        <icon-align-left />
      </a-button>
      <a-button type="text" size="mini" @click="exec('justifyCenter')">
        <icon-align-center />
      </a-button>
      <a-button type="text" size="mini" @click="exec('justifyRight')">
        <icon-align-right />
      </a-button>
      <a-divider direction="vertical" class="tool-divider" />
      <a-button type="text" size="mini" @click="exec('insertUnorderedList')">
        <icon-unordered-list />
      </a-button>
      <a-button type="text" size="mini" @click="exec('insertOrderedList')">
        <icon-ordered-list />
      </a-button>
      <a-button type="text" size="mini" @click="insertCode">
        <icon-code />
      </a-button>
      <a-button type="text" size="mini" @click="insertTable">
        <icon-apps />
      </a-button>
      <a-button type="text" size="mini" @click="insertImage">
        <icon-image />
      </a-button>
      <a-button type="text" size="mini" @click="insertLink">
        <icon-link />
      </a-button>
      <a-divider direction="vertical" class="tool-divider" />
      <a-button type="text" size="mini" @click="exec('undo')">
        <icon-undo />
      </a-button>
      <a-button type="text" size="mini" @click="exec('redo')">
        <icon-redo />
      </a-button>
      <input ref="imgInput" type="file" accept="image/*" style="display: none" @change="onImageFile" />
    </div>
    <div
      ref="editor"
      class="editor-content"
      contenteditable="true"
      :placeholder="placeholder"
      @input="onInput"
      @blur="onInput"
    ></div>
  </div>
</template>

<script setup>
import { onMounted, ref, watch } from 'vue'
import {
  IconBold,
  IconItalic,
  IconUnderline,
  IconAlignLeft,
  IconAlignCenter,
  IconAlignRight,
  IconUnorderedList,
  IconOrderedList,
  IconCode,
  IconApps,
  IconImage,
  IconLink,
  IconUndo,
  IconRedo
} from '@arco-design/web-vue/es/icon'

const props = defineProps({
  modelValue: { type: String, default: '' },
  placeholder: { type: String, default: '请输入内容' }
})
const emit = defineEmits(['update:modelValue'])

const editor = ref(null)
const imgInput = ref(null)

function exec(command, value = null) {
  document.execCommand(command, false, value)
  onInput()
  editor.value?.focus()
}

function insertCode() {
  const code = '<pre><code>// 代码</code></pre><p><br></p>'
  document.execCommand('insertHTML', false, code)
  onInput()
}

function insertTable() {
  const html =
    '<table border="1" cellpadding="6" cellspacing="0" style="border-collapse:collapse;width:100%"><tr><td>单元格</td><td>单元格</td></tr><tr><td>单元格</td><td>单元格</td></tr></table><p><br></p>'
  document.execCommand('insertHTML', false, html)
  onInput()
}

function insertLink() {
  const url = prompt('请输入链接地址', 'https://')
  if (!url) return
  const text = document.getSelection()?.toString() || url
  document.execCommand('insertHTML', false, `<a href="${url}" target="_blank">${text}</a>`)
  onInput()
}

function insertImage() {
  imgInput.value?.click()
}

function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = (e) => resolve(e.target.result)
    reader.onerror = reject
    reader.readAsDataURL(file)
  })
}

async function onImageFile(e) {
  const file = e.target.files?.[0]
  if (!file) return
  if (file.size > 5 * 1024 * 1024) {
    alert('图片不能超过 5MB')
    return
  }
  try {
    const dataUrl = await fileToBase64(file)
    document.execCommand('insertImage', false, dataUrl)
    onInput()
  } catch {
    alert('图片插入失败')
  }
}

function onInput() {
  emit('update:modelValue', editor.value?.innerHTML || '')
}

onMounted(() => {
  if (editor.value && props.modelValue) {
    editor.value.innerHTML = props.modelValue
  }
})

watch(
  () => props.modelValue,
  (val) => {
    if (editor.value && editor.value.innerHTML !== val) {
      editor.value.innerHTML = val || ''
    }
  }
)
</script>

<style scoped>
.rich-editor {
  border: 1px solid var(--divider);
  border-radius: 8px;
  overflow: hidden;
  background: var(--bg-2);
}
.editor-toolbar {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 8px 12px;
  border-bottom: 1px solid var(--divider);
  background: var(--bg-2);
  flex-wrap: wrap;
}
.editor-toolbar :deep(.arco-btn-text) {
  color: var(--text-2);
  padding: 0 6px;
  height: 28px;
}
.editor-toolbar :deep(.arco-btn-text:hover) {
  color: var(--brand-cyan);
  background: rgba(34, 211, 238, 0.1);
}
.tool-divider {
  background: var(--divider);
  height: 18px;
}
.editor-content {
  min-height: 320px;
  padding: 16px;
  outline: none;
  color: var(--text);
  font-size: 15px;
  line-height: 1.8;
}
.editor-content:empty::before {
  content: attr(placeholder);
  color: var(--text-3);
  pointer-events: none;
}
.editor-content :deep(img) {
  max-width: 100%;
  height: auto;
}
.editor-content :deep(table) {
  width: 100%;
  border-collapse: collapse;
  margin: 12px 0;
}
.editor-content :deep(td),
.editor-content :deep(th) {
  border: 1px solid var(--divider);
  padding: 8px;
}
.editor-content :deep(pre) {
  background: rgba(0, 0, 0, 0.2);
  padding: 12px;
  border-radius: 6px;
  overflow-x: auto;
}
</style>
