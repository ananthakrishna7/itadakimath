# 0010 — Supersede the PR #18 bootstrap stack

- Status: Accepted
- Date: 2026-12-10

## Context
Draft PR #18 scaffolded a pnpm monorepo with Fastify, MongoDB, Redis, Chroma and a React/Vite
dashboard. Its contents contradicted the then-current docs (FastAPI, PostgreSQL, Flutter). It also
had issues: the Chroma client was constructed with options its pinned version ignores; the meal
planner was hardcoded; there was no lockfile.

## Decision
Don't merge PR #18. Reuse its good parts (pnpm workspace layout, TypeScript base config, ESLint and
Prettier setup, CI shape, Vitest patterns, Fastify-inject-style route tests ported to Hono's
`app.request`) in a fresh scaffold that follows ADRs 0001–0007.

## Consequences
- MongoDB, Chroma and Fastify are removed; Redis becomes optional.
- A new scaffold PR follows once these docs are accepted.
