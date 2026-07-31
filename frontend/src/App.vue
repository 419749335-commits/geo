<template>
  <a-config-provider :theme="theme">
    <router-view />
  </a-config-provider>
</template>

<script setup>
import { reactive } from 'vue'

// 全局主题：品牌色（靛蓝紫）+ 圆角 + 字体
const theme = reactive({
  primaryColor: '#5b5bf5',
  borderRadius: 8,
  fontFamily:
    "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', 'PingFang SC', 'Microsoft YaHei', sans-serif"
})
</script>
