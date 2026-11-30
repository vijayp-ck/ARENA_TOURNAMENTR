# 09 — OpenCode setup

## Installed version

This environment has OpenCode **1.19.5** installed. Verify locally with:

```bash
opencode --version
```

## V1 configuration requirement

Installed OpenCode 1.19.5 uses the **V1 config shape**. Public OpenCode documentation currently shows a **V2 shape**, so copying public examples verbatim is incorrect here.

The V1 shape is identified by top-level configuration sections:

| V1 section | Purpose |
| --- | --- |
| `agent` | Agent definitions and behavior |
| `plugin` | Plugin registration |
| `permission` | Permission rules |
| `mcp` | Flat MCP server mapping |

Conceptual shape only; use the canonical config already present in the working checkout rather than this sketch:

```jsonc
{
  "agent": { "...": "..." },
  "plugin": ["..."],
  "permission": { "...": "..." },
  "mcp": {
    "arena-league": { "...": "..." }
  }
}
```

Public V2 examples present the MCP configuration in a nested/multi-server form associated with newer config semantics. Do not migrate this repository to that shape merely because documentation shows it; the installed CLI/version is authoritative.

## Canonical source

- `.opencode/` is the canonical configuration source for this project.
- `scripts/automation/sync-agents.ts` generates Claude compatibility artifacts from that source.
- `npm run sync:agents` runs the generator.
- Generated `.claude/` files are outputs, not a second source of truth.
- Do not hand-edit generated files to fix behavior; fix the canonical OpenCode config and regenerate.

The `.opencode/` directory contains the canonical config, agents, commands, skills, and plugin. `opencode debug config` was run against this repository; after config changes, quit and restart OpenCode before expecting a running session to use them.

## Registering the ARENA LEAGUE MCP server

Start and smoke-check the MCP server with:

```bash
npm run mcp:start
npm run mcp:check
```

In V1, registration belongs in the flat `mcp` section of the canonical config. The server should be configured as a local process launched through the declared npm script, not as arbitrary shell access to project data. See [08-mcp-server.md](08-mcp-server.md).

## Recommended workflow

1. Confirm `opencode --version` reports the V1-era 1.19.5 installation.
2. Read the existing canonical config before editing.
3. Make minimal V1-compatible changes.
4. Run `npm run sync:agents` if agent compatibility artifacts are affected.
5. Run `npm run mcp:check` when MCP registration changes.
6. Record any observed errors verbatim; do not claim compatibility verification without running it.

## Common mistakes

| Mistake | Correction |
| --- | --- |
| Copying a public V2 config into 1.19.5 | Preserve the installed V1 shape |
| Editing `.claude/` directly | Change canonical `.opencode/`, then regenerate |
| Assuming MCP has write access | MCP is read-only by design |
| Reporting benchmark results from configuration alone | Follow [12-benchmark-methodology.md](12-benchmark-methodology.md) |
| Claiming Claude CLI verification | Claude Code CLI is not installed; label it unverified |

## Verification status

`opencode debug config`, `opencode agent list`, and `opencode debug skill` were run; config loading succeeded. Running sessions still require a restart before newly changed agents, skills, plugins, or MCP registrations apply.
