# 04 — Data model

## Source of truth

Domain shapes are defined in `src/types/domain.ts`; fixture-specific shapes are defined in `src/modules/tournament/tournament-types.ts`. The Supabase schema is the persistence target and mirrors these contracts with RLS policies and RPC functions in `supabase/migrations/`. The migrations are present but were not applied in this environment, so the database details below are not a claim of deployed schema.

## Entity inventory

| Entity | Purpose | Key fields |
| --- | --- | --- |
| `User` | Authentication identity and role assignment | `id`, `email`, `displayName`, `role`, `teamIds`, `active`, `createdAt` |
| `Game` | Game definition and scoring/statistics metadata | `id`, `name`, `scoringConfig`, `statistics`, `minTeamSize`, `maxTeamSize` |
| `Team` | Competing team | `id`, `name`, `tag`, `captainId`, `gameIds`, `status` |
| `Player` | Competitor profile | `id`, `userId`, `username`, `teamId`, `gameIds`, `verified` |
| `Tournament` | Event configuration | `id`, `slug`, `gameId`, `format`, `status`, `visibility`, dates, limits, `tieBreakers` |
| `Registration` | Team or player entry request | `id`, `tournamentId`, `teamId`, `playerId`, `status`, decision metadata |
| `Match` | Scheduled fixture slot | `id`, `tournamentId`, `stage`, `round`, `order`, participants, links, `status` |
| `MatchResult` | Submitted score and verification state | `id`, `matchId`, scores, `winnerTeamId`, `status`, actor metadata, `statistics` |
| `Scorecard` | Per-game/player/team statistics | `id`, `matchId`, `gameId`, `teamId`, `playerId`, `values` |
| `AuditLog` | Administrative and sensitive action history | `id`, `actorId`, `action`, `entityType`, `entityId`, `metadata` |
| `Notification` | In-app user message | `id`, `userId`, `title`, `body`, `read`, `createdAt` |

`DatabaseSnapshot` groups all eleven collections for the local adapter. `DashboardMetrics` and `ReportRow` are presentation aggregates, not persisted domain entities.

## Enumerations

| Type | Values |
| --- | --- |
| `UserRole` | `super_admin`, `tournament_admin`, `match_official`, `team_manager`, `player`, `public` |
| `TournamentFormat` | `single_elimination`, `double_elimination`, `round_robin`, `group_stage_knockout` |
| `TournamentStatus` | `draft`, `registration`, `active`, `completed`, `cancelled` |
| `Visibility` | `public`, `private` |
| `RegistrationStatus` | `pending`, `approved`, `rejected`, `cancelled` |
| `MatchStatus` | `scheduled`, `live`, `completed`, `cancelled`, `walkover` |
| `ResultStatus` | `pending`, `verified`, `rejected` |
| `Team status` | `active`, `inactive`, `suspended` |
| `FixtureStage` | `league`, `group_stage`, `winners`, `losers`, `grand_final`, `knockout`, `third_place` |

## Relationships

- A `Tournament` belongs to one `Game` and is created by a `User`.
- A `Tournament` has many `Registration` records and many `Match` records.
- A `Registration` references either a `Team` or a `Player`, according to `Tournament.individual`.
- A `Match` references its tournament, two optional participant slots, an optional official, and optional successor matches.
- A `Match` has at most one authoritative `MatchResult`; scorecards attach detailed statistics.
- `Match.nextWinnerMatchId` and `Match.nextLoserMatchId` encode advancement edges.
- Group-stage matches carry `groupId`; standings rows carry the same `groupId` for independent ranking.
- Qualifier placeholders use `qualifier:<groupId>:<rank>` and are resolved from standings before participant IDs are final.
- `AuditLog` and `Notification` record actions and user-facing events rather than tournament structure.

## Match identity and advancement fields

`FixtureMatch.id` is deterministic, for example `m-<prefix>-r<round>-m<number>`, with named IDs for third-place and reset matches. Stable IDs allow regeneration without duplicating fixtures. `bracketPosition`, `round`, `order`, and `groupId` describe placement; `winnerTeamId`, `nextWinnerMatchId`, and `nextLoserMatchId` describe progression.

## Persistence target

For Supabase mode:

- PostgreSQL tables mirror the domain entities with explicit primary keys and foreign keys.
- RLS restricts reads and writes by role, tournament visibility, and ownership.
- RPC performs multi-row operations such as fixture publication, result verification, and standings publication.
- The anon key is public configuration only; RLS and RPC authorization are mandatory.
- No service-role key is exposed to the browser.

## Data integrity rules

- Participant IDs are unique inside a fixture request.
- Match IDs are unique inside a tournament.
- A verified result winner must be one of the two participants.
- Score direction must agree with the declared winner; draws require no winner.
- Bye matches are pre-resolved with `byeTeamId` and `winnerTeamId`.
- Standings count only verified or unspecified result statuses.
- Audit metadata uses primitive values to keep logs queryable and portable.

## Synthetic data

The local adapter uses clearly fictional users, teams, tournaments, and statistics. No production or personal data belongs in snapshots, tests, or documentation examples. Validate seed data with `npm run data:validate` when available.
