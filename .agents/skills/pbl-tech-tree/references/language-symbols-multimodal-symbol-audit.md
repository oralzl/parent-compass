# Language-symbols multimodal symbol audit

Use when the `language_symbols` tree feels too verbal/book/English-heavy, or the user asks whether “符号表达整体” still has weak spots.

## Audit stance

This is a **bridge-tightening audit**, not ordinary frontier growth. Prefer adding a few edges or bridge nodes over expanding a new ladder.

Target gaps:

- non-verbal symbol expression: drawing, marks, stickers, blocks, object arrangement, routes;
- pretend-play bridge: object-as-symbol, prop-as-role, pretend scene → language/story;
- body/action/sound expression: action songs, gestures, facial expression, sound effects, rhythm;
- modern media symbols: photos, video, audio messages, icons, device feedback;
- implicit multimodal decoding: image + tone + gesture + context → unstated meaning.

## Procedure

1. Inspect `language_symbols` only: clusters, roots, frontiers, and degrees for `LS_MM_*`, `sound_rhythm_expression`, `book_picture_symbol_use`, and `conversation_question_narrative` nodes.
2. If a new multimodal node has zero same-dimension indegree, fix the bridge first. Example: connect object/function use or mark/picture use into block/object arrangement nodes.
3. Bridge sound/rhythm to multimodal expression when appropriate:
   - action-song / gesture / sound imitation → body/action/sound expression;
   - familiar songs/rhymes → cross-modal translation.
4. Treat photos/video/audio/icons as **co-used communicative symbols**, not as media skill. Link them to event retell, story/content questions, or cross-modal expression only with guardrails.
5. Add cross-domain links from pretend play sparingly. Use context links from social-emotional pretend-play nodes into language-symbols nodes; do not duplicate the whole pretend-play tree inside `language_symbols`.
6. Stop when the topology is connected enough. Do not keep adding nodes because the space is interesting.

## Good node/edge shape

Good nodes are observable as “child uses X as a meaning carrier in context,” not “child performs X well.”

Examples:

- `用画、涂写、贴纸或摆放表示一个意思`
- `用积木、小物件或路线摆出场景`
- `用身体动作、表情或声音表演一个意思`
- `把照片、视频、语音或图标当作可交流线索`
- `在语言、图画、动作和假装之间转换同一个意思`

Useful bridge edges:

- functional object use → object arrangement / pretend prop use;
- picture/object pointing → drawing or marks as referential symbols;
- action-song imitation → body/action expression;
- familiar songs/rhymes → cross-modal translation;
- media symbol co-use → event retell / content question / cross-modal expression.

## Guardrails

Reject:

- drawing quality, construction complexity, singing performance, handwriting correctness;
- formal reading, pinyin, phonics, spelling, or vocabulary-count ladders;
- screen literacy levels, app-operation fluency, or “more screen time = better”; 
- moving all pretend play into the language tree.

Keep the frame: **symbol as meaning carrier**, not skill performance.

## Verification

After DB edits:

- language node/edge counts;
- roots/frontiers and degree of new `LS_MM_*` nodes;
- active edge integrity: no active edge points to missing/inactive nodes;
- regenerate language-symbols GIF/poster;
- hit `/api/tech-tree?dimension=language-symbols` and confirm counts.
