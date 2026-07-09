# Body & Senses foundation

Use when starting or reviewing the `body_senses` dimension in the child-development tech tree.

## Scope

`body_senses` is a child ability observation window for how the child enters the world through body, senses, movement, tools, body signals, self-care, and spatial/rhythmic action.

It is **not**:

- sensory-integration diagnosis / 感统失调 labeling;
- sport or fitness scoring;
- posture correction KPI;
- handwriting / fine-motor correctness scoring;
- ball/jump/seconds/meters drill tables;
- screen or desk tasks standing in for real body experience.

## Foundation pattern

A solid foundation can start around 20 nodes / 36 internal edges / 6 macro clusters:

1. `posture_balance_locomotion` — posture, balance, walking/running/jumping.
2. `body_planning_strength_safety` — crawling/climbing/crossing, force modulation, stop/dodge, obvious risk pause.
3. `fine_motor_tool_use` — two-hand coordination, fingertip grasp, mark/cut/fold/clay hand-eye, utensils/tools.
4. `sensory_material_response` — multisensory material contact and action adjustment to material properties.
5. `body_signal_self_care_regulation` — body sensation, expressing needs, self-care sequences, rest/quiet after activity.
6. `rhythm_spatial_body_expression` — rhythm/cue action sequences, body expression, body position in space.

## Evidence anchors

Prefer accessible official anchors:

- CDC movement/physical milestones from 6m, 9m, 1y, 18m, 2y, 3y, 4y, 5y.
- China MOE `3-6岁儿童学习与发展指南` health/action-development section.
- China MOE direct perception / hands-on operation / lived experience principle and science inquiry by senses/actions.

Guardrail: MOE includes numeric examples (seconds, meters, counts), but it explicitly warns not to over-require quantities or mechanically train. Do not turn those numbers into nodes.

## Bridge pattern

Connect `body_senses` to existing dimensions early so it does not become an isolated motor tree:

- `body_senses -> cognition_exploration`: multisensory material contact, action/property adjustment, two-hand manipulation, body spatial positioning.
- `body_senses -> language_symbols`: action songs/rhythm, body action as meaning, deictic/spatial language.
- `body_senses -> emotion/social`: body need expression, risk pause with social referencing, rest/quiet after active play.

## Audit and 5-6 boundary pattern

After the foundation, audit before growing upward. Known useful audit checks:

- Single-source nodes, especially body-signal, recovery, and expression nodes.
- Body-only roots/frontiers: frontier collapse into tool-use may mean missing safety/recovery bridges.
- Missing explicit bridges for body boundary/privacy touch, material/tool safety probing, and fatigue/overload downshift.

If those gaps exist, fix with small bridge nodes before adding older boundary nodes:

- `body boundary / private-touch refusal` — not fear training, not moralization.
- `material/tool safety probing` — slow down, test, or wait for adult explanation.
- `fatigue/overload downshift` — ask to pause, drink, leave, rest, or reduce intensity.

A 5-6y boundary can then add broad nodes around complex balance, safe climbing route choice, repeated jump/cross/landing organization, anticipatory dodging, sustained activity pacing/rest, clothing adjustment by temperature/context, tool-material making, everyday tool choice, multisensory material comparison, body route/obstacle planning, others' safety boundary during movement/tool use, and rhythm/movement expression. Keep all numeric MOE examples compressed into qualitative action organization.

## High-quality gap resolution pattern

If the user asks for “还有什么不自信 / 高质量解决”, do not add more motor skills. Fix the remaining bearing points:

- interoception: add everyday internal body-signal differentiation (hunger, thirst, toilet, sleepiness, pain, hot/cold, nausea, breathlessness) and source it from MOE self-care plus child interoception literature;
- sensory modulation without diagnosis: add light/sound/crowd stimulation modulation, tactile material preference/boundary expression, and vestibular/proprioceptive activity downshifting; forbid 感统失调/防御/寻求 labels;
- parent/environment scaffold: if `parent_environment_response` is empty, start a minimal bridge with body-boundary language + trusted-adult channel, accepting body signals and allowing downshift, and real safe body/material environment;
- source triangulation: AAP body autonomy and CDC child sexual abuse for body boundary; AAP preschool physical skills for 5–6 movement nodes; record ELOF access failures as access-risk only.

Completion criterion: body-only view has all nodes sourced, no invalid edges, `/tech-tree/body-senses` returns the expected internal node/edge counts, `parent_environment_response` has route/label/export support if started, and any 5-6 boundary growth explicitly rejects counts/meters/seconds/skill-score drift.