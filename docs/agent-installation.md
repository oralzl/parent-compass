# Agent Installation

This project is agent-first. The MCP server writes local data; the web app is an audit view.

It can be used with common local agents such as Codex, Claude Code, OpenClaw, and Hermes. The target agent only needs stdio MCP support plus a way to read or install this repo's `.agents/skills/`.

## First Prompt

After cloning the repo, ask your agent:

```text
请使用这个项目里的 pbl-install-guide skill，帮我部署和连接 Parent Compass / 养育罗盘：https://github.com/oralzl/parent-compass
```

## MCP Server

Configure a stdio MCP server named `parent-compass` with this command:

```bash
cd '<repo-root>' && exec npx tsx scripts/mcp-server.ts
```

Replace `<repo-root>` with the absolute path to this repository.

## Generic MCP Config Shape

Different agents use different config files, but most need the same pieces:

```json
{
  "mcpServers": {
    "parent-compass": {
      "command": "npx",
      "args": ["tsx", "scripts/mcp-server.ts"],
      "cwd": "<repo-root>"
    }
  }
}
```

If the target agent does not support `cwd`, wrap the command in a shell:

```bash
cd '<repo-root>' && exec npx tsx scripts/mcp-server.ts
```

## Project Skills

Agents that support project skills should read `.agents/skills/` directly.

If your agent needs manual skill installation, copy these directories:

- `.agents/skills/pbl-install-guide`
- `.agents/skills/pbl-router`
- `.agents/skills/pbl-so-operations`
- `.agents/skills/pbl-projects`
- `.agents/skills/pbl-tech-tree`
- `.agents/skills/pbl-theme-dice`

Use `pbl-install-guide` for setup. Use `pbl-router` for PBL work after setup.

## Local Web Audit View

Start the web app:

```bash
npm run dev
```

Open the localhost URL printed by Next.js. The page is an audit view: it shows what agents have written through MCP.

An empty view is normal on first run. The app automatically creates a default active child, but raw logs, insights, and PBL projects appear only after an agent writes them.

## Verification

Run:

```bash
npm run setup
npm run typecheck
npm run verify
```

Then ask the target agent to call MCP tool `get_active_child`. A successful result means the local MCP path is connected.
