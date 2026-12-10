# 0003 — Hono (TypeScript, Node) for the API

- Status: Accepted
- Date: 2026-12-10

## Context
The team (one person) wants TypeScript end to end, and doesn't yet know Fastify. The API needs
schema validation, OpenAPI output and a typed client for web and mobile. The AI work is LLM API
calls and tool orchestration, not model training, so Python is not required.

## Decision
Use **Hono** on Node.js 24 LTS with:
- `@hono/zod-openapi` so route schemas are Zod definitions in `packages/contracts` and OpenAPI is generated from them
- Hono's typed RPC client (and the OpenAPI spec for anything else)
- a modular monolith: one deployable with module boundaries; workers run from the same image in worker mode

## Alternatives considered
- **Fastify**: mature and fast (2016, OpenJS Foundation). Equally viable; Hono chosen for a smaller API surface, web-standard Request/Response, and the typed client.
- **Express 5**: weaker TypeScript and validation story.
- **NestJS**: more structure than a solo project needs.
- **FastAPI (Python)**: a second language, with no shared types with the clients. It can be added later as a worker for specialised ML (e.g. OCR models) behind the job queue.

## Implementation note (prototype, 2026-12-10)
Node 24 LTS is used (Node 22 is in maintenance). Hono is pinned to the 4.13 line: 5.0 shipped two days
before the prototype and will be adopted after it settles.

## Consequences
- Hono is younger than Fastify, but it relies on web standards and keeps a small surface, so migrating off it would be inexpensive.
- One language across API, web and mobile; contracts are shared in code.
