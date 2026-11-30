# ARENA LEAGUE Supabase package

This directory contains a Supabase/PostgreSQL package for ARENA LEAGUE. All data is synthetic and suitable for local development, demos, and tests. No real credentials, passwords, tokens, or private contact details are included. User emails use `@example.com`, and phone values are clearly non-routable placeholders.

## Migration order

Migrations are applied in filename order:

1. `migrations/0001_initial_schema.sql` creates enums, tables, constraints, and indexes.
2. `migrations/0002_rls_policies.sql` adds helper functions, enables RLS on every table, grants least-privilege access, and defines policies.
3. `migrations/0003_functions_and_triggers.sql` adds user/profile triggers, updated-at triggers, result and registration workflows, fixture generation, standings recalculation, and notification helpers.
4. `seed.sql` loads synthetic users, games, statistic definitions, teams, players, team members, tournaments, registrations, matches, results, scorecards, standings, audit logs, and notifications.

`seed.sql` uses stable UUIDs and `ON CONFLICT` handling so it can be re-applied safely in local development.

## Running locally

The Supabase CLI and Docker are required for the local stack. They are not currently installed in this environment, so these migrations and seed data have not been executed against a local database here.

When the CLI and Docker are available from the project root, run:

```bash
supabase start
supabase db reset
```

`supabase db reset` recreates the local database, applies all migrations, and loads `seed.sql`.

To apply migrations to a linked Supabase project instead:

```bash
supabase link --project-ref <your-project-ref>
supabase db push
```

`supabase db push` applies pending migrations only. It does not load `seed.sql` into a remote project.

## Access model

Six roles are stored in the `user_roles` enum: `super_admin`, `tournament_admin`, `match_official`, `team_manager`, `player`, and `public`.

Public readers can access public tournaments and their matches, verified results, standings, teams, verified players, and active games. Private player email and phone values are not selectable through the public player relation; administrators and the owning player can retrieve them only through controlled server-side flows.

Administrators manage core entities, approve or reject registrations and results, generate fixtures, and recalculate standings. Officials can submit results only for matches assigned to them. Team managers can view and manage their own team registrations and team data. Players can view and update only their own profile and player record.

## Edge Function

`functions/submit-result/index.ts` is a Deno-style, Hono-free POST handler. It validates the request body, forwards the caller's bearer token through supabase-js, calls the `submit_match_result` RPC, and returns JSON.

Configure these environment values for the function:

```bash
SUPABASE_URL
SUPABASE_ANON_KEY
```

`SUPABASE_PUBLISHABLE_KEY` is accepted as a fallback for the publishable key. The function uses the caller's JWT so database authorization is enforced by RLS and the security-definer RPC.
