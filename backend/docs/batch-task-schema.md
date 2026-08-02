# 文章批量创作 — 数据库表结构设计文档

> 模块：批量创作异步调度系统
> 数据库：MongoDB（集合名以下划线命名）
> 生成方式：系统按配置自动调度，调用大模型批量生成文章

---

## 1. article_batch_tasks（批量创作任务表）

任务主表，一条记录代表一个批量创作任务。

| 字段 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| id | int | 是 | 自增主键 |
| taskId | string | 是 | 业务任务编号（如 1000001），用于前端展示 |
| taskName | string | 是 | 任务名称 |
| taskType | string | 是 | 任务类型，固定 `自动任务` |
| publishMethod | string | 是 | 发布方式：`媒体发布` / `平台发布` |
| useTimeliness | bool | 是 | 是否引用时效词 |
| titleOptimize | bool | 是 | 是否标题优化 |
| use_valid | int(0/1) | 是 | **保存后行为**：0=保存后立即自动执行；1=仅落库，等待手动/定时触发 |
| conversionGoals | array<string> | 否 | 转化目标（营销目标名称列表） |
| knowledges | array<string> | 否 | 引用的企业知识库名称列表 |
| modelId | int | 否 | 配置的大模型 ID（关联 models 表） |
| modelName | string | 否 | 大模型名称（冗余存储，便于展示） |
| keywordGroupId | int | 是 | 引用关键词组 ID（关联 keyword_groups 表） |
| keywordGroup | string | 是 | 关键词组名称（冗余） |
| prompts | array<string> | 否 | 文章提示词（模板标题列表） |
| imageAlbumIds | array<int> | 否 | 绑定图片集 ID 列表 |
| imageAlbums | array<string> | 否 | 图片集名称列表（冗余） |
| articleCount | int | 是 | 目标生成文章数（与 target_count 一致） |
| target_count | int | 是 | 目标生成总数（上限，Worker 据此判断完成） |
| finished_count | int | 是 | 已成功生成文章数（实时更新，断点续跑依据） |
| task_status | int | 是 | **任务状态**：0=待启动；1=执行中；2=执行完成；3=执行失败；4=暂停 |
| is_cycle_task | int(0/1) | 是 | 是否定时循环任务 |
| cycle_cron | string | 否 | 循环任务 cron 表达式（5 段：分 时 日 月 周），非循环为空 |
| start_time | string | 否 | 任务实际开始执行时间 |
| end_time | string | 否 | 任务实际结束时间（完成/失败后赋值） |
| fail_reason | string | 否 | 执行失败原因 |
| locked_by | string | 否 | 分布式锁持有者节点 ID（NODE_ID），用于多进程防重入 |
| locked_at | string | 否 | 锁获取时间，超过 TTL 视为失效可由其他节点接管 |
| creator | string | 否 | 创建人（企业名称） |
| createdAt | string | 是 | 创建时间 |
| updatedAt | string | 是 | 更新时间 |

**状态机**
```
0 待启动 ──start/保存即执行──▶ 1 执行中 ──finished>=target──▶ 2 执行完成
   ▲                              │  ▲                            │
   │              pause/terminate│  │ resume(start)              │ fail
   └──────────── 4 暂停 ◀────────┘  └────────────────────────── 3 执行失败
```
- 完成后（2/3）不可再启动/暂停。
- 暂停（4）可通过 start 恢复续跑（从 finished_count 继续）。

---

## 2. article_task_logs（任务执行日志表）

记录任务中每一篇文章的生成日志，用于排查与对账。

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| id | int | 自增主键 |
| taskId | int | 关联任务 ID |
| articleId | int | 生成的文章 ID（关联 articles 表） |
| title | string | 文章标题 |
| status | string | 生成结果：`success`（大模型成功）/ `fallback`（接口失败走本地兜底） |
| durationMs | int | 单篇生成耗时（毫秒） |
| error | string | 失败/兜底原因（成功时为空） |
| createdAt | string | 生成时间 |

---

## 3. articles（文章表，关联字段说明）

批量任务生成的文章写入 articles 表，关键关联字段：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| id | int | 文章主键 |
| title | string | 文章标题 |
| content | string | 文章正文（大模型/兜底生成） |
| keyword | string | 关键词 |
| taskType | string | 固定 `批量创建` |
| status | string | 文章生命周期状态（默认 `待确认`） |
| publishCount | int | 发布次数 |
| creator | string | 创建人 |
| batchTaskId | int | **关联批量任务 ID**（续跑/查询文章归属的依据） |
| publishMethod | string | 发布方式 |
| createdAt / updatedAt | string | 时间 |

---

## 4. 索引建议（生产环境）

- `article_batch_tasks.task_status`：调度器按状态扫描。
- `article_batch_tasks.locked_by` + `locked_at`：分布式锁查询。
- `articles.batchTaskId`：按任务查询文章。
- `article_task_logs.taskId`：按任务查询日志。

---

## 5. 并发与容错设计说明

- **断点续跑**：Worker 以 `finished_count` 为游标循环生成，进程崩溃重启后调度器重新领取 `task_status=1` 且锁过期的任务，从已完成数量继续，不重复生成已产出文章。
- **分布式锁**：领取任务时写入 `locked_by=NODE_ID` + `locked_at`，TTL 60s；其他节点遇到未过期锁直接跳过，保证同一任务不并发执行（官方 mongodb 驱动下 `findOneAndUpdate` 为原子操作，多进程部署安全；零依赖 mongo-lite 为弱原子，单机足够）。
- **限流/重试**：单篇大模型调用 45s 超时 + 最多 3 次重试（指数退避）；全局最大并发任务数 `MAX_CONCURRENT_TASKS=3`；单任务串行生成保护 AI 接口。
- **兜底**：大模型不可用/调用失败时，记录 `fallback` 日志并生成本地规则文章，任务仍推进至完成，不会因单篇失败整体中断。
