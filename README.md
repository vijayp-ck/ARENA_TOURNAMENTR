# ARENA LEAGUE

ARENA LEAGUE is an esports tournament management platform for running registrations, fixtures, live match operations, results, standings, and role-based administration.

> **Repository snapshot status:** the deterministic tournament/standings engine, web UI, Supabase SQL package, read-only MCP server, tests, benchmark harness, OpenCode config, and generated Claude compatibility files are present. Unit, integration, data-validation, MCP, build, lint, and typecheck results are reported only where command output exists. Deployment, Claude runtime, benchmark execution, and browser E2E success are not claimed.

## Quick start

Requires Node.js 20 or newer.

```bash
npm install
cp .env.example .env.local
npm run dev
```

The app defaults to `VITE_DATA_MODE=local`: a `localStorage` adapter seeded with synthetic demo data. To select Supabase mode, set:

```bash
VITE_DATA_MODE=supabase
VITE_SUPABASE_URL=<your-project-url>
VITE_SUPABASE_ANON_KEY=<your-anon-key>
```

Never put service-role keys or private secrets in `VITE_*` variables.

## Demo accounts

All accounts below are **synthetic** and share the clearly non-production password:

```text
ArenaDemo!2026
```

| Email | Role | Demo purpose |
| --- | --- | --- |
| `public@example.com` | `public` | Browse public tournaments and standings |
| `player@example.com` | `player` | View player profile, team, and schedule |
| `team@example.com` | `team_manager` | Manage roster and registrations |
| `official@example.com` | `match_official` | Submit and verify match results |
| `admin@example.com` | `tournament_admin` | Create events, generate fixtures, publish standings |
| `super@example.com` | `super_admin` | Manage users, roles, audit trail, and platform settings |

The password is intentionally shared for demonstration only. Do not reuse it in a deployed environment or with real data.

## Architecture overview

- **UI:** React 18, Vite, TypeScript, React Router, TanStack Query, React Hook Form, Zod, Recharts, Lucide, Tailwind CSS.
- **Domain core:** pure fixture generators and standings calculations under `src/modules/`; deterministic match IDs make regeneration idempotent.
- **Data modes:** synthetic `localStorage` adapter for demos; Supabase PostgreSQL mode selected with `VITE_DATA_MODE=supabase`, using RLS and RPC.
- **MCP:** read-only Model Context Protocol server built with `@modelcontextprotocol/sdk`; start it with `npm run mcp:start`.
- **Agent tooling:** canonical OpenCode configuration uses the V1 config shape required by installed OpenCode 1.19.5; Claude compatibility is generated from that canonical source.
- **Optional module:** Unreal Engine 5.9 extension is separate and not required for the web app.

See [docs/03-architecture.md](docs/03-architecture.md) and [docs/diagrams/system-architecture.mmd](docs/diagrams/system-architecture.mmd).

## Feature matrix

| Capability | Status / notes |
| --- | --- |
| Six roles: `super_admin`, `tournament_admin`, `match_official`, `team_manager`, `player`, `public` | Defined domain contract; enforce with RLS/RBAC in Supabase mode |
| Four formats: `single_elimination`, `double_elimination`, `round_robin`, `group_stage_knockout` | Pure generators present in `src/modules/tournament/` |
| Byes, third-place match, bracket reset, home/away rounds, group qualifiers | Engine options implemented in the pure module layer |
| Immutable result advancement | `applyFixtureResult` returns a new match list and validates winner/score consistency |
| Standings | `src/modules/standings/standings.ts` calculates points, streaks, tie-breakers, and group ranking |
| Local demo with synthetic data | Default `localStorage` adapter mode |
| Supabase persistence | Target mode using PostgreSQL, RLS, and RPC; not verified in this snapshot |
| MCP tooling | Read-only tools specified; no arbitrary SQL and no write actions |
| Testing | Vitest unit/integration tests, Testing Library, and Playwright specs present; browser E2E blocked by missing Chromium |
| Unreal Engine 5.9 extension | Optional, separate module; not a web-app dependency |

## Commands

Commands are declared in `package.json` and their referenced source files are present. Results depend on the observed output of each run; unavailable tools are labeled explicitly.

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the Vite development server |
| `npm run lint` | Run ESLint with zero-warning tolerance |
| `npm run typecheck` | Run TypeScript checking without emitting files |
| `npm run test` | Run Vitest unit tests |
| `npm run test:integration` | Run node-environment integration tests |
| `npm run test:e2e` | Run Playwright end-to-end tests |
| `npm run build` | Type-check project references and create a production build |
| `npm run verify` | Run lint, typecheck, test, build, and MCP smoke check |
| `npm run mcp:start` | Start the read-only MCP server |
| `npm run mcp:check` | Run the MCP smoke check |
| `npm run bench:opencode` | Run the OpenCode benchmark harness |
| `npm run bench:report` | Generate the benchmark report |
| `npm run sync:agents` | Generate Claude compatibility files from canonical OpenCode config |
| `npm run data:validate` | Validate synthetic seed/test data |

## MCP startup

```bash
npm run mcp:start
npm run mcp:check
```

The server exposes read-only tools for listing tournaments, generating fixtures, calculating standings, checking migrations, and inspecting project structure. It does not expose arbitrary SQL or write actions. Details: [docs/08-mcp-server.md](docs/08-mcp-server.md).

## OpenCode configuration note

Installed OpenCode is **1.19.5** and uses the **V1** configuration shape: top-level `agent`, `plugin`, `permission`, and a flat `mcp` mapping. Public OpenCode documentation shows a **V2** shape, so copying those examples directly is incorrect for this environment. Treat the installed CLI/version and canonical local config as authoritative. See [docs/09-opencode-setup.md](docs/09-opencode-setup.md).

Claude compatibility is generated from the canonical OpenCode config through `scripts/automation/sync-agents.ts` (`npm run sync:agents`). It is labeled **unverified** because the Claude Code CLI is not installed. See [docs/10-claude-compatibility.md](docs/10-claude-compatibility.md).

## Environment limitations

- Docker is not installed.
- Supabase CLI is not installed.
- Claude Code CLI is not installed.
- Playwright Chromium is not installed; `npm run test:e2e` was attempted and all 4 tests failed to launch for that reason.
- Python `pip` is broken.
- Consequently, container builds, local Supabase CLI workflows, Claude compatibility verification, browser E2E success, and pip-based tooling have not been run and are not claimed as verified.

## Benchmark honesty

The benchmark harness is present, but no benchmark results are published in this repository. The fixed comparison task is the duplicate-match fixture bug; runs must compare OpenCode native and Claude compatibility modes on the same repository, task, model, and parameters, capturing session IDs, exports, stats, duration, tool calls, files inspected, tests, and correctness. If a run did not happen, report **UNAVAILABLE — not run**. See [docs/12-benchmark-methodology.md](docs/12-benchmark-methodology.md).

## Documentation

1. [Executive summary](docs/01-executive-summary.md)
2. [Product requirements](docs/02-product-requirements.md)
3. [Architecture](docs/03-architecture.md)
4. [Data model](docs/04-data-model.md)
5. [Authentication and RBAC](docs/05-authentication-rbac.md)
6. [Fixture engine](docs/06-fixture-engine.md)
7. [API and RPC](docs/07-api-and-rpc.md)
8. [MCP server](docs/08-mcp-server.md)
9. [OpenCode setup](docs/09-opencode-setup.md)
10. [Claude compatibility](docs/10-claude-compatibility.md)
11. [Testing strategy](docs/11-testing-strategy.md)
12. [Benchmark methodology](docs/12-benchmark-methodology.md)
13. [Deployment](docs/13-deployment.md)
14. [Security](docs/14-security.md)
15. [Demo guide](docs/15-demo-guide.md)
16. [Appendix: decisions](docs/16-appendix-decisions.md)

Contribution rules are in [CONTRIBUTING.md](CONTRIBUTING.md).
