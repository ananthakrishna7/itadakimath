# NutriPilot

AI-powered personal food operating system for planning meals, learning preferences, managing pantry inventory, and turning nutrition goals into realistic grocery and cooking decisions.

## Vision

NutriPilot combines nutrition planning, behavioral learning, multilingual AI, grocery procurement, inventory management, budgeting, and health-aware recommendations into a single platform.

## What this foundation adds

- TypeScript monorepo using pnpm workspaces.
- Fast React/Vite web app with a responsive dashboard shell.
- Fast Node API using Fastify, MongoDB, Redis-backed caching, and typed config.
- AI/vector integration points for function calling and Chroma-compatible retrieval.
- Docker Compose services for MongoDB, Redis, and Chroma.
- CI, lint, TypeScript, formatting, and environment templates.

## Stack direction

This is MERN-compatible, but not strict MERN: MongoDB, React, and Node are here, while Fastify replaces Express for the API because the backend should stay low-latency under load. If strict Express is preferred later, the route and plugin boundaries keep that swap contained.

- Web: React, Vite, TypeScript, lucide icons.
- API: Fastify, TypeScript, Zod, Pino logging.
- Data: MongoDB for operational data, Redis for hot-path caching.
- AI/RAG: OpenAI-style tool/function calls, plus a vector-store interface with Chroma support.

## Is MERN enough for AI and large data?

Yes. A MERN/Node backend can call model APIs, pass JSON-schema tools for function calling, run background jobs, and connect to vector databases. Chroma is not Python-only; it has a TypeScript client for client/server mode. Python can still be added later for model training, batch ETL, or specialized nutrition ML, but it is not required for the web/API layer.

For large volume, the important design choice is not MERN vs Python. It is keeping operational data, cache, vector retrieval, and AI orchestration separate enough to scale independently.

## Core Features

- Personalized nutrition planning
- Custom recipe nutrition estimation
- Multilingual voice and text support
- Pantry and inventory management
- Grocery price comparison
- Automated procurement workflows
- Food journaling and symptom tracking
- Health-state-aware meal planning
- Budget optimization
- Restaurant planning

## MVP

1. User Profile Engine
2. Nutrition Engine
3. Recipe Management
4. Food Journal
5. Inventory Tracking
6. Meal Planning
7. Budget Optimization

## Local development

```bash
pnpm install
pnpm dev
```

Start infrastructure locally:

```bash
docker compose up -d
```

Copy `.env.example` to `.env` and set API keys when using AI calls.

## Project layout

```text
apps/web       React/Vite dashboard
apps/api       Fastify API and service adapters
docs           Product, architecture, and AI/data notes
```

## Long-Term Goal

Become an AI nutrition concierge that automatically manages food decisions, purchasing, inventory, health context, and dietary goals.

## Health note

NutriPilot should treat nutrition output as decision support, not medical advice. Health-condition-aware recommendations need sources, safety checks, user consent, and professional review paths before production use.
