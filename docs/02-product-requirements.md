# 02 — Product requirements

## Personas

| Persona | Role | Primary needs |
| --- | --- | --- |
| Spectator | `public` | Discover public tournaments, brackets, schedules, and standings |
| Competitor | `player` | See profile, team, assigned matches, and results |
| Team lead | `team_manager` | Maintain roster, submit registrations, respond to requests |
| Referee | `match_official` | Mark matches live, submit scores, verify results |
| Event organizer | `tournament_admin` | Configure events, approve registrations, generate fixtures, publish standings |
| Platform owner | `super_admin` | Manage users, roles, platform settings, and audit history |

`public` is the unauthenticated baseline; signed-in users receive one of the five privileged roles. Roles are defined in `src/types/domain.ts`.

## Functional requirements

| ID | Requirement | Acceptance criterion |
| --- | --- | --- |
| FR-01 | Tournament configuration | A tournament stores game, format, visibility, dates, team limits, rules, prize pool, and tie-breakers |
| FR-02 | Registration workflow | Registrations move through `pending`, `approved`, `rejected`, or `cancelled` with actor and decision time |
| FR-03 | Four formats | The system supports `single_elimination`, `double_elimination`, `round_robin`, and `group_stage_knockout` |
| FR-04 | Deterministic fixtures | Regenerating with the same participants, options, and tournament ID yields the same match IDs |
| FR-05 | Byes | Non-power-of-two elimination brackets assign byes to top seeds without creating empty matches |
| FR-06 | Optional bracket features | Third-place matches, bracket reset, and home/away rounds are enabled by explicit options |
| FR-07 | Group qualifiers | Group standings produce ordered qualifier placeholders that can be resolved into knockout slots |
| FR-08 | Result validation | A verified result must identify a valid participant and agree with the score direction |
| FR-09 | Immutable advancement | Applying a result returns a new fixture list; input matches are not mutated |
| FR-10 | Standings | Only verified results count; points, score difference, streak, and group rank are calculated deterministically |
| FR-11 | Role-based views | Every screen and action respects the six-role permission model |
| FR-12 | Synthetic demo | `localStorage` mode provides all six demo personas with synthetic data |
| FR-13 | Supabase mode | `VITE_DATA_MODE=supabase` selects PostgreSQL-backed persistence with RLS and RPC |
| FR-14 | Agent access | MCP exposes only approved read-only tools |
| FR-15 | Auditability | Administrative and result decisions are recorded with actor, entity, metadata, and timestamp |
| FR-16 | Notifications | Users can receive in-app notifications for schedule and result events |

## Tournament formats

| Format | Intended use | Engine behavior |
| --- | --- | --- |
| `single_elimination` | Cups and one-loss playoffs | Power-of-two bracket, seeded byes, optional third-place match |
| `double_elimination` | Large brackets with a second chance | Winners and losers brackets, lower final, grand final, optional reset |
| `round_robin` | Leagues | Every pair once; optional home/away return leg; odd-count byes tracked |
| `group_stage_knockout` | Group play followed by playoffs | Seeded groups, intra-group round robin, qualifier placeholders, single-elimination knockout |

## Fixture options

`FixtureOptions` in `src/modules/tournament/tournament-types.ts` covers `tournamentId`, `format`, `minTeams`, `maxTeams`, `groupCount`, `advancePerGroup`, `thirdPlaceMatch`, `bracketReset`, `homeAndAway`, `startTime`, `roundDurationMinutes`, and `idPrefix`. Validation rejects duplicate participant IDs, insufficient participants, invalid group configuration, and non-positive round duration.

## Non-functional requirements

| ID | Requirement |
| --- | --- |
| NFR-01 | Engine functions are pure, deterministic, and free of network, clock, storage, and randomness dependencies during calculation |
| NFR-02 | TypeScript strict mode is enabled; code must pass lint and typecheck with zero warnings |
| NFR-03 | Client-server boundaries validate untrusted data with Zod |
| NFR-04 | Supabase RLS is the primary authorization boundary; client filters are not sufficient |
| NFR-05 | MCP has no arbitrary SQL tool and no write tools |
| NFR-06 | Demo data is synthetic; no real personal or competition data is used |
| NFR-07 | Public pages must not expose private tournament data or privileged actions |
| NFR-08 | Recharts is used for metrics/standings visualizations and Lucide for iconography |
| NFR-09 | The Unreal Engine 5.9 extension remains optional and isolated from the web app |
| NFR-10 | Documentation must distinguish implemented behavior, target contracts, and unverified results |

## Out of scope

- Payments, betting, and external match-making integrations.
- Production use of shared demo accounts or the synthetic password.
- Direct database writes from the MCP server.
- Replacing canonical OpenCode configuration with hand-edited Claude configuration.
- Unreal Engine functionality required for web-app startup.

## Traceability

Product rules map to code and documents as follows:

- Roles and domain entities: `src/types/domain.ts`, [05-authentication-rbac.md](05-authentication-rbac.md)
- Formats, validation, advancement: `src/modules/tournament/`, [06-fixture-engine.md](06-fixture-engine.md)
- Standings: `src/modules/standings/standings.ts`, [06-fixture-engine.md](06-fixture-engine.md)
- Persistence contract: [04-data-model.md](04-data-model.md), [07-api-and-rpc.md](07-api-and-rpc.md)
- Agent access: [08-mcp-server.md](08-mcp-server.md)
- Verification: [11-testing-strategy.md](11-testing-strategy.md)
