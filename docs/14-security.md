# 14 — Security

## Trust boundaries

| Boundary | Risk | Control |
| --- | --- | --- |
| Browser to app | Malformed input, unauthorized actions | React Hook Form + Zod validation; role-aware UI |
| App to Supabase | Direct row access, privilege escalation | RLS and authorized RPC |
| Client config | Secret exposure | Only `VITE_*` public values in browser; anon key is not authorization |
| MCP to project | Unsafe agent mutation | Read-only tools; no SQL and no write actions |
| Local demo storage | Data leakage or contaminated fixtures | Synthetic data only; no real identities |
| Agent config generation | Drift or unsafe permissions | Canonical OpenCode V1 source; generated Claude artifacts |

## Authentication and authorization

- Six roles: `super_admin`, `tournament_admin`, `match_official`, `team_manager`, `player`, `public`.
- Role, assignment, and ownership checks belong at the data boundary.
- Public visibility permits read-only access to published tournament views.
- Private tournaments, registrations, results, and scorecards require scoped authorization.
- Inactive users must not receive privileged access.
- Role changes are `super_admin`-only and should be audited.

See [05-authentication-rbac.md](05-authentication-rbac.md).

## RLS requirements

- Enable RLS on all user- or tournament-scoped tables.
- Use authenticated context, not client-supplied role fields, for policy decisions.
- Separate public read policies from administrative write policies.
- Restrict registration writes to owners and decisions to admins.
- Restrict result submission/verification to assigned officials and admins.
- Restrict notifications to their owner.
- Treat audit logs as append-only from the application perspective.
- Test policies per role; hidden UI controls are not security controls.

## RPC requirements

- Re-check authorization inside security-sensitive RPCs.
- Validate all inputs with strong types and bounds.
- Perform multi-row fixture publication and verification atomically.
- Record actor identity and timestamps for sensitive actions.
- Do not expose a general SQL execution function.
- Do not trust deterministic IDs as proof of authorization.

## Input validation

- Duplicate participant IDs, too few participants, invalid groups, and invalid duration are rejected by the fixture validator.
- Negative scores, non-participant winners, and score/winner disagreement are rejected by advancement logic.
- Use Zod at UI/API boundaries; keep the pure engine independent of request objects.
- Treat imported JSON and MCP-supplied arguments as untrusted.

## Result integrity

A result has `pending`, `verified`, or `rejected` status. Only verified results affect standings. Submission and verification actors are recorded. `applyFixtureResult` returns a new match list and validates domain consistency before advancement. Audit critical changes so disputes can be reconstructed.

## MCP safety

The MCP server is read-only. It may list tournaments, generate fixtures in memory, calculate standings, check migration presence, and inspect project structure. It must not:

- execute arbitrary SQL,
- apply migrations,
- publish fixtures,
- mutate results,
- write files,
- expose service-role credentials,
- bypass RLS through hidden privileged connections.

## Secrets policy

- Never commit keys, tokens, passwords, connection strings, or real private URLs.
- `.env.example` contains placeholders only.
- Keep `SUPABASE_ACCESS_TOKEN` out of client builds.
- The anon key is public configuration but must be paired with RLS.
- The shared demo password `ArenaDemo!2026` is synthetic and must not be reused.
- Rotate any accidentally committed credential immediately.

## Synthetic data policy

All demo accounts, teams, player profiles, statistics, and screenshots must be fictional. Do not paste production data into issues, tests, docs, logs, or prompts used for benchmarking.

## Dependency and tooling posture

- Use pinned/locked dependencies from `package-lock.json`.
- Run `npm run lint`, `npm run typecheck`, and tests for changes affecting security-sensitive code.
- Do not assume Docker, Supabase CLI, Claude Code CLI, or working Python `pip` are available; report them as unavailable.
- Generated Claude compatibility is unverified until Claude CLI checks are performed.

## Known limitations

This snapshot includes Supabase policies, RPC implementations, MCP source, and the web UI. The controls above are implemented requirements; they have not been penetration-tested or runtime-verified against a deployed Supabase project.
