# 0001 — Monorepo with pnpm workspaces and Turborepo

- Status: Accepted
- Date: 2026-12-10

## Context
Itadakimath has an API, a web app, a mobile app and a product website. They share Zod contracts,
nutrition math, translation catalogs and design tokens. One maintainer works on all of them.

## Decision
One repository with **pnpm workspaces** (`apps/*`, `packages/*`) and **Turborepo** for task
caching and affected-only builds. Native iOS and Android code lives inside `apps/mobile` as Expo
modules. No separate repositories for web, mobile or site.

![Monorepo layout](../diagrams/monorepo-layout.png)

## Consequences
- Shared packages need no publishing or versioning; one PR can change the API and its clients together.
- CI must filter by changed paths to stay fast (`turbo run --filter=...[origin/main]`).
- pnpm's strict `node_modules` occasionally needs `node-linker=hoisted` for React Native tooling. This is scoped to `apps/mobile` if needed.
- Business strategy is kept **outside** this public repo.
