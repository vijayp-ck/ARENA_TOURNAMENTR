# 11 — Testing strategy

## Principles

- Test pure domain rules directly before testing UI composition.
- Use synthetic data only.
- Assert observable behavior, not implementation details.
- Keep tests deterministic: no real clock, network, database, or random values inside engine tests.
- Never record a pass, coverage number, or benchmark result that was not actually observed.

## Test layers

| Layer | Tooling | Location / config | Scope |
| --- | --- | --- | --- |
| Unit | Vitest + Testing Library | `tests/unit/`, `vite.config.ts` | Engine, standings, validation, components |
| Integration | Vitest (node) | `tests/integration/`, `vitest.integration.config.ts` | Adapter and RPC-contract behavior |
| End-to-end | Playwright | `tests/e2e/`, `playwright.config.ts` | Role-critical browser journeys |
| Static quality | ESLint, TypeScript | `npm run lint`, `npm run typecheck` | Zero warnings, strict types |
| Build | Vite + project references | `npm run build` | Production build integrity |
| MCP smoke | `tsx` | `npm run mcp:check` | Server startup and tool registration |
| Data validation | `tsx` | `npm run data:validate` | Synthetic seed consistency |

## Commands

```bash
npm run lint
npm run typecheck
npm run test
npm run test:integration
npm run test:e2e
npm run build
npm run verify
npm run mcp:check
npm run data:validate
```

`npm run verify` chains lint, typecheck, test, build, and MCP smoke check. It does not replace integration, E2E, or data validation where those apply.

## Current unit coverage areas

Files present in this snapshot cover:

- fixture validation errors,
- single-elimination bracket size, unique IDs, byes, and third-place match,
- double-elimination winners/losers/grand-final structure and reset,
- round-robin complete pairings, home/away legs, and odd-count byes,
- group-stage group fixtures and qualifier placeholders,
- winner/loser advancement and rejection of an invalid winner,
- standings points, streaks, score difference, pending-result exclusion, and group ranking.

This is a coverage area list, not a statement that the suite currently passes.

## Engine test requirements

Every change to `src/modules/tournament/` or `src/modules/standings/` must include tests for:

- deterministic IDs and stable regeneration,
- duplicate participant IDs and minimum participant counts,
- bye handling for top seeds and odd round-robin counts,
- third-place and bracket-reset options when touched,
- home/away symmetry,
- group counts, qualifiers, and placeholder resolution,
- immutability of input matches during advancement,
- score/winner agreement and invalid winner rejection,
- draw, pending, rejected, and verified result handling,
- tie-breaker ordering and independent group ranking.

## UI test requirements

Use Testing Library to verify:

- role-aware navigation and action visibility,
- form validation messages from Zod/React Hook Form,
- loading, empty, error, and success states from TanStack Query,
- bracket and standings rendering with synthetic fixtures,
- accessible names and keyboard interaction for primary controls.

Hidden buttons are not authorization tests; RLS/RPC tests are required for that.

## E2E scenarios

Planned Playwright journeys include:

- public user views a published bracket and standings,
- team manager updates roster and submits registration,
- admin approves registration and publishes fixtures,
- official marks a match live and submits a verified result,
- standings update only after verification,
- super admin changes a role and the action appears in audit history.

Playwright is configured for Chromium with a local Vite web server. E2E execution has not been claimed in this documentation.

## Reporting format

When tests are run, report:

```text
Command: <exact command>
Date/environment: <observed values>
Result: PASS | FAIL | BLOCKED | NOT RUN
Evidence: <output location or transcript>
Notes: <failures, missing tools, or skipped suites>
```

If a command was not executed, use **NOT RUN**. Do not infer results from source files or from this document set.

## Snapshot limitations

Unit tests, integration tests, Playwright specs, MCP source, data validation, and benchmark harness are present. `npm run test:e2e` was attempted; all 4 tests failed to launch because Chromium was not installed. Docker, Supabase CLI, Claude Code CLI, and working Python `pip` were unavailable in this environment, so related verification must be reported as unavailable rather than successful.
