# 05 — Authentication and RBAC

## Roles

The six roles defined in `src/types/domain.ts` are:

| Role | Scope | Typical identity |
| --- | --- | --- |
| `super_admin` | Platform-wide | `super@example.com` |
| `tournament_admin` | Assigned tournaments | `admin@example.com` |
| `match_official` | Assigned matches | `official@example.com` |
| `team_manager` | Owned teams and their registrations | `team@example.com` |
| `player` | Own profile and team membership | `player@example.com` |
| `public` | Anonymous/public-safe reads | `public@example.com` demo persona |

See [diagrams/auth-rbac.mmd](diagrams/auth-rbac.mmd).

## Authentication model

- Supabase Auth identifies signed-in users in Supabase mode.
- `User.role` is authoritative for coarse-grained access; `teamIds` and assigned match IDs refine scope.
- `public` is the baseline for unauthenticated access to public tournaments, schedules, brackets, and standings.
- The local demo adapter mimics these identities with synthetic accounts and no real credentials.
- Inactive users (`active: false`) must not receive privileged access.

## Demo accounts

| Email | Role |
| --- | --- |
| `public@example.com` | `public` |
| `player@example.com` | `player` |
| `team@example.com` | `team_manager` |
| `official@example.com` | `match_official` |
| `admin@example.com` | `tournament_admin` |
| `super@example.com` | `super_admin` |

All six synthetic accounts share the demo-only password `ArenaDemo!2026`. It is not a production credential.

## Permission matrix

| Action | super_admin | tournament_admin | match_official | team_manager | player | public |
| --- | --- | --- | --- | --- | --- | --- |
| View public tournaments/standings | Yes | Yes | Yes | Yes | Yes | Yes |
| View private tournament data | Yes | Assigned only | Assigned matches | Own teams | Own team | No |
| Create/configure tournament | Yes | Yes | No | No | No | No |
| Approve/reject registrations | Yes | Assigned only | No | No | No | No |
| Generate/publish fixtures | Yes | Assigned only | No | No | No | No |
| Mark match live | Yes | Assigned only | Assigned only | No | No | No |
| Submit match result | Yes | Assigned only | Assigned only | No | No | No |
| Verify/reject result | Yes | Assigned only | Assigned only | No | No | No |
| Manage team roster | Yes | Yes | No | Own teams | No | No |
| View own profile and schedule | Yes | Yes | Yes | Yes | Yes | No |
| Manage users and roles | Yes | No | No | No | No | No |
| View audit log | Yes | Restricted | No | No | No | No |

The matrix is a target contract. Enforcement must exist in RLS and RPC, not only in client routing or hidden buttons.

## Authorization boundaries

1. **UI:** hide impossible actions and provide role-aware navigation; never treat this as security.
2. **Zod/RPC boundary:** reject malformed or out-of-scope requests before domain processing.
3. **RLS:** filter rows by role, tournament visibility, ownership, and assignment.
4. **RPC:** authorize multi-row operations and record actor identity in `AuditLog`.
5. **MCP:** allow read-only calculations and inspection only; no SQL or write access.

## Row-level access intent

| Table family | Read rule | Write rule |
| --- | --- | --- |
| Public tournaments, published matches, standings | Public or authenticated | Admins through controlled operations |
| Private tournaments | Admins, assigned officials, related teams/players | Admins only |
| Registrations | Admin, owning team manager/player | Owner submits; admin decides |
| Results | Admin, assigned official, involved teams/players | Official/admin submits; authorized verifier confirms |
| Scorecards | Based on match visibility | Official/admin only |
| Users and roles | Self and admins | `super_admin` only for role changes |
| Audit logs | `super_admin` and restricted admin views | System-generated only |
| Notifications | Owner only | System/admin-generated only |

## Result ownership

A result begins `pending`, may become `verified` or `rejected`, and records `submittedBy`, `verifiedBy`, and timestamps. Standings count only verified results. `applyFixtureResult` validates that the winner is a participant and that scores agree with the winner before advancing teams; it does not decide who is allowed to submit that result. Authorization is enforced at the API/RPC boundary.

## Security notes

- Client filters cannot protect private rows.
- The anon key is not a secret; RLS must be enabled and tested.
- Service-role credentials must never be exposed in `VITE_*` variables or browser bundles.
- MCP must not offer a general query or mutation escape hatch.
- Demo roles are examples of behavior with synthetic data, not authorization evidence for a deployed system.

## Verification status

Supabase policy and function files are present, but no Supabase policies or auth flows were executed in this environment. Supabase CLI, Docker, and a target project are unavailable, so RLS and RPC behavior must be reported as **unverified** until tested in an actual project.
