# 01 — Executive summary

## Purpose

ARENA LEAGUE is an esports tournament management platform that lets administrators configure competitions, accept registrations, generate deterministic fixtures, operate matches, verify results, and publish standings. Players, team managers, officials, administrators, and the public each receive a role-appropriate view of the same competition data.

## Problem

Tournament operations commonly fail at handoffs: duplicate fixtures, ambiguous bracket advancement, inconsistent standings, unclear result ownership, and uncontrolled access to administrative data. ARENA LEAGUE addresses these by centralizing domain rules in a pure engine, enforcing role boundaries, and making every generated match reproducible.

## Scope

- Six roles: `super_admin`, `tournament_admin`, `match_official`, `team_manager`, `player`, and `public`.
- Four formats: `single_elimination`, `double_elimination`, `round_robin`, and `group_stage_knockout`.
- Fixture options covering byes, third-place matches, double-elimination bracket resets, home/away round robins, and group qualifiers.
- Verified result advancement and standings with configurable points and tie-breakers.
- Local synthetic demo mode and Supabase PostgreSQL mode with RLS and RPC.
- A read-only MCP server for safe agent-assisted inspection and calculation.
- Optional, separate Unreal Engine 5.9 extension that is not required by the web app.

## Differentiators

| Differentiator | Value |
| --- | --- |
| Deterministic fixture engine | Same inputs and options produce the same match IDs and structure |
| Pure, immutable domain core | Fixture generation and advancement are testable without UI, network, or database dependencies |
| Role-first data access | Public browsing and privileged operations are separated by RBAC and Supabase RLS |
| Safe agent integration | MCP tools are read-only and never expose arbitrary SQL or write actions |
| Demo parity | Synthetic `localStorage` data supports a full walkthrough without external services |

## High-level architecture

The web client uses React 18, Vite, TypeScript, Tailwind CSS, React Router, TanStack Query, React Hook Form, Zod, Recharts, and Lucide. Domain logic lives in `src/modules/tournament/` and `src/modules/standings/`. Persistence is either a local adapter or Supabase. The MCP server consumes the same domain rules through read-only tools. See [03-architecture.md](03-architecture.md) and [diagrams/system-architecture.mmd](diagrams/system-architecture.mmd).

## Intended outcomes

- Administrators can move from participant list to published bracket without hand-editing match IDs.
- Officials can submit results that are validated before advancing teams.
- Standings reflect only verified results and remain stable under regeneration.
- Public users can follow tournaments without gaining access to private operations.
- Agents can inspect and calculate safely without mutating competition data.

## Non-goals

- Real-money betting, payments, or wagering.
- Arbitrary SQL access through MCP or client-side tools.
- Making the Unreal Engine module a web-app runtime dependency.
- Treating demo accounts or the shared synthetic password as production credentials.
- Claiming unverified deployment, benchmark, or compatibility results.

## Repository snapshot posture

The pure fixture and standings modules, web UI, Supabase SQL package, read-only MCP source, benchmark harness, synthetic-data validator, OpenCode config, and generated Claude compatibility files are present. Docker, Supabase CLI, Claude Code CLI, and working Python `pip` are unavailable, so deployment, Claude runtime, database execution, and benchmark results are not claimed. This document set reports only observed checks.

## Next readings

- Product behavior: [02-product-requirements.md](02-product-requirements.md)
- Data and access control: [04-data-model.md](04-data-model.md), [05-authentication-rbac.md](05-authentication-rbac.md)
- Engine details: [06-fixture-engine.md](06-fixture-engine.md)
- Operations: [13-deployment.md](13-deployment.md), [15-demo-guide.md](15-demo-guide.md)
