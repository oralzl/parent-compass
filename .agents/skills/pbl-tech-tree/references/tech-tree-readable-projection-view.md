# Tech-tree readable projection view

Use when the user asks for a more readable / Civilization-style / foundation-to-advanced view of the child-development tech-tree.

## Principle

Do **not** rewrite the DB graph to make it pretty. Add a read-only projection view:

```text
same nodes + same edges -> alternate front-end layout
```

The DB remains source of truth; layout is presentation only.

## Pattern

Add a second layout mode beside the existing force/nebula graph:

- `星云图`: force-directed relation-density view.
- `阅读树`: left-to-right tiered projection for reading paths.

The reading tree should:

1. Fetch the same `/api/tech-tree` or `/api/tech-tree?dimension=...` payload.
2. Build a node id set and use only visible active edges from that payload.
3. Compute a topological-ish rank from directed edges.
4. Preserve cycles/back-bridges by using a fallback rank instead of deleting or reversing edges.
5. Normalize ranks against the actual min/max rank, not against zero, because cyclic graphs may leave many nodes in fallback rank buckets.
6. Render nodes as card-like rectangles, not tiny circles.
7. Render edges as elbow arrows for readability.
8. Keep node click/hover detail behavior identical to the force view.

## Pitfalls found in real implementation

- **Batch reveal can hide the entire reading tree.** If `autoPlay` loops `batchLimit` back to 0, a dimension whose nodes start at later batches looks empty. Default to full graph for reading; make growth playback opt-in.
- **Cycles make pure topo sort misleading.** Parent/environment response has back-bridges and internal loops. Do not assume all nodes are processed by Kahn sort. Use fallback ranks and normalize to actual rank range.
- **Dark cards can look invisible on the dark canvas.** Reading mode needs high-contrast card fill, visible stroke, and text weight; otherwise screenshot/vision QA may report an empty tree even when guide columns render.
- **Wide reading trees need scroll, not compression.** Let the canvas keep intrinsic width/height and make the shell scrollable; do not scale a 10-column reading tree into a narrow viewport.
- **Arrowheads can land offscreen in wide tier layouts.** Draw a small local arrow marker near the source card as well as the terminal arrowhead, so visual QA can confirm direction even when the target node is outside the current viewport.
- **Visual verification is required.** Typecheck/build only prove the code compiles. Start a production server on an alternate port, click `阅读树`, and inspect whether node cards and arrows are visible.

## Completion checks

```text
npm run typecheck
npm run build
/api/tech-tree returns expected counts
/api/tech-tree?dimension=<slug> returns expected counts
/tech-tree/<slug> loads
Click 阅读树 -> cards + left-to-right tiers + arrows visible
Kill temporary server
```

If tool iteration limits interrupt after code changes, report exactly which checks passed and label visual verification as pending rather than claiming the mode is fully proven.