# Cognition & Exploration Tech-Tree Growth Notes

Use this when growing the `cognition_exploration` dimension of the objective child-development tech tree.

## Boundary

This dimension observes how a child turns the world into usable evidence:

```text
explore → notice cause/effect → remember/transfer → try strategies → observe/compare/classify → ask → test → record → revise/share
```

Do **not** turn it into math ability, IQ, attention-span, worksheet readiness, school-prep, or correct-answer scoring.

## Foundation shape

Good foundation clusters:

- `exploration_active_sensing` — multisensory exploration, repeated action, object manipulation, multiple uses of materials.
- `cause_effect_prediction` — obvious cause/effect and simple next-event prediction.
- `memory_routine_search` — object/person stability, familiar routine expectation, transfer of prior experience.
- `problem_strategy_planning` — multiple strategies, simple tools, planning from previous experience.
- `observation_comparison_classification` — salient attributes, similarities/differences, simple classification, before-after changes.
- `inquiry_evidence_representation` — investigable questions, guess/test, records, structure-function noticing, sharing findings.

## 5–6 year boundary shape

The 5–6y boundary should be a longer inquiry loop, not a Grade-1 academic layer:

```text
question → simple plan → tools/materials → data/record → compare with prediction → revise explanation → new question / communicate conclusion
```

Good boundary nodes include adult-supported investigation plans, simple tool use, symbolic/numeric/chart records, result-vs-prediction comparison, evidence-based explanation revision, new testable questions, multi-attribute sorting, life-context measurement/comparison, spatial/shape reasoning in construction/routes, structure-function/condition inference, cycles/patterns, and cooperative synthesis/sharing.

## External anchors that worked

- CDC 2y/3y/4y/5y cognitive milestones: use as concrete milestone anchors and later boundary signals, not as scoring ladders.
- Head Start ELOF Cognition PDF: strong source for exploration/discovery, memory, reasoning/problem-solving, symbolic representation/play, and by-60-month P-SCI4/5/6 inquiry loop.
- 中国教育部《3-6岁儿童学习与发展指南》科学领域: strong local anchor for 5–6y inquiry, verification, symbolic records, collaboration, structure-function reasoning, physical phenomena, and cycles. Also contains explicit anti-schoolification guidance.

## Rejections to record in the Bayesian ledger

- Formal controlled-variable science experiment standards.
- Counting/writing/addition/subtraction ladders.
- Attention-duration score.
- IQ/smart/logical labels.
- Worksheets, readiness, correct-answer rate, or early primary-school standards.
- “Independent researcher” framing; preserve adult support and shared materials.

## Verification pitfall

If an existing dev server returns a `.next-dev` 500 such as missing `.next-dev/server/pages/_document.js`, do not treat the page as failed. Verify the build and DB-driven route by starting a production server from the fresh build on another port, e.g. `NEXT_DIST_DIR=.next-build next start --hostname 127.0.0.1 --port 3001`, then test `/api/tech-tree?dimension=cognition-exploration` and `/tech-tree/cognition-exploration`. Stop the temporary server afterward.
