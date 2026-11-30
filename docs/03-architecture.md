# 03 — Architecture

## Overview

ARENA LEAGUE separates presentation, application state, domain rules, persistence, and safe tooling access. The fixture engine and standings calculator are the authoritative domain layer; UI and adapters delegate to them rather than reimplementing tournament rules.

See [diagrams/system-architecture.mmd](diagrams/system-architecture.mmd) and [diagrams/data-flow.mmd](diagrams/data-flow.mmd).

## Layers

| Layer | Technology / location | Responsibility |
| --- | --- | --- |
| Presentation | React 18, Vite, TypeScript, Tailwind CSS, React Router, Lucide | Routes, layouts, forms, charts, role-aware screens |
| Client state | TanStack Query | Server data caching, invalidation, loading and error states |
| Forms and validation | React Hook Form, Zod | Typed form state and boundary validation |
| Domain core | `src/modules/tournament/`, `src/modules/standings/standings.ts` | Pure fixture generation, advancement, validation, standings |
| Shared types | `src/types/domain.ts` | Canonical domain vocabulary and shapes |
| Data adapters | `localStorage` adapter and Supabase client | Mode-specific persistence behind a consistent application contract |
| Persistence | Supabase PostgreSQL, RLS, RPC | Authoritative storage, authorization, transactional operations |
| Agent tooling | MCP server using `@modelcontextprotocol/sdk` | Read-only inspection and calculation for agents |
| Automation | OpenCode V1 config, generated Claude compatibility, scripts | Editor/agent workflow support |

## Frontend composition

- **React 18 + Vite + TypeScript** provide the application shell and strict compilation.
- **React Router** maps public, player, team, official, admin, and super-admin journeys.
- **TanStack Query** owns server cache state; local demo mode uses the same query-facing contract through an adapter.
- **React Hook Form + Zod** handle user input and validation before it reaches domain functions or RPC.
- **Recharts** renders dashboard and standings visualizations.
- **Lucide** provides a consistent icon set.
- **Tailwind CSS** styles the interface without embedding business rules in components.

## Domain core

The domain core is intentionally independent of React and persistence. The modules in `src/modules/tournament/` cover type definitions, validation, helpers, four format generators, knockout handling, and bracket advancement. `src/modules/standings/standings.ts` computes rows from verified matches.

Core guarantees:

- Generators are deterministic for a fixed participant list, options, and `tournamentId`.
- Match IDs are derived from format prefix, round, and match number, so repeated generation is idempotent by ID.
- `applyFixtureResult` returns a copied match list and never mutates the input bracket.
- Standings skip non-verified results and rank groups independently.

Detailed rules: [06-fixture-engine.md](06-fixture-engine.md).

## Data modes

| Mode | Selection | Data source | Use |
| --- | --- | --- | --- |
| Local demo | Default `VITE_DATA_MODE=local` | `localStorage` with synthetic seed data | Offline walkthroughs, UI development, demos |
| Supabase | `VITE_DATA_MODE=supabase` plus URL and anon key | Supabase PostgreSQL with RLS and RPC | Persistent, role-secured deployment |

The adapter boundary keeps domain code unchanged across modes. Supabase mode must rely on RLS and RPC for authorization; client-side filtering is presentation only.

## MCP boundary

The MCP server uses `@modelcontextprotocol/sdk` and exposes read-only tools for tournament listing, fixture generation, standings calculation, migration checks, and project-structure inspection. Fixture generation is a pure calculation, not a database write. There is no arbitrary SQL tool and no mutation tool. See [08-mcp-server.md](08-mcp-server.md).

## Agent configuration direction

1. Canonical OpenCode configuration is maintained in the V1 shape required by installed OpenCode 1.19.5.
2. `scripts/automation/sync-agents.ts` (`npm run sync:agents`) generates Claude compatibility files from that canonical source.
3. Generated `.claude/` output is not authoritative and is currently **unverified** because Claude Code CLI is not installed.
4. Public OpenCode V2 examples must not be copied into this V1 environment.

See [09-opencode-setup.md](09-opencode-setup.md) and [10-claude-compatibility.md](10-claude-compatibility.md).

## Optional Unreal Engine module

`unreal-extension/` is a separate optional module targeting Unreal Engine 5.9. It is not imported by the web app, is not required for `npm run dev` or `npm run build`, and has no bearing on web deployment.

## Design principles

- Keep business rules in one testable place.
- Derive identity deterministically instead of relying on generated runtime IDs.
- Validate at boundaries and keep domain functions total and explicit.
- Enforce authorization closest to data.
- Make agent access read-only by design.
- Keep examples synthetic and documentation honest about verification status.

## Snapshot caveat

This snapshot contains the domain modules, web UI, Supabase SQL package, read-only MCP implementation, unit/integration tests, Playwright specs, benchmark harness, OpenCode config, and generated Claude compatibility files. Architecture descriptions marked as target behavior must not be read as runtime verification; Docker, Supabase CLI, Claude Code CLI, and Playwright browsers were unavailable here.
