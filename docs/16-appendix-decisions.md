# 16 — Appendix: decisions

## Decision record index

| ID | Decision | Status |
| --- | --- | --- |
| ADR-001 | Pure deterministic fixture engine | Accepted |
| ADR-002 | Deterministic match IDs for idempotency | Accepted |
| ADR-003 | Local synthetic adapter plus Supabase mode | Accepted |
| ADR-004 | RLS and RPC as data-boundary authorization | Accepted target |
| ADR-005 | React/Vite/TypeScript frontend stack | Accepted |
| ADR-006 | Zod at boundaries; no comments in code | Accepted |
| ADR-007 | OpenCode V1 canonical config | Accepted for installed 1.19.5 |
| ADR-008 | Generated Claude compatibility, unverified | Accepted with caveat |
| ADR-009 | Read-only MCP surface | Accepted |
| ADR-010 | Vitest, Testing Library, Playwright | Accepted |
| ADR-011 | Benchmark honesty protocol | Accepted |
| ADR-012 | Unreal Engine 5.9 extension optional | Accepted |
| ADR-013 | Synthetic-data-only policy | Accepted |

## ADR-001 — Pure deterministic fixture engine

**Decision:** Keep fixture generation and standings calculation free of network, storage, clock, and randomness dependencies.

**Rationale:** Pure functions are reproducible, portable across local and Supabase modes, easy to unit test, and safe for MCP calculation. Optional times are passed in as `startTime`.

**Consequences:** UI and persistence adapters must supply all context explicitly; engine changes require deterministic tests.

## ADR-002 — Deterministic match IDs

**Decision:** Derive match IDs from tournament/format prefix, round, and match number, with stable IDs for third-place and reset matches.

**Rationale:** Regeneration can be reconciled without duplicate fixtures; advancement links remain stable.

**Consequences:** ID scheme changes are breaking changes and require migration planning.

## ADR-003 — Local synthetic adapter plus Supabase mode

**Decision:** Default to a `localStorage` adapter with synthetic data; select Supabase with `VITE_DATA_MODE=supabase`, `VITE_SUPABASE_URL`, and `VITE_SUPABASE_ANON_KEY`.

**Rationale:** Enables full demos without infrastructure while preserving one domain contract for persistent deployment.

**Consequences:** Adapters must not diverge in business logic; Supabase mode requires RLS/RPC correctness.

## ADR-004 — RLS and RPC authorization

**Decision:** Use PostgreSQL RLS for row access and RPC for transactional operations; do not rely on hidden UI controls.

**Rationale:** Authorization closest to data reduces privilege escalation risk.

**Status note:** Target architecture; no Supabase policies or migrations were verified in this snapshot.

## ADR-005 — Frontend stack

**Decision:** Use React 18, Vite, TypeScript, Tailwind CSS, React Router, TanStack Query, React Hook Form, Zod, Recharts, and Lucide.

**Rationale:** Covers typed UI, routing, server state, validated forms, analytics visuals, icons, and fast local builds with one consistent toolchain.

## ADR-006 — Boundary validation and no code comments

**Decision:** Validate untrusted input with Zod at boundaries and add no comments in code.

**Rationale:** Types, names, module boundaries, and tests should communicate intent; comments can drift.

**Consequences:** Domain APIs need expressive names and precise types; documentation carries explanatory context.

## ADR-007 — OpenCode V1 canonical config

**Decision:** Maintain canonical agent config in the V1 shape used by installed OpenCode 1.19.5: top-level `agent`, `plugin`, `permission`, and flat `mcp`.

**Rationale:** Public docs show V2, but the installed CLI is authoritative. Applying V2 examples would misconfigure this environment.

**Consequences:** Config changes must be checked against the installed version before regeneration.

## ADR-008 — Generated Claude compatibility

**Decision:** Generate Claude artifacts from canonical OpenCode config via `scripts/automation/sync-agents.ts` and `npm run sync:agents`; never hand-maintain them as a source.

**Rationale:** Prevents drift and keeps one authoritative policy set.

**Status note:** Labeled **unverified** because Claude Code CLI is not installed.

## ADR-009 — Read-only MCP

**Decision:** MCP exposes only tournament listing, fixture generation, standings calculation, migration checks, and project inspection.

**Rationale:** Agents can assist without mutating competition data. Fixture generation is a pure calculation, not persistence.

**Consequences:** No arbitrary SQL or write tool may be added without a new reviewed decision.

## ADR-010 — Testing stack

**Decision:** Use Vitest and Testing Library for unit/component tests, Playwright for E2E, with lint, typecheck, build, MCP check, and data validation as supporting gates.

**Rationale:** Matches the Vite/React stack and separates pure-engine tests from browser journeys.

**Status note:** Engine unit tests are present; other suites/configured targets are not all present in this snapshot.

## ADR-011 — Benchmark honesty

**Decision:** Compare OpenCode native and Claude compatibility only on the same repository, fixed duplicate-match task, model, and parameters; capture session IDs, exports, stats, duration, tool calls, files inspected, tests, and correctness.

**Rationale:** Without controlled inputs and raw evidence, a comparison is not meaningful.

**Consequences:** Missing evidence is reported as `UNAVAILABLE`; no results are fabricated. Current result: **UNAVAILABLE — not run**.

## ADR-012 — Optional Unreal Engine module

**Decision:** Keep the Unreal Engine 5.9 extension separate from the web app.

**Rationale:** The tournament platform must build and run without Unreal tooling.

**Consequences:** The extension has no impact on web commands, data modes, or MCP startup.

## ADR-013 — Synthetic data only

**Decision:** Use fictional accounts, teams, players, matches, and statistics in all demos, tests, docs, and benchmarks.

**Rationale:** Prevents real personal/competition data leakage and keeps examples reproducible.

**Consequences:** The shared demo password is explicitly synthetic and non-production; `npm run data:validate` is the intended consistency gate.
