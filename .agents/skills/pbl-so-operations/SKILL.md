---
name: pbl-so-operations
description: "PBL operations: inspect, verify, reset, import, or wire the local MCP/database layer. Use before project/tree/theme work when storage is broken."
---

# PBL SO Operations

## Boundary

This is the **plumbing** layer for storage, MCP tools, imports, resets, and agent sharing. Personal context belongs in memory systems and PBL database records.

## When to Use

Use this for:

- inspecting database state and MCP health;
- reset, reseed, import, rewrite, or provenance repair;
- soft-delete / undelete style cleanup;
- sharing the same PBL SO database with another local agent/profile;
- diagnosing schema/tool mismatches.

Route away from this skill for:

- objective development-tech-tree growth → use `pbl-tech-tree`;
- concrete PBL micro-projects → use `pbl-projects`;
- random activity inspiration → use `pbl-theme-dice`;
- child-specific long-term framing → memory/wiki/database.

Completion criterion: the request is routed to the narrowest PBL skill, or this skill completes the system operation with verification.

## Core Boundaries

- `pbl-so.sqlite` stores personal PBL records and operational state.
- `child-development-tech-tree.db` stores the objective vocabulary graph. Touch it through `pbl-tech-tree`, not here.
- Skills encode workflows; memory/database records hold a child's identity or biography.
- Destructive work is soft-delete unless physical deletion is explicitly requested and verified.
- Imported material must preserve provenance: source system, source id/file, import batch, marker, date, and any uncertainty.

## Inspect / Verify

1. Inspect current state with MCP helpers when available:
   - `inspect_database`
   - `list_children`
   - `list_raw_logs(limit=500)` when storage contents matter
   - `list_insights`
   - `list_pbl_opportunities`
   - `list_pbl_projects` when filesystem-backed projects may be involved
2. If MCP helpers fail, inspect the backing files directly only enough to diagnose the mismatch.
3. Report counts, active child state, duplicate import markers, and obvious broken links.

Completion criterion: live tool output identifies whether the system is healthy, stale, duplicated, or missing expected data.

## Reset / Cleanup

1. Inspect before deletion.
2. Clarify destructive scope if ambiguous: records only, insights/opportunities, projects, child profiles, or physical files.
3. Soft-delete in dependency-safe order:
   - project records / raw logs
   - insights
   - opportunities
   - projects
   - child profiles last, only when explicitly included
4. Recreate only generic required records the user asked for; do not reseed child biography from skill text.
5. Verify with `inspect_database` and targeted list calls.

Completion criterion: database counts and remaining entities match the requested scope, backed by post-operation tool output.

## Import / Provenance Repair

1. Preserve source identity: `source_system`, `source_file`, `source_memory_id`, `source_anchor`, `source_sha256`, dates, import batch, and marker when available.
2. Separate observed records from derived principles or summaries.
3. Use stable import markers for idempotency.
4. If a synthesized record merges multiple scenes, split it or label it as reference material; do not pretend synthesis is a dated observation.
5. Verify duplicate markers and sample imported records.

Completion criterion: imported records are traceable, idempotent, and do not blur observation with interpretation.

## Agent / MCP Sharing

Use when another local agent, profile, or chat should access the same PBL SO system.

1. Add the same `pbl-so` MCP server config to the target agent/profile, pointing at the shared project, e.g.:

```bash
cd '<repo-root>' && exec npx tsx scripts/mcp-server.ts
```

2. Install/copy only the needed PBL skills into the target agent/profile: usually `pbl-router`, `pbl-so-operations`, `pbl-projects`, and maybe `pbl-theme-dice` / `pbl-tech-tree`.
3. Verify from that agent/profile using its native MCP and skill listing commands:
   - the `pbl-so` MCP server is registered;
   - the server can start and answer a test call;
   - the PBL skills are discoverable;
   - `inspect_database` confirms the intended shared database.
4. Reload MCP/skills or restart the target agent session according to that agent's normal workflow.

Completion criterion: the target agent/profile can call PBL SO tools and sees the intended shared database.

## Failure Modes

1. **Memory drift.** Store personal facts in memory/wiki/database, not skill prose.
2. **Junk drawer.** Route graph growth to `pbl-tech-tree` and projects to `pbl-projects`.
3. **Premature completion.** Inspect after every write/delete before reporting success.
4. **Provenance debt.** Records without source identity are incomplete imports.

## Verification Checklist

- [ ] Correct PBL sub-skill chosen
- [ ] Pre-operation state inspected when changing data
- [ ] Destructive scope explicit
- [ ] Provenance preserved for imports
- [ ] Post-operation state verified with live tool output
