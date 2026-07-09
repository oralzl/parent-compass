# Development Tech Tree MVP for PBL SO

Use this when the user wants a child-development “科技树”, ability graph, growth map, or ZPD map from PBL logs.

## Core judgment

A child-development tree is useful only if it is a **ZPD support graph**, not a progress/achievement chart.

Bad framing:

```text
孩子有哪些能力点亮了？下一关是什么？
```

Good framing:

```text
在具体情境里，孩子能独立做到什么？
在父母/环境支架下能多走一步什么？
下一次父母只改哪一个动作？
```

## Recommended first-tree shape

For low-age PBL work, start with one high-evidence dimension rather than building the whole developmental universe.

A proven first MVP is:

```text
情绪与自我 × 社会关系
```

Reason: it sits upstream of language, rule-following, sharing, conflict repair, boundaries, pretend play, and autonomy.

## Node schema

Each node should be an observation card, not a badge:

```yaml
id: emo_01_coregulation
name: 成人共调节
window: 情绪与自我 / 社会关系
layer: 0
status: not_seen | scaffolded | independent | transfer
observed_signals:
  - child behaviors seen without adult prompting
with_support_signals:
  - behaviors seen with adult/environment scaffolding
zpd_next:
  - next smallest supportable step
scaffolds:
  - language/material/rhythm/game support parents can provide
links:
  prerequisite: []
  strengthens: []
  scaffold: []
  context: []
  transfer: []
  caution: []
evidence:
  external_refs: []
  local_log_ids: []
guardrail: no scoring, diagnosis, ranking, or peer comparison
confidence: strong | medium | weak
```

## State labels

Avoid binary 点亮/未点亮. Use a developmental support state:

```text
未见证据 → 支架中 → 可独立出现 → 可跨场景迁移
```

If the interface wants a game-like feeling, use softer labels:

```text
埋点 → 冒芽 → 点亮 → 稳定发光
```

## Edge types

Edges are the product value. They explain how support moves the child from one observable state to another.

| Edge | Use |
|---|---|
| prerequisite | Common precursor, not a hard gate |
| strengthens | Skills/domains mutually reinforce |
| scaffold | Parent/environment support that enables the next step |
| context | Situations where the behavior appears more easily |
| transfer | Move from parent game to peer/real-world context |
| caution | Misuse/overload risk |

## Research anchors

Use authoritative milestones only as boundaries, not standards:

- CDC 2–3 year milestones: useful for broad social-emotional/language/cognitive anchors.
- CDC key points: milestone lists are not diagnostic or complete development standards.
- AAP developmental surveillance: observe, record, include parent concerns, risk/protective factors; surveillance is not screening.
- Head Start ELOF: domains are interrelated; social-emotional development includes adult relationships, peer relationships, emotional functioning, identity/belonging.
- ZERO TO THREE: toddler sharing, turn-taking, and rule-following need repeated adult guidance; pretend play and emotion naming are key supports.
- Vygotsky ZPD/play: pretend play creates a zone where children can act beyond everyday self-regulation.

## HTML artifact pattern

When generating a local tree diagram for inspection:

1. Create a standalone HTML file next to the source wiki page when appropriate.
2. Include the tree, side-panel details, and anti-KPI guardrails.
3. Make nodes clickable if it helps inspect evidence/ZPD/scaffolds.
4. Verify file existence/content.
5. Open/reload locally and check DOM counts plus layout overlap for node/support/legend elements before reporting success.

## Guardrails

- Never convert the tree into ability scores, percentages, peer rankings, or “shortboard fixing”.
- Each log should affect at most 2–3 nodes.
- Always distinguish independent behavior from scaffolded behavior.
- Every update must answer: what should parents try next time, if anything?
