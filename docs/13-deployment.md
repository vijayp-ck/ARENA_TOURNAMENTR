# 13 — Deployment

## Deployment modes

| Mode | Intended use | Requirements |
| --- | --- | --- |
| Local demo | Developer walkthroughs and demos | Node 20+, npm install; no external services |
| Static web app | Host the Vite production bundle | Built assets from `npm run build`; web server/SPA routing |
| Supabase-backed web app | Persistent multi-user deployment | Supabase project, migrations, RLS, RPC, seed data |
| MCP server | Agent-assisted read-only inspection | Node 20+, `tsx`, MCP source files |
| Unreal Engine 5.9 extension | Optional separate demo module | Unreal Engine 5.9 toolchain; not needed for web app |

## Environment variables

From `.env.example`:

| Variable | Purpose |
| --- | --- |
| `VITE_DATA_MODE` | `local` for synthetic `localStorage`; `supabase` for PostgreSQL mode |
| `VITE_SUPABASE_URL` | Supabase project URL used by the client |
| `VITE_SUPABASE_ANON_KEY` | Public anon key; RLS is mandatory |
| `VITE_ENABLE_REALTIME` | Optional realtime flag |
| `VITE_DEMO_AUTOLOGIN` | Optional demo convenience flag; disable outside demos |
| `SUPABASE_ACCESS_TOKEN` | Tooling token; never expose to browser |
| `SUPABASE_PROJECT_REF` | Tooling project reference; never expose as a secret value |

Supabase mode is selected only when:

```bash
VITE_DATA_MODE=supabase
VITE_SUPABASE_URL=<project-url>
VITE_SUPABASE_ANON_KEY=<anon-key>
```

Do not place service-role keys or tokens in `VITE_*` variables.

## Build and static hosting

```bash
npm install
npm run lint
npm run typecheck
npm run test
npm run build
```

The build script runs `tsc -b && vite build`. Serve the generated static assets from any SPA-capable host with history fallback to `index.html`. No host-specific URL is assumed here.

`npm run verify` additionally runs the MCP smoke check; it is not a deployment command by itself.

## Supabase-backed setup (target)

1. Create a Supabase project and record project reference in local tooling configuration only.
2. Apply the PostgreSQL schema, constraints, indexes, RLS policies, and RPC functions from `supabase/migrations/` in a real Supabase project.
3. Seed only synthetic users, games, teams, matches, and results.
4. Validate seed data with `npm run data:validate`.
5. Configure client environment variables with `VITE_DATA_MODE=supabase`.
6. Verify RLS with role-specific checks before exposing the app.
7. Publish fixtures and results only through authorized RPC operations.

Migrations, functions, and seed scripts are present under `supabase/`, but no Supabase deployment has been executed for this documentation.

## MCP deployment

```bash
npm run mcp:start
npm run mcp:check
```

Run the MCP server as a local process registered in the canonical OpenCode V1 config. Expose only the read-only tools described in [08-mcp-server.md](08-mcp-server.md). Do not add SQL or write tools for convenience.

## Rollout and rollback

| Stage | Check |
| --- | --- |
| Pre-build | Required commands executed with observed results |
| Pre-release | Synthetic data verified; no secrets in bundle or config |
| Deploy | Static assets or server process started |
| Smoke | Public read journey, role login, fixture generation, standings read |
| Rollback | Redeploy previous immutable asset bundle; restore previous database snapshot only from synthetic/test data |

Never roll back by mutating production competition data without an audited recovery plan.

## Environment limitations

Docker, Supabase CLI, and Claude Code CLI are not installed; Python `pip` is broken. Therefore:

- no container image build is claimed,
- no Supabase CLI migration/local stack run is claimed,
- no Claude compatibility verification is claimed,
- no pip-based deployment tooling is claimed.

## Unreal Engine 5.9 extension

`unreal-extension/` is optional and separate. It must not be a dependency for web build, web runtime, or MCP startup.

## Verification status

This is a deployment procedure, not a deployment record. No production deployment, migration application, or runtime smoke test was executed as part of this documentation task.
