# Foundation Stack

## Goals

NutriPilot needs to feel quick in the browser, keep API latency low, and stay ready for large nutrition, pantry, grocery, and preference datasets.

## Chosen foundation

- TypeScript everywhere for shared contracts and faster refactors.
- React/Vite web app for a fast, responsive client.
- Fastify API for lower overhead than a conventional Express server.
- MongoDB for user profiles, meals, recipes, journal entries, inventory, and procurement data.
- Redis for cache, rate-limit support, and future job coordination.
- Chroma-compatible vector store behind a small interface so retrieval can move later.

## Why Fastify instead of strict Express

The app is still MERN-compatible because it keeps MongoDB, React, and Node. Fastify replaces only the Express layer. That gives stronger route schemas, fast JSON handling, and a plugin model that fits a modular API. If a strict MERN requirement appears later, the route modules can be mounted in Express with limited product impact.

## Initial service boundaries

- `apps/web`: the user-facing dashboard and future planning workflows.
- `apps/api`: API routes, config, cache, database, AI, and vector adapters.
- `docs`: product, architecture, and AI/data notes.

## Large-data posture

Start with MongoDB collections organized by user-owned domain objects:

- users and preferences
- recipes and ingredients
- food journal entries
- pantry inventory
- meal plans
- grocery price snapshots
- AI interaction traces and retrieval documents

Indexes should be added alongside the first concrete models. Expected early indexes: user ID plus date, user ID plus item status, normalized ingredient name, and created/updated timestamps. Vector data should stay outside core user documents so embedding refreshes do not rewrite operational records.

## Caching posture

Use Redis for data that is expensive, repeated, and safe to expire:

- generated meal-plan previews
- grocery price lookups
- normalized nutrition estimates
- public reference data
- AI retrieval snippets

Do not cache private health context without explicit TTLs and deletion paths.
