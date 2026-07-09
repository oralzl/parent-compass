---
name: pbl-projects
description: "PBL projects: create, inspect, record, or update concrete micro-projects with plans, record schemas, evidence links, and status."
---

# PBL Projects

## Overview

This skill owns concrete PBL micro-project operations: plans, record schemas, session records, linked evidence, and project status.

A project is an invitation to observe and explore. Records preserve what happened and what became possible; scores and grades stay out of the schema.

## When to Use

Use this when the user asks to:

- create a PBL project / 微项目 / 项目实例;
- inspect existing projects;
- submit or append a project record;
- design a safe record schema;
- link insights or raw logs to a project;
- change project status.

Route away from this skill for:

- objective tech-tree growth → use `pbl-tech-tree`;
- DB reset/import/MCP wiring → use `pbl-so-operations`;
- pure random inspiration → use `pbl-theme-dice` first, then this only if the user wants a durable project.

Completion criterion: the task is handled as a durable project operation or routed to the narrower PBL skill.

## MCP Tools

Prefer filesystem-backed MCP tools over ad-hoc files:

- `create_pbl_project`
- `list_pbl_projects`
- `get_pbl_project`
- `append_pbl_record`
- `link_pbl_insight`
- `update_pbl_project_status`
- `upsert_pbl_opportunity_by_source_signature` when turning existing insights into opportunities

Completion criterion: durable project state is created/read through MCP, not invented in chat.

## Create Project Workflow

1. Clarify only if the missing detail changes the artifact: title/theme, source evidence, status, or child/system scope.
2. Write `plan_markdown` as the project source of truth:
   - why this now;
   - possible entry scene;
   - child-led exploration space;
   - adult's minimum scaffold;
   - safe materials / risks;
   - observation windows.
3. Design `record_schema` as observation, not scoring:
   - use text/textarea/select/multiselect/date/image/file;
   - avoid completion rate, obedience, speed, correctness, attention duration, or adult satisfaction scores;
   - keep required fields few.
4. Keep tags sparse and human-readable: usually 4–7 tags.
5. Create via `create_pbl_project`.
6. Verify with `get_pbl_project(include_plan=true, include_records=recent, include_raw_logs=true, include_insights=true)`.

Completion criterion: the project has a durable plan, safe record schema, and verified MCP output.

## Append Record Workflow

1. Inspect the project schema with `get_pbl_project(include_plan=true, include_records=recent)`.
2. Convert the user's observation into schema answers without adding unobserved claims.
3. Preserve quotes, sensory details, adult scaffolds, child agency, and uncertainty.
4. Submit through `append_pbl_record`; it also creates/links a raw log.
5. Verify recent records and linked raw log.

Completion criterion: the record is stored, linked, and faithful to the observed session.

## Opportunity Workflow

Use when the user wants a project idea from existing insights.

1. Read source insights.
2. Create or upsert with `upsert_pbl_opportunity_by_source_signature` to avoid duplicate opportunity spam.
3. Keep opportunity shape small:
   - title;
   - why now;
   - suggested next step;
   - materials;
   - risk/caution.
4. Only create a full project if the user wants to activate the opportunity.

Completion criterion: opportunity is deduplicated and linked to source insight IDs.

## Failure Modes

1. **Lesson-plan drift.** Start from child action, not adult syllabus.
2. **KPI schema.** Records observe; they do not score.
3. **Premature completion.** Read back created/updated project state.
4. **Tag sprawl.** Browseable beats taxonomic perfection.
5. **Thin evidence.** Use a seed, observation, insight, or explicit user intent.

## Verification Checklist

- [ ] Used MCP project tools
- [ ] Plan is durable in `plan_markdown`
- [ ] Schema is observational and low-pressure
- [ ] Source logs/insights linked when relevant
- [ ] Post-write `get_pbl_project` verified state
