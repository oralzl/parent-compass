# Tech-tree external review / bridge reconstruction

Use this when a child-development tech-tree batch may have become internally self-consistent instead of externally grounded.

## Trigger

The user says the Bayesian review is “内卷”, lacks external-source input, or asks to review/rebuild missed middle parts.

## Review shape

1. Freeze normal growth. Do not extend frontier until the suspect batches are reviewed.
2. Audit DB by batch:
   - nodes/edges count;
   - active vs superseded;
   - source links by batch;
   - `source_granularity` text that sounds like internal narrative rather than external anchor;
   - frontier/dangling nodes and over-dense chains.
3. Search externally to saturation for the suspect developmental zone:
   - official milestones: CDC 3y/4y/5y or equivalent;
   - progression frameworks: Head Start ELOF / preschool SEL frameworks;
   - pediatric/child-development guidance: AAP/HealthyChildren or similar;
   - counter/guardrail material for common overclaims: mature empathy, independent self-regulation, stable cooperation, moral apology, personality traits.
4. Classify each suspect node/zone:
   - `confirm`: direction remains valid and checkable;
   - `bridge`: direction valid but a middle step is missing;
   - `supersede`: active node/edge should be retired;
   - `reject restore`: old plausible micro-nodes should stay superseded to avoid density regression.
5. Patch DB minimally:
   - bridge nodes should be observable action + context + response;
   - link bridge nodes to external sources through `node_sources`;
   - use probabilistic edges only;
   - save a `growth_batches` row with review posterior and rejected restores.
6. Update artifacts:
   - Markdown review artifact in wiki concepts;
   - DB snapshot JSON;
   - node-first protocol and wiki log;
   - DB-driven GIF/poster.
7. Verify:
   - DB counts;
   - new node source links;
   - no active edge points to non-active/superseded node;
   - `/api/tech-tree` and `/tech-tree` reflect the updated graph;
   - typecheck/build pass when the app changed or view generation is involved.

## Pattern from External Review 01

External review of earlier social-emotional batches did not require whole rollback. It found that the large-stride direction was mostly valid, but three bridges were missing:

- emotion regulation: `feeling/cause naming → small calming move`;
- peer play: `turn-taking rule → adult-supported turn/trade conflict solution`;
- pretend play: `three-beat solo/shared theme → accepting one peer role/plot offer`.

The important lesson: **rebuild missing bridges, not the whole vine**.
