# Domain Docs

本文件说明工程技能在探索代码库时，应该如何读取本仓库的项目背景和领域文档。

## 开始探索前先读这些

- 仓库根目录的 `CONTEXT.md`。当前仓库是 single-context 布局，`CONTEXT.md` 已作为主要领域词汇表。
- 如果根目录存在 `CONTEXT-MAP.md`，则它会指向多个上下文的 `CONTEXT.md`；读取与当前任务相关的那些
- `docs/adr/` 中与当前工作区域相关的 ADR
- 如果以后变成 multi-context 仓库，也检查 `src/<context>/docs/adr/` 中的上下文级 ADR

如果 ADR 文件暂时不存在，直接继续，不要把缺失本身当作问题，也不要提前建议创建。`/domain-modeling` 技能会在术语或决策真正被澄清后再按需创建或更新领域文档。

## 文件结构

本仓库当前采用 single-context 布局：

```text
/
├── CONTEXT.md
├── docs/adr/
│   ├── 0001-example-decision.md
│   └── 0002-example-decision.md
└── src/
```

如果以后变成 multi-context 布局，根目录会出现 `CONTEXT-MAP.md`：

```text
/
├── CONTEXT-MAP.md
├── docs/adr/
└── src/
    ├── frontend/
    │   ├── CONTEXT.md
    │   └── docs/adr/
    └── backend/
        ├── CONTEXT.md
        └── docs/adr/
```

## 使用 glossary 中的词汇

当输出中需要命名项目概念时，例如 issue 标题、重构建议、问题假设、测试名称，优先使用 `CONTEXT.md` 中已经定义的术语，不要随意换成近义词。

如果需要的概念还没有出现在 glossary 中，这通常是一个信号：要么当前表达不符合项目语言，需要重新考虑；要么确实存在领域文档缺口，后续可以交给 `/domain-modeling` 处理。

## 标出 ADR 冲突

如果你的输出和已有 ADR 冲突，要明确指出，而不是静默覆盖：

> Contradicts ADR-0007, but worth reopening because...
