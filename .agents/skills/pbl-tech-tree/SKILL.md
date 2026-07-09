---
name: pbl-tech-tree
description: "PBL tech tree: maintain, audit, visualize, or grow the objective child-development graph with DB-first writes and evidence ledgers."
---

# PBL Tech Tree

## Overview

This skill owns the **objective vocabulary layer**: the child-development tech tree stored in `child-development-tech-tree.db`. It is for maintaining and growing the graph, not for recording one child’s biography.

The graph is a map of observable developmental capabilities and environment scaffolds. Dimensions are observation windows, not scores, stages, or KPIs.

## When to Use

Use this when the user asks for:

- 科技树 / development graph / ability map / ZPD map;
- growing nodes or dimensions;
- auditing whether the graph is too dense, under-sourced, fragmented, or stale;
- visualizing the tree or updating DB-driven views;
- reviewing bridge nodes, later-age boundaries, or external evidence.

Route away from this skill for:

- child-specific memory or parenting interpretation;
- PBL project creation / records → use `pbl-projects`;
- MCP database resets/imports → use `pbl-so-operations`;
- random activity seeds → use `pbl-theme-dice`.

Completion criterion: the request is handled as objective graph work, or routed away if it is personal/project/system work.

## Source of Truth

Primary DB:

```text
data/child-development-tech-tree.db
```

Project app / views:

```text
the current PBL SO project root
/api/tech-tree
/tech-tree
/tech-tree/[dimension]
```

Current schema facts:

- live dimension is stored in `nodes.domain`, not old `nodes.dimension`;
- source links are `node_sources` + `sources`, not old `evidence_sources`;
- snapshot active counts live under `snapshot.counts.active_*`;
- run `scripts/verify-tech-tree-db.py` after DB/snapshot work when available.

Completion criterion: writes target the DB as source of truth, not a one-off artifact.

## Growth Workflow

1. Use a Bayesian research workflow before analysis/growth. If a `bayesian-research` skill is available, load it; otherwise make the evidence ledger explicit in this workflow.
2. Inspect the whole topology:
   - DB totals;
   - dimension/domain distribution;
   - cluster distribution;
   - roots, frontiers, dangling nodes;
   - overgrown vines and thin branches;
   - last batches and source quality.
3. Refresh external evidence when age anchors, framework boundaries, or major new dimensions are involved. Prefer accessible official/grounded sources such as CDC, Head Start/ELOF, AAP/HealthyChildren, EYFS, China 3–6 Guidelines, or equivalent.
4. Grow by **balanced adjacent expansion**:
   - choose candidates across the graph, not only newest frontier;
   - keep nodes checkable: observable action + context + response;
   - keep layers as cluster views, never scores/stages.
5. Write a Bayesian ledger for candidates:
   - prior;
   - evidence;
   - counter-evidence / risk;
   - posterior: include, reject, defer;
   - stop reason.
6. Include useful rejections. Rejections prevent plausible-looking vines.
7. Write DB changes, then verify and update views/snapshots only after counts are recomputed.

Completion criterion: new/changed nodes are externally anchored, checkable, non-KPI, and verified in the DB.

## Dimension Foundation Rules

When starting or auditing a dimension, read `references/dimension-foundation-rules.md` before growing upward.

Completion criterion: the target dimension has roots, bridges, and guardrails before frontier expansion.

## Visual / App Workflow

After DB writes:

1. Update reusable DB-driven views, not per-batch one-off HTML.
2. For dimension views, update all route/label/export touchpoints together:
   - `app/api/tech-tree/route.ts`
   - `app/tech-tree/[dimension]/page.tsx`
   - `components/TechTreeNodeView.tsx`
   - `scripts/export-tech-tree-node-view-gif.py`
3. For Civilization-style/readable views, keep DB relationships unchanged and add a read-only projection layout.
4. Export/update GIF previews when requested or when visual verification is part of the deliverable.
5. Verify API/build/view output against fresh counts.

Completion criterion: the reusable app view reflects the DB and no stale one-off artifact is presented as source of truth.

## External Review / Bridge Reconstruction

Use review mode when the user suspects prior growth became internally self-consistent, under-sourced, too dense, or missing middle steps.

1. Identify suspect batches: stale sources, stride-policy changes, later consolidations, internal-looking source granularity.
2. Contact external evidence again before DB changes.
3. Classify each zone:
   - `confirm` — keep active;
   - `bridge` — add the smallest externally anchored middle node;
   - `supersede` — retire active node/edge;
   - `reject restore` — do not re-enable plausible but over-dense old nodes.
4. Prefer bridge reconstruction over wholesale rollback.
5. Save a review batch/artifact, regenerate relevant views, verify active edge integrity.

Completion criterion: the user can see what was confirmed, bridged, superseded, or rejected, and what evidence changed the posterior.

## Failure Modes

1. **Newest-frontier momentum.** Inspect the whole graph first.
2. **Internal Bayesian cosplay.** External evidence is mandatory for age/framework claims.
3. **KPI drift.** Nodes must be observable without ranking the child.
4. **Personal-context drift.** This graph is objective vocabulary; child-specific flags/evidence live elsewhere.
5. **Trusting old counts.** Recompute after every DB write, export, and snapshot.
6. **One-off visual artifacts.** Update reusable DB-driven views.

## Verification Checklist

- [ ] Bayesian research workflow used for analysis/growth
- [ ] Topology inspected before growth
- [ ] External evidence refreshed when needed
- [ ] Bayesian ledger includes rejection/defer decisions
- [ ] DB writes verified by fresh counts
- [ ] Active edges point to active nodes
- [ ] API/view/export checked when touched
