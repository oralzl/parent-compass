## Agent skills

本仓库已按 `mattpocock/skills` 配置，项目级技能文件位于 `.agents/skills/`，锁文件为 `skills-lock.json`。如果技能目录缺失，可在仓库根目录运行 `npx skills@latest experimental_install -y` 从锁文件恢复。

本仓库还包含 PBL 专用项目级技能：`pbl-install-guide`、`pbl-router`、`pbl-so-operations`、`pbl-projects`、`pbl-tech-tree`、`pbl-theme-dice`。

首次安装、部署、MCP 配置或项目技能安装时，优先读取 `pbl-install-guide`。进入日常 PBL 工作后，优先读取 `pbl-router`，再按其路由说明加载最窄的实际工作技能。

### Issue tracker

本仓库的需求、PRD 和实现任务使用本地 Markdown 文件跟踪，统一放在 `.scratch/` 目录下；外部 PR 不作为 triage 输入来源。详见 `docs/agents/issue-tracker.md`。

### Triage labels

本仓库使用 mattpocock/skills 的默认 triage 标签。详见 `docs/agents/triage-labels.md`。

### Domain docs

本仓库使用 single-context 项目领域文档布局。详见 `docs/agents/domain.md`。
