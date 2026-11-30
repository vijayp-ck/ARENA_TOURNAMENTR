# 07 — API and RPC

## Contract layers

The application talks to data through a mode-specific adapter:

| Mode | Implementation target | Behavior |
| --- | --- | --- |
| Local demo | `localStorage` adapter | Reads/writes `DatabaseSnapshot` with synthetic data |
| Supabase | Supabase client, PostgreSQL tables, RLS, RPC | Authoritative persistence and transactional operations |

The UI calls the same logical operations in both modes. Domain calculations stay in `src/modules/`; neither mode reimplements tournament rules.

## Data access principles

- Validate untrusted input with Zod before domain or persistence calls.
- Use TanStack Query on the client for cache, loading, error, and invalidation handling.
- Treat every RPC as an authorization boundary; client visibility is not security.
- Return structured errors for domain validation problems instead of throwing across the UI boundary.
- Use deterministic fixture IDs for reconciliation and idempotent publication.
- Record sensitive decisions in `AuditLog`.

## Logical read operations

| Operation | Input | Output | Authorization intent |
| --- | --- | --- | --- |
| `listTournaments` | Visibility and filters | Tournament summaries | Public rows for `public`; private rows by role/assignment |
| `getTournament` | Tournament ID | Tournament detail | Visibility and assignment checks |
| `listRegistrations` | Tournament ID | Registration rows | Admin or owning team/player |
| `listMatches` | Tournament ID, stage, round | Fixture rows | Public if published; otherwise scoped |
| `getBracket` | Tournament ID | Linked fixture structure | Same as matches |
| `getStandings` | Tournament ID, group | Ranked rows | Public for published events |
| `getDashboardMetrics` | Optional date range | `DashboardMetrics` | Role-scoped aggregates |
| `listNotifications` | User ID | Notification rows | Owner only |

## Logical write operations

| Operation | Input | Output | Authorization intent |
| --- | --- | --- | --- |
| `createTournament` | Tournament configuration | Tournament ID | Admin/super admin |
| `updateTournament` | Tournament ID, patch | Updated tournament | Admin of tournament/super admin |
| `submitRegistration` | Tournament ID, team or player | Registration | Authenticated owner |
| `decideRegistration` | Registration ID, decision | Updated registration | Admin of tournament/super admin |
| `generateFixtures` | Participants plus `FixtureOptions` | `FixtureGenerationResult` | Admin/super admin; generation itself is pure |
| `publishFixtures` | Tournament ID, generated matches | Publication result | Admin/super admin; transactional |
| `submitResult` | `FixtureResult` | Validation outcome | Assigned official/admin |
| `verifyResult` | Result ID, decision | Verification outcome | Assigned official/admin per rules |
| `publishStandings` | Tournament ID, ranked rows | Publication result | Admin/super admin |
| `updateTeamRoster` | Team ID, player changes | Team/player update | Owning manager/admin |

## Supabase RPC contract (target)

Migration and function source files are present in `supabase/migrations/`, but no Supabase deployment was executed. The following names define the RPC surface; they are a design contract, not a claim that the functions were applied or executed:

| RPC | Purpose |
| --- | --- |
| `generate_fixtures` | Validate a request and return deterministic fixtures without writing |
| `publish_fixtures` | Replace or insert a generated fixture set for a tournament transactionally |
| `apply_match_result` | Validate and store a submitted result |
| `verify_match_result` | Verify or reject a result and enforce actor permissions |
| `recalculate_standings` | Recompute ranked standings from verified results |
| `approve_registration` / `reject_registration` | Decide a registration with actor and timestamp |
| `get_tournament_dashboard` | Return role-scoped aggregate metrics |
| `resolve_qualifiers` | Resolve group qualifiers into knockout slots |

RPCs that modify multiple rows must be atomic. All RPCs must check identity and role from the authenticated context rather than trusting client-supplied role fields.

## Error model

| Category | Example | Handling |
| --- | --- | --- |
| Validation | Duplicate participant ID, negative score | Structured field errors; no mutation |
| Authorization | Non-owner attempts registration decision | Reject at RLS/RPC; do not leak row details |
| Conflict | Result verification after publication | Explicit conflict state and audit entry |
| Not found | Unknown match ID | Not-found result with no write |
| Infrastructure | Database unavailable | Surface retryable error in client state |

Domain functions return `errors` and `warnings` arrays; API adapters map those into UI-safe messages.

## Idempotency

Fixture IDs are deterministic from tournament/format prefix, round, and match number. Repeated generation with identical input does not create new logical identities. Publication should reconcile by stable ID rather than blind insertion. `npm run data:validate` is the intended synthetic-data consistency check.

## MCP relationship

The MCP server reuses read-only operations such as tournament listing, fixture generation, standings calculation, and migration inspection. It must not call write RPCs or expose SQL. See [08-mcp-server.md](08-mcp-server.md).

## Verification status

No API or RPC calls were executed for this documentation. Supabase source files are present, but CLI, Docker, and a target project are unavailable; all Supabase-specific runtime contracts remain unverified.
