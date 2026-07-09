---
name: pbl-router
description: "PBL router: use for ambiguous or cross-layer PBL requests; select the narrow skill for operations, tech tree, projects, or theme dice."
---

# PBL Router

## Route Table

- **System / DB / MCP / import / reset / agent sharing** → `pbl-so-operations`
- **Objective development graph / 科技树 / node growth / external evidence / visualization** → `pbl-tech-tree`
- **Concrete PBL micro-project / plan / record schema / append record / status** → `pbl-projects`
- **Random activity inspiration / theme dice / seed activation** → `pbl-theme-dice`
- **Child-specific biography, temperament, family history, long-term interpretation** → memory/wiki/database, not a skill

## Routing Rules

1. If the user says “PBL” without a layer, infer from the verb:
   - “查 / 清 / 导入 / MCP / 数据库” = operations;
   - “长 / 维护 / 图谱 / 科技树 / 节点 / evidence” = tech tree;
   - “项目 / 记录 / schema / session” = projects;
   - “骰子 / 随机 / 灵感 / 主题” = theme dice.
2. If the task spans layers, load skills in dependency order:
   - theme seed → project creation: `pbl-theme-dice` then `pbl-projects`;
   - tech-tree evidence → project opportunity: `pbl-tech-tree` then `pbl-projects`;
   - broken storage → any write task: `pbl-so-operations` first.
3. When the verb makes the layer obvious, route immediately.
4. Keep personal child context in memory systems and database evidence.

Completion criterion: the next loaded skill carries the actual workflow; this router does not do the work itself.

## Failure Modes

1. **Junk drawer.** If a procedure appears here, move it to the target skill.
2. **Overloading.** Load the narrowest skill; add another only when dependency order requires it.
3. **Personal context drift.** Store child-specific facts in memory/wiki/database evidence, not skill prose.

## Verification Checklist

- [ ] Request layer identified
- [ ] Narrow skill loaded
- [ ] Personal context not encoded in skill text
- [ ] Cross-layer work ordered by dependency
