// ECS 数据恢复脚本：将本机导出的 MongoDB 数据导入到目标库
// 用法（在 backend 目录）：
//   ALLOW_DATA_RESTORE=1 node restore-data.mjs [data/export-YYYY-MM-DD.json]
// 注意：
//   - 会先用 deleteMany({}) 清空同名集合再插入，属于「覆盖式导入」，请在空库或确认可接受覆盖时执行
//   - 导入后请在「立身份 → 媒体渠道」把测试 AppKey/AppSecret 改为真实凭证
import { init, db } from './src/db.js'
import fs from 'fs'

if (!process.env.ALLOW_DATA_RESTORE) {
  console.error('⚠️  这是覆盖式导入（会清空同名集合）。确认要执行请在命令前加 ALLOW_DATA_RESTORE=1')
  process.exit(1)
}

const file = process.argv[2] || 'data/export-2026-08-02.json'
if (!fs.existsSync(file)) {
  console.error(`未找到数据文件：${file}`)
  process.exit(1)
}

const data = JSON.parse(fs.readFileSync(file, 'utf8'))
await init()
let total = 0
for (const [name, docs] of Object.entries(data)) {
  const clean = docs.map(({ _id, __v, ...r }) => r) // 去掉 mongo 内部字段，由目标库重新生成 _id
  await db.set(name, clean)
  total += clean.length
  console.log(`  ${name}: ${clean.length} 条`)
}
console.log(`\n数据恢复完成，共导入 ${total} 条，覆盖 ${Object.keys(data).length} 个集合。`)
