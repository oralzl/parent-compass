# Tech Tree DB Node View Pattern

Use this once the objective child-development tech tree has a SQLite database source of truth.

## Rule

Do not keep producing one-off per-batch HTML pages as the primary visualization. After the DB exists, visualization should be a reusable **DB-driven node view** that reads the current graph every time.

One-off Markdown can remain as a review/audit trace for a batch, but HTML should become a stable viewer unless the user explicitly asks for a throwaway artifact.

## Durable shape

- Source of truth: `data/child-development-tech-tree.db`
- API/view should read live DB tables: `nodes`, `edges`, `growth_batches`, `sources`, `node_sources`.
- Viewer should show whole-graph topology, not just the latest batch:
  - clusters
  - probabilistic edges / edge strength
  - frontier nodes
  - batch reveal over time
  - selected-node detail: check text, source granularity, forbidden labels
- Exportable preview should come from the same DB read path, e.g. a reusable GIF/poster export script, not hand-authored batch HTML.

## Good implementation pattern

In the PBL SO app:

```text
app/api/tech-tree/route.ts              # reads SQLite and returns graph JSON
components/TechTreeNodeView.tsx         # interactive animated canvas node view
app/tech-tree/page.tsx                  # route for the reusable view
scripts/export-tech-tree-node-view-gif.py # deterministic GIF/poster export from DB
public/tech-tree-node-view.gif          # generated preview artifact
```

## Verification

- `npm run typecheck`
- `npm run build`
- API returns counts matching SQLite.
- GIF/poster exists and has expected dimensions/frame count.
- Browser page loads the DB-driven viewer route.

## Pitfalls

- Do not treat generated HTML as the source of truth.
- Do not create a new batch-specific HTML every time the tree grows.
- Do not hardcode node data into the viewer; hardcode only visual constants and cluster labels.
- Do not let the visual imply scoring: edge strength is topology confidence, frontier is graph shape, not child ability.
