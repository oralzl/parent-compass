# Issue tracker: Local Markdown

本仓库的需求、PRD 和实现任务都以 Markdown 文件形式保存在 `.scratch/` 目录中。`mattpocock/skills` 中的 `/to-prd`、`/to-issues`、`/triage` 和 `/implement` 遇到 “issue tracker” 时，都按这里的本地文件约定读写。

## 约定

- 每个功能一个目录：`.scratch/<feature-slug>/`
- PRD 文件路径：`.scratch/<feature-slug>/PRD.md`
- 实现任务路径：`.scratch/<feature-slug>/issues/<NN>-<slug>.md`，从 `01` 开始编号
- triage 状态写在每个 issue 文件靠前位置的 `Status:` 行中，状态名称见 `triage-labels.md`
- 评论和对话历史追加到文件底部的 `## Comments` 小节
- 外部 PR 不作为 triage 输入来源；这个仓库的 triage 队列只来自 `.scratch/`

## Issue 文件模板

```markdown
Status: needs-triage

# <issue title>

## Parent

[<PRD title>](../PRD.md)

## What to build

<vertical slice description>

## Acceptance criteria

- [ ] <observable outcome>

## Blocked by

None - can start immediately

## Comments
```

## 当技能说 "publish to the issue tracker"

在 `.scratch/<feature-slug>/` 下创建新的 Markdown 文件；如果目录不存在，先创建目录。

## 当技能说 "fetch the relevant ticket"

读取用户给出的对应 Markdown 文件。通常用户会直接给出文件路径或 issue 编号。
