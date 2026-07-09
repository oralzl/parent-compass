# Parent Compass / 养育罗盘 Agent 接入说明

## 本地 MCP

本项目暴露一个本地 stdio MCP server，直接读写本机 SQLite 数据库，不需要启动 Web 服务。

启动命令：

```bash
npm run mcp
```

Codex / 其他 MCP client 可用等价命令连接：

```bash
npx tsx scripts/mcp-server.ts
```

验证本地 MCP 读写：

```bash
npm run mcp:smoke
```

`mcp:smoke` 会通过 MCP client 启动 server，调用 child 管理工具、`create_raw_log`、`list_raw_logs`、幂等导入和数据库检查工具，并写入带 `mcp-smoke:<timestamp>` 标记的测试日志。测试日志会在结束时软删除。

## MCP 工具

- `get_active_child`: 读取当前 active child。
- `list_children`: 列出孩子档案。
- `create_child`: 创建孩子档案。`is_active=true` 会自动取消其他 active child。
- `update_child`: 更新孩子档案。
- `set_active_child`: 设置当前 active child。后续省略 `child_id` 的写入会默认落到这个孩子。
- `delete_child`: 软删除孩子档案，不物理删除已有日志、洞察或微项目机会。
- `create_raw_log`: 写入养育日志。`child_id` 可省略，默认写入 active child；`occurred_at` / `recorded_at` 支持毫秒时间戳或 ISO 字符串。
- `list_raw_logs`: 读取养育日志，返回 `{ items, total }`；支持 `child_id`、`q`、`source`、`scene`、`from`、`to`、`limit`、`import_marker`、`import_batch`、`source_memory_id`、`source_system`。
- `upsert_raw_log_by_marker`: 按 `metadata.import_marker` 幂等写入养育日志，存在时返回 `existing`，不存在时创建。
- `import_agentmemory_snapshot`: 把 agentmemory 检索到的正文快照写入养育日志，并规范保存 `source_system=agentmemory`、`source_memory_id`、`source_title`、`source_file`、`source_sha256` 等来源信息。
- `inspect_database`: 返回 active child、未删除数据数量、raw log 来源统计和重复 `import_marker`。
- `delete_raw_log`: 软删除养育日志。
- `create_insight`: 写入养育洞察，基于 `source_log_ids` 自动保存来源日志快照。
- `list_insights`: 读取养育洞察，支持 `child_id`、`primary_dimension`、`status`、`source_log_id`、`q`。
- `delete_insight`: 软删除养育洞察。
- `create_pbl_opportunity`: 写入微项目机会，基于 `source_insight_ids` 自动保存来源洞察快照。
- `list_pbl_opportunities`: 读取微项目机会，支持 `child_id`、`status`、`source_insight_id`、`q`。
- `delete_pbl_opportunity`: 软删除微项目机会。

## 写入原则

- 写入任何日志、洞察或微项目机会前，先用 `get_active_child` / `list_children` 确认目标孩子；不确定时不要写。
- 如果需要写入某个具体孩子，但 active child 仍是默认名称，应先用 `update_child` 修正档案，或用 `create_child` + `set_active_child` 切换目标。
- 不要伪造孩子观察。没有明确 raw 内容时，不要把推测写成真实日志。
- 从对话中提取到孩子相关事实时，优先写 `create_raw_log`；如果是外部记忆或批量导入，优先使用 `upsert_raw_log_by_marker` 或 `import_agentmemory_snapshot` 防止重复。
- 只有当观察证据足够明确时，再写 `create_insight`。
- 微项目机会应来自已有洞察，用 `source_insight_ids` 建立来源。
- 删除数据时只能使用对应 MCP 软删除工具，不要绕过 MCP 直接改数据库。
- 测试写入必须在 `metadata` 标记，例如 `{ "test": true, "source_tool": "local-mcp" }`。
- 导入类写入必须设置稳定的 `import_marker`；不要用纯时间戳作为唯一幂等依据。

## 常用状态

Insight 状态：

- `draft`
- `accepted`
- `rejected`
- `superseded`

微项目机会状态：

- `draft`
- `accepted`
- `rejected`
- `done`

## 8 维洞察

`primary_dimension` 必须是以下之一：

- `body_senses`
- `language_symbols`
- `cognition_exploration`
- `learning_execution`
- `emotion_self`
- `social_relationships`
- `creative_expression`
- `parent_environment_response`

## 和 Web 的关系

Web 主要用于浏览和状态流转。agent 写入应优先走本地 MCP；HTTP API 仍保留给调试和兼容场景。
