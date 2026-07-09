---
name: pbl-theme-dice
description: "PBL theme dice: roll random child-safe seeds from JSON before generating lightweight activity entry points."
---

# PBL Theme Dice

## Overview

This skill creates a dice-roll effect for PBL theme ideation. The seed pool is broad but child-safe; randomness comes from a script, not from the LLM pretending to be random.

The operating split is strict:

- `references/theme-seeds.json` stores raw seed material.
- `scripts/roll-theme-seeds.py` rolls 3–5 seeds without optimizing or hand-picking.
- The LLM only combines the rolled seeds into activity entries after the roll is complete.

## When to Use

Use when the user asks for:

- random PBL seeds;
- broadened activity inspiration;
- theme dice / 摇骰子;
- avoiding over-converged child-context recommendations;
- a lightweight activity entry point for a young child.

Route assessment, diagnosis, KPI tracking, and formal curriculum planning away from this skill.

## Required Workflow

1. Roll first:

```bash
python3 .agents/skills/pbl-theme-dice/scripts/roll-theme-seeds.py --count 4
```

Completion criterion: the script returns JSON with 3–5 seed objects.

2. Keep the first valid roll. Odd combinations are the point.

Completion criterion: the final answer uses the first valid roll unless the user explicitly asks to reroll.

3. Generate 1–3 thin PBL entries from the rolled seeds.

Use this compact card shape:

```text
主题入口：
孩子可能被什么吸进去？

可探索问题：
她能自己试什么？

可表达出口：
她可以画/讲/演/搭/拍/唱什么？

成人脚手架：
大人只做哪一个最小推动？

观察窗口：
主要观察哪个 PBL 维度？
```

Completion criterion: the output is an invitation, not a lesson plan.

## Script Usage

```bash
# Normal roll: 4 random categories, 1 seed from each
python3 scripts/roll-theme-seeds.py --count 4

# Roll 5 seeds
python3 scripts/roll-theme-seeds.py --count 5

# Deterministic roll for debugging
python3 scripts/roll-theme-seeds.py --count 4 --seed 42

# Restrict categories
python3 scripts/roll-theme-seeds.py --categories material place phenomenon role
```

## Guardrails

- Keep outputs suitable for 2–6 year-old children.
- Prefer safe household materials and ordinary family places.
- Keep hazards, shame, competition, and school-readiness pressure out of the activity.
- Keep the entry child-led unless the user asks for an adult-led experiment.
- If a seed looks unsafe in the current context, adapt the interpretation while keeping the roll. Example: “剪刀” becomes “大人剪、孩子贴/观察形状”.

## Failure Modes

1. **Hand-picked seeds.** Run the script before ideation.
2. **Rerolling away weirdness.** Weirdness is useful divergence.
3. **Lesson-plan drift.** Make a thin entry point and leave room for the child.
4. **Overfitting to recent logs.** The dice exists to inject fresh activation.
5. **Dead correctness.** Wonder beats curriculum polish here.

## Verification Checklist

- [ ] Script ran successfully.
- [ ] Seeds came from `theme-seeds.json`.
- [ ] No manual seed selection happened before generation.
- [ ] Output stayed child-safe and lightweight.
- [ ] Final activity entry used the actual rolled seeds.
