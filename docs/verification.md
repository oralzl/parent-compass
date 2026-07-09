# 验收清单

## 本地离线初始化

- [ ] 新 clone 后执行 `npm install && npm run dev`，无需 `npm run setup` 即可打开网页审计 view。
- [ ] 首次 API 请求会自动创建 SQLite schema。
- [ ] 空库首次 API 或 MCP 调用会自动创建 active child：`默认孩子`。
- [ ] `npm run setup` 是可选诊断命令，不生成 token、不自动 seed demo 数据。
- [ ] `npm run db:seed` 可以手动写入 demo 数据。
- [ ] `npm run db:clear-demo` 可以软删除 demo 数据且不删除真实数据。

## 鉴权

- [ ] 默认没有 `LOCAL_AUTH_TOKEN` 时，业务 API 不要求 `Authorization`。
- [ ] 设置 `LOCAL_AUTH_TOKEN` 后，业务 API 缺少或带错 token 时返回 401。
- [ ] 设置 `LOCAL_AUTH_TOKEN` 后，网页会显示 token 输入页。
- [ ] 清除 `LOCAL_AUTH_TOKEN` 后，网页直接进入审计 view。

## MCP

- [ ] `npm run mcp` 可以启动 stdio MCP server。
- [ ] `get_active_child` 在空库时返回自动创建的默认孩子。
- [ ] 不传 `child_id` 的 `create_raw_log` 会写入当前 active child。
- [ ] `get_child_development_map` 可以读取内置 `data/child-development-tech-tree.db` 和本地孩子状态。

## 网页审计 View

- [ ] 首页是养育日志。
- [ ] 侧边栏显示当前孩子名字。
- [ ] 可以在侧边栏轻量修改当前孩子名字。
- [ ] 网页可以浏览 RawLog，但不能创建、编辑或删除 RawLog。
- [ ] 网页可以浏览 Insight，并能修改 Insight 状态。
- [ ] 网页不能手动创建 Insight。
- [ ] 网页可以按维度浏览 Insight。
- [ ] 网页可以查看 Insight 引用的 RawLog 快照。
- [ ] 网页可以浏览 PBL 项目和项目记录。
- [ ] 网页可以查看 PBL 项目关联的 raw logs、insights 和计划。
- [ ] 网页可以浏览发展图谱、最近发展区、前驱和后继。

## 数据文件

- [ ] `data/pbl-so.sqlite`、WAL、SHM 不应提交。
- [ ] `data/child-development-tech-tree.db` 可以提交并随 repo 更新。
- [ ] 更新内置发展图谱不会覆盖用户个人数据。

## 自动化验证

```bash
npm run typecheck
npm run verify
npm run build
```
