# Tech Tree DB-first Growth Pattern

Use this when continuing the objective child-development tech tree after the database has become the source of truth.

## Trigger

The user says “继续生长”, “再长一批节点”, “更新科技树”, or asks to extend the child-development ability graph / ZPD tech tree.

## Source of truth

- Structural truth: `data/child-development-tech-tree.db`
- Review/export artifacts:
  - batch audit trace can live in `growth_batches.notes` and/or Markdown when needed;
  - reusable viewer: `/api/tech-tree` + `/tech-tree` in the current PBL SO project root;
  - animated preview: `public/tech-tree-node-view.gif` from `scripts/export-tech-tree-node-view-gif.py`;
  - optional JSON snapshot: `~/wiki/personal-wiki/resources/child-development-tech-tree-db-snapshot.json`.

Never write Markdown first and “sync DB later”. That reverses the model. Do not create per-batch one-off HTML unless explicitly requested.

## Required stance

- Objective graph only: no individual child observations in `nodes`.
- Nodes are checkable: observable action + context + response.
- Edges are probabilistic topology, not hard unlocks or child ability scores.
- Layers are cluster views, not stages, grades, or main sequence.
- Older-age anchors such as CDC 4y are **later boundaries**, not current-child expectations.
- Balanced growth beats newest-frontier momentum.

## Workflow

1. Load `bayesian-research` and inspect the whole DB:
   - tables/schema if needed;
   - counts for nodes/edges/sources/batches;
   - cluster distribution;
   - active frontier/dangling nodes;
   - previous batch nodes and outgoing edges.
2. Refresh external evidence when age level or next-range growth matters:
   - read current milestone/framework pages rather than relying only on stored sources;
   - minimum anchors: CDC 3y/4y/5y as relevant, plus Head Start/ELOF or AAP/HealthyChildren when accessible;
   - record which external source changed or constrained the posterior.
3. Decide global balance before picking nodes:
   - thin clusters;
   - overgrown branches / vines;
   - old dangling foundational nodes;
   - branches that need cross-links rather than depth.
3. Select candidates across the whole graph, not only the last frontier.
4. Write a compact Bayesian ledger for every included and important rejected candidate:

```text
candidate:
decision: include / reject / defer
prior:
evidence:
counter_evidence / risk:
posterior:
stop_reason:
```

5. Insert/update DB in this order:
   - `growth_batches`
   - `nodes`
   - `node_sources`
   - `edges`
6. Allowed edge types:
   - `prerequisite_soft`
   - `strengthens`
   - `later_supports`
   - `context_link`
   - `sibling`
7. After DB writes, update reusable artifacts:
   - full JSON snapshot from all DB tables when needed;
   - batch audit ledger in `growth_batches.notes` and/or Markdown only if a human review trace is useful;
   - reusable DB-driven node view + GIF/poster, not per-batch HTML.
8. Update supporting wiki pages when counts/scope change:
   - `child-development-tech-tree-node-first-protocol.md` counts and completed batch list;
   - `child-development-tech-tree-database.md` counts/import scope;
   - `log.md`.
9. Verify before reporting:
   - SQLite counts and new batch nodes/edges;
   - `/api/tech-tree` returns counts matching SQLite;
   - `/tech-tree` builds/serves;
   - GIF/poster exists and has expected dimensions/frame count.

## Batch pattern learned

Good later batches do **not** blindly extend all current dangling nodes. They may add nodes from older thin clusters if the topology is imbalanced.

Example balanced batches:

- Batch 05 added `ATT1`, `REG3`, `EM5`, `PP4`, `REQ5`, `PLAY4`, explicitly rejecting mature cooperation and task-recap KPI candidates.
- Batch 06 added `SR4`, `REG4`, `EM6`, `PP5`, `REQ6`, `PLAY5`, while rejecting mature cooperation and full narrative because those were too large or belonged to another window.
- Batch 07 switched from per-batch HTML to DB-driven visualization: audit ledger went into `growth_batches.notes`, DB/snapshot/node-view GIF were updated, and rejected `SAFE2`, `RULE2`, `TEAM1` for safety-score/rule-moralizing/teamwork-KPI drift.
- Batch 08 continued DB-first growth with no one-off HTML, adding `SR6`, `REG6`, `REG7`, `PP7`, `REQ8`, `PLAY7`; it deliberately added two `emotion_regulation_strategy` nodes because that cluster was still thin, while rejecting waiting-time KPI, rule-explaining moralization, and full-story narrative drift.
- Batch 09 corrected over-density after the user noted the child is older and progress amplitude can be larger: use fewer, broader sequence-level nodes (`SR7`, `REG8`, `PP8`, `REQ9`, `PLAY8`) and fewer edges (15), rather than another 6-micro-node / 24-edge batch.
- Consolidation 01 reviewed existing nodes and merged over-similar recent microchains by marking old rows `superseded` (not deleting) and preserving provenance via `artifact_path=merged_into:<id>`: `SR5+SR6→SR7`, `REG5+REG6+REG7→REG8`, `EM5+EM6+EM7→EM8`, `PP6+PP7→PP8`, `REQ7+REQ8→REQ9`, `PLAY6+PLAY7→PLAY8`. After larger-stride growth, periodically consolidate; otherwise the graph becomes a checklist with a nicer coat.
- Batch 11 resumed growth after consolidation with five broader context/sequence nodes (`SR8`, `REG9`, `EM9`, `PP9`, `REQ10`) and 15 sparse edges, while deferring `PLAY9` to avoid immediately re-densifying a just-consolidated branch.
- Batch 12 fixed an evidence-quality problem: before estimating age or growing into the next range, refresh external web evidence instead of relying on the DB/agent's own Bayesian chain. It added current CDC 5y and AAP HealthyChildren preschool-social sources, then grew five 4.5–5y boundary nodes (`SR9`, `REG10`, `EM10`, `PP10`, `PLAY9`).

This is the desired rhythm: inspect whole graph → refresh external evidence when age/range is at stake → choose stride width → make Bayesian ledger visible → add either adjacent micro-nodes or broader sequence nodes depending on age/progress amplitude → periodically merge over-similar microchains → after consolidation, resume with fewer sparse sequence nodes → reject seductive KPI/label/drift nodes → write DB first → update reusable node view/GIF → stop.

## Verification fallback

If browser MCP tools time out, do not conclude the view is unverified. Use API/build/static asset verification:

```bash
curl -sS http://127.0.0.1:3000/api/tech-tree -o /tmp/tech-tree-api.json
python3 - <<'PY'
import json
j = json.load(open('/tmp/tech-tree-api.json'))
assert j['counts']['nodes'] == EXPECTED_NODES
assert j['counts']['edges'] == EXPECTED_EDGES
print('api verification: PASS', j['counts'])
PY

npm run typecheck && npm run build
python3 scripts/export-tech-tree-node-view-gif.py
```

Report the fallback honestly: “browser MCP timed out; API/build/GIF verification passed.”

## Pitfalls

- Do not mix the objective graph into `pbl-so.sqlite` child logs.
- Do not add one child's personal observations to objective nodes.
- Do not use “点亮/未点亮” or ability scores.
- Do not create a new Layer just because a batch feels like a next stage.
- Do not omit rejected candidates; they are part of the Bayesian ledger.
- Do not let a branch become a vine and impersonate the whole tree.
