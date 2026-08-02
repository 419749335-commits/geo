# 文章批量创作 — 任务接口文档

> Base URL：`/api/v1`
> 鉴权：除登录外所有接口需 `Authorization: Bearer <token>`

---

## 1. 保存任务（创建批量任务）

`POST /article-batch-tasks`

请求体：

| 字段 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| taskName | string | 是 | 任务名称 |
| publishMethod | string | 是 | 媒体发布 / 平台发布 |
| useTimeliness | bool | 是 | 是否引用时效词 |
| titleOptimize | bool | 是 | 是否标题优化 |
| conversionGoals | array<string> | 否 | 转化目标 |
| knowledges | array<string> | 否 | 企业知识库 |
| modelId | int | 是 | 大模型 ID |
| keywordGroupId | int | 是 | 关键词组 ID |
| prompts | array<string> | 是 | 文章提示词 |
| imageAlbumIds | array<int> | 否 | 图片集 ID |
| articleCount | int(1~200) | 是 | 生成文章数 |
| useValid | int(0/1) | 是 | 0=保存后立即执行；1=仅落库 |
| isCycleTask | int(0/1) | 否 | 是否定时循环 |
| cycleCron | string | 否 | cron 表达式（isCycleTask=1 时必填） |

**业务逻辑（规则1）**：
- 全部必填项校验通过后方可入库。
- 默认 `task_status=0`（待启动），`finished_count=0`。
- `useValid=0`：保存即触发调度执行（入队）。
- `useValid=1`：仅落库，等待手动启动或定时调度。

响应：`201` 返回任务对象（含 `task_status`、`status` 文案）。

---

## 2. 启动任务（模式A：手动触发）

`POST /article-batch-tasks/:id/start`

- 校验任务状态必须为 `0`（待启动），否则返回 `400`。
- 加分布式锁，置 `task_status=1`，记录 `start_time`，推送至消费队列异步生成。
- 响应：`{ success: true, task_status: 1 }`

---

## 3. 暂停任务

`POST /article-batch-tasks/:id/pause`

- 将 `task_status` 置 `4`（暂停），清空锁。
- 执行中任务将在下一轮检查点优雅退出，保留 `finished_count` 进度。
- 已完成（2）/失败（3）任务不可暂停。
- 响应：`{ success: true, task_status: 4 }`

---

## 4. 终止任务

`POST /article-batch-tasks/:id/terminate`

- 同暂停，置 `4` 并清空进度锁（用于强制终止）。

---

## 5. 查询任务进度（详情）

`GET /article-batch-tasks/:id`

响应（摘要）：

```json
{
  "id": 2,
  "taskId": "1000002",
  "taskName": "调度测试-自动执行",
  "task_status": 1,
  "status": "执行中",
  "target_count": 3,
  "finished_count": 2,
  "articleCount": 3,
  "generatedCount": 2,
  "is_cycle_task": 0,
  "cycle_cron": "",
  "start_time": "2026-08-02 10:22:21",
  "end_time": "",
  "fail_reason": "",
  "creator": "GEO智擎",
  "articles": [ { "id": 12, "title": "...", "batchTaskId": 2 } ],
  "logs": [ { "id": 1, "title": "...", "status": "success", "durationMs": 20820, "error": "", "createdAt": "..." } ]
}
```

前端可据此实时展示进度（`finished_count/target_count`）、状态、执行日志。

---

## 6. 复制任务（快速复用配置）

`POST /article-batch-tasks/:id/clone`

- 复制源任务全部配置，新建一条 `task_status=0`、`finished_count=0` 的任务（默认 `useValid=1` 仅落库）。
- 响应：`201` 新任务对象。

---

## 7. 任务列表

`GET /article-batch-tasks?taskName=&keyword=&status=&startDate=&endDate=`

- `status` 可传数字 `task_status` 或文案。
- 返回数组，每项含 `task_status`、`status` 文案、`generatedCount`（=finished_count）、`articleCount`（=target_count）。

---

## 8. 删除任务

`DELETE /article-batch-tasks/:id`

- 级联删除该任务生成的文章（`batchTaskId` 匹配）与执行日志。

---

## 9. 异步消费（Worker）说明

- 调度器在后端进程启动时初始化，每 3s 扫描一次。
- 拉取待执行任务（保存即执行/手动启动/定时循环/cron 到期/断点续跑）。
- Worker 从 `finished_count` 续跑，逐篇组装 Prompt（提示词 + 关键词组 + 知识库 + 转化目标 + 标题优化）→ 调用大模型 → 入库绑定 `batchTaskId` → `finished_count+1`。
- 完成时置 `2` 并写 `end_time`；失败时置 `3` 写 `fail_reason`。
- 支持多进程部署（共用 MongoDB + 节点锁）。
