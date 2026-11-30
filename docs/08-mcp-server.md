# 08 — MCP server

## Purpose

The Model Context Protocol server gives coding agents safe, read-only access to ARENA LEAGUE domain knowledge and calculations. It is built with `@modelcontextprotocol/sdk` and is started from `package.json` with `npm run mcp:start`.

## Safety contract

The server is **read-only**:

- It exposes no arbitrary SQL tool.
- It exposes no write, update, delete, publish, or seed tools.
- Fixture generation is an in-memory calculation, never a database mutation.
- Standings calculation reads supplied or local synthetic match data only.
- Migration checks inspect files and report status; they do not apply migrations.
- Project-structure inspection returns file/module metadata only.

## Tools

| Tool | Purpose | Read-only behavior |
| --- | --- | --- |
| `list_tournaments` | List available tournaments from the selected data source | Returns summaries; no mutation |
| `generate_fixtures` | Run the pure fixture engine with supplied participants/options | Returns generated matches and warnings; writes nothing |
| `calculate_standings` | Calculate ranked standings from verified matches | Returns rows; writes nothing |
| `check_migrations` | Inspect expected versus present migration files | Reports presence/status; never applies SQL |
| `inspect_project_structure` | Describe modules, scripts, and relevant directories | Returns metadata; no file edits |

Tool names and schemas describe the implemented read-only interface in `mcp-server/src/tools.ts`.

## Usage

```bash
npm run mcp:start
npm run mcp:check
```

`npm run mcp:start` runs `tsx mcp-server/src/index.ts`. `npm run mcp:check` runs `tsx mcp-server/src/smoke.ts`. The referenced source files and `tsconfig.json` are present under `mcp-server/`.

## Agent workflow example

1. Agent calls `inspect_project_structure` to locate the fixture modules.
2. Agent calls `list_tournaments` to identify a synthetic tournament.
3. Agent calls `generate_fixtures` with a participant list and options.
4. Agent calls `calculate_standings` with verified synthetic results.
5. Agent reports findings; it cannot persist changes through MCP.

## Boundary with OpenCode and Claude

MCP is independent of editor-agent configuration but is intended to be registered in the canonical OpenCode V1 config. Installed OpenCode 1.19.5 requires the V1 shape with flat `mcp`; public V2 examples are not directly applicable. See [09-opencode-setup.md](09-opencode-setup.md). Generated Claude compatibility remains unverified because Claude Code CLI is not installed. See [10-claude-compatibility.md](10-claude-compatibility.md).

## Security considerations

- Never add a generic query tool to "make debugging easier"; that would break the read-only guarantee.
- Do not pass service-role credentials to the server.
- Treat returned paths and metadata as untrusted display content.
- Keep fixture and standings input validation strict through Zod and the existing engine validators.
- Any future write capability requires a separate, reviewed authorization design and documentation change.

## Verification status

`npm run mcp:check` was executed successfully with zero fixture warnings and all expected migrations present. Long-running `npm run mcp:start` was not used as a verification step; the MCP source is present and read-only by design.
