---
name: pbl-install-guide
description: "PBL install guide: set up this repo for a local agent by checking runtime, preparing the offline app, wiring MCP, installing project skills, and verifying the audit view."
---

# PBL Install Guide

## Boundary

This skill owns first-run setup for an agent-first local PBL SO installation. It gets the repository, MCP server, project skills, and audit view to a verified baseline.

When setup is complete, route PBL work to `pbl-router`.

## Install Workflow

1. Confirm the repo root.
   - Check that `package.json`, `scripts/mcp-server.ts`, `.agents/skills/pbl-router/SKILL.md`, and `data/child-development-tech-tree.db` exist.
   - Completion criterion: the agent can name the repo root and each required file is present.

2. Check runtime prerequisites.
   - Run `node --version`, `npm --version`, and `python3 --version`.
   - If dependencies are missing, tell the user which runtime is missing and stop before editing files.
   - Completion criterion: Node, npm, and python3 are callable.

3. Install dependencies and prepare local state.
   - Run `npm install` when `node_modules/` is missing or `package-lock.json` is newer than `node_modules/`.
   - Run `npm run setup`.
   - Completion criterion: setup prints database path, active child, token auth state, and next commands.

4. Verify the web audit view.
   - Start `npm run dev` on localhost; if the default port is busy, use the port printed by Next.js.
   - Check `GET /api/children` returns 200 and includes an active child.
   - Open the web URL or report it to the user.
   - Completion criterion: the audit view responds and the API returns the active child.

5. Wire the MCP server into the target agent.
   - Use this command as the stdio server:

```bash
cd '<repo-root>' && exec npx tsx scripts/mcp-server.ts
```

   - Use the target agent's native MCP config format. See `docs/agent-installation.md` for config shapes.
   - Completion criterion: the target agent can call `get_active_child`.

6. Install project skills into the target agent.
   - Prefer project-level discovery from `.agents/skills/`.
   - If the target agent cannot discover project skills, copy these skill directories into its local skill path:
     - `pbl-install-guide`
     - `pbl-router`
     - `pbl-so-operations`
     - `pbl-projects`
     - `pbl-tech-tree`
     - `pbl-theme-dice`
   - Completion criterion: the target agent can find `pbl-router`.

7. Hand off to PBL work.
   - Explain that the web app is an audit view, not the primary writing surface.
   - Tell the user to ask their agent to use `pbl-router` for raw logs, insights, PBL projects, tech-tree work, or theme dice.
   - Completion criterion: the user has the web URL, MCP status, and the next prompt to use with their agent.

## Verification Checklist

- [ ] Repo root confirmed
- [ ] Runtime prerequisites present
- [ ] `npm run setup` succeeded
- [ ] Web audit view responds
- [ ] `/api/children` returns active child
- [ ] MCP `get_active_child` works
- [ ] `pbl-router` is discoverable
- [ ] User knows to start PBL work through `pbl-router`
