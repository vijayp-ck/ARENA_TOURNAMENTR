# Contributing to ARENA LEAGUE

Thanks for improving ARENA LEAGUE. Keep changes focused, documented, and reproducible.

## Workflow

1. Open or reference an issue describing the problem, expected behavior, and affected area.
2. Create a small branch and keep commits scoped to one concern.
3. Read the existing code before changing it; follow local naming, module boundaries, and file layout.
4. Update the relevant numbered document in `docs/` when behavior, contracts, or operational steps change.
5. Run the required checks before requesting review.
6. Do not commit unless the task explicitly asks for a commit.

Configuration direction is one-way: `.opencode/` holds the canonical agent configuration; Claude compatibility files under `.claude/` are generated with `npm run sync:agents` and must not be hand-edited as the source of truth.

## Required checks

Run these for every code change:

```bash
npm run lint
npm run typecheck
npm run test
npm run build
```

Use the full gate when all local pieces are available:

```bash
npm run verify
```

Run additional checks when the affected area requires them:

```bash
npm run test:integration
npm run test:e2e
npm run mcp:check
npm run data:validate
```

A pull request should report the commands actually executed and any command that could not run because of missing tooling or infrastructure. Never report a pass that was not observed.

## Code conventions

- **Do not add comments in code.** Prefer clear names, types, small functions, and tests that express intent.
- Keep fixture and standings logic pure and deterministic; do not introduce clock, network, storage, or random-number reads into the engine.
- Preserve deterministic match IDs and immutable advancement semantics.
- Validate untrusted input at boundaries with Zod; do not scatter validation through pure domain code.
- Use React Hook Form for forms, TanStack Query for server state, React Router for navigation, Tailwind CSS for styling, Recharts for charts, and Lucide for icons unless a documented reason requires another approach.
- Do not modify generated files directly when a generator exists.

## Synthetic data only

- Demo accounts, teams, players, matches, and statistics must be synthetic and clearly fictional.
- Do not add real names, personal data, proprietary tournament data, credentials, or production snapshots to fixtures, tests, docs, or screenshots.
- The shared demo password `ArenaDemo!2026` is a synthetic demonstration value and must never be used outside the demo environment.
- Validate synthetic seed data with `npm run data:validate` when the script is available.

## No secrets

- Never commit API keys, access tokens, passwords, service-role keys, connection strings, or private URLs.
- `.env.example` may contain placeholders only; local `.env` files must remain untracked.
- Supabase anon keys are client-visible identifiers, not authorization: enforce RLS and server-side RPC checks.
- Keep `SUPABASE_ACCESS_TOKEN` and `SUPABASE_PROJECT_REF` out of client code and documentation examples with real values.
- If a secret is accidentally committed, rotate it immediately and report it; do not merely remove it in a later commit.

## Tests

- Add or update unit tests for engine rules, validation errors, and tie-breakers.
- Use Testing Library for component behavior, not implementation details.
- Use Playwright for role-critical journeys such as registration approval, result verification, and standings publication.
- Cover both happy paths and rejection paths, including duplicate participants, invalid winners, negative scores, byes, and pending results.
- Do not assert benchmark or runtime results that were not actually produced.

## Documentation and review

- Keep README quick start and command list synchronized with `package.json`.
- State environment limitations explicitly: Docker, Supabase CLI, and Claude Code CLI are not installed; Python `pip` is broken.
- Label Claude compatibility as unverified until Claude Code CLI verification is performed.
- Label benchmark results unavailable unless the controlled protocol in `docs/12-benchmark-methodology.md` was completed.
- Prefer concise, factual Markdown over aspirational claims.
