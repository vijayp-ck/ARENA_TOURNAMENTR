# CLAUDE.md

> Generated compatibility adapter. Canonical source: `.opencode/`. Do not edit directly.

Claude Code compatibility is unverified in this environment because the `claude` CLI is unavailable.
OpenCode `AGENTS.md` and `.opencode/` remain canonical.

# ARENA LEAGUE Engineering Instructions

- Treat OpenCode as the primary engineering environment. Treat Claude Code compatibility files as generated adapters, not the canonical configuration.
- Installed OpenCode is 1.19.5 and resolves V1 config keys: `agent`, `plugin`, `permission`, and flat `mcp`. Validate changes with `opencode debug config`, `opencode agent list`, and `opencode debug skill` after restarting the session.
- Never commit secrets. Use only synthetic data and `@example.com` identities. Do not create `.env`; edit `.env.example` instead.
- Local demo mode is the default. Supabase mode requires `VITE_DATA_MODE=supabase`, `VITE_SUPABASE_URL`, and `VITE_SUPABASE_ANON_KEY`.
- Do not run destructive commands: `git push --force`, `git reset --hard`, `DROP TABLE`, `TRUNCATE`, or deletion of user data.
- Do not claim Docker, Supabase CLI, Claude CLI, migrations, E2E tests, or benchmarks ran unless the command output proves it in the current environment.
- Use strict TypeScript. Keep tournament logic in `src/modules/tournament` and standings logic in `src/modules/standings`.
- Fixture generation must be pure, deterministic, idempotent, and transaction-safe when persisted. Never introduce randomness into bracket generation.
- Use stable match IDs derived from tournament, format, stage, round, and match order. Never generate duplicate matches for the same tournament and stage.
- Persist result advancement through `applyFixtureResult`; do not hand-mutate bracket slots in UI components.
- Six roles are `super_admin`, `tournament_admin`, `match_official`, `team_manager`, `player`, and `public`. Server-side authorization must be enforced by RLS and RPC in Supabase mode.
- Four formats are `single_elimination`, `double_elimination`, `round_robin`, and `group_stage_knockout`. Each format has an independent module.
- Public pages must not show player email, phone, audit logs, or private notes.
- The MCP server is read-only. It may inspect files, generate fixtures in memory, and calculate standings. It must not execute SQL writes or modify the repository.
- Benchmarks must compare identical repository, task, model, and parameters. Capture raw artifacts with `opencode export` and `opencode stats`. Label unavailable results honestly.
- Code style: no inline comments, no `any`, small modules, explicit types, and clear error messages.
- Required checks: `npm run lint`, `npm run typecheck`, `npm run test`, `npm run build`, `npm run mcp:check`, and `npm run verify` where possible.
- After changing OpenCode config, agents, skills, plugins, or commands, tell the user to quit and restart OpenCode before expecting the session to use them.

## Generated adapter scope

- `.claude/agents` mirrors canonical OpenCode agents with best-effort Claude frontmatter.
- `.claude/skills` and `.agents/skills` mirror canonical OpenCode skills.
- `.mcp.json` registers the read-only ARENA LEAGUE MCP server.
- Global OAuth-backed MCP servers are not copied because credentials are not stored in the repository.
