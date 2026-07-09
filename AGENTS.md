## Agent skills

本仓库公开分发的项目级技能文件位于 `.agents/skills/`，只保留 Parent Compass 需要的 PBL 专用技能：`pbl-install-guide`、`pbl-router`、`pbl-so-operations`、`pbl-projects`、`pbl-tech-tree`、`pbl-theme-dice`。

首次安装、部署、MCP 配置或项目技能安装时，优先读取 `pbl-install-guide`。进入日常 PBL 工作后，优先读取 `pbl-router`，再按其路由说明加载最窄的实际工作技能。

### Domain docs

Parent Compass 的核心运行方式是：agent 通过 stdio MCP 写入本机 SQLite，网页作为审计 view 展示日志、洞察、PBL 项目和发展图谱。
