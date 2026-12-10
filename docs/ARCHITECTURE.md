# Itadakimath architecture

Decisions behind this document are recorded in [ADRs](adr/README.md). Product scope is in [PRD.md](PRD.md).

## 1. Goals

- **One codebase, two editions:** self-hosted and Cloud run the same containers ([EDITIONS.md](EDITIONS.md)).
- **Small footprint:** a self-hosted install is API + worker + Postgres. No Redis, broker or vector database is required.
- **Market-aware:** country-specific behaviour is data in [market packs](MARKETS.md).
- **AI as a constrained layer:** deterministic code owns numbers and constraints, and AI parses, ranks and explains ([AI_ARCHITECTURE.md](AI_ARCHITECTURE.md)).
- **Room to grow:** a modular monolith now, with clean seams for extracting services later.

## 2. System context

![System context](diagrams/system-context.png)

## 3. Containers

![Containers](diagrams/containers.png)

| Container | Tech | Responsibility |
|---|---|---|
| `apps/api` | Node 22, Hono, Zod, Drizzle | HTTP API, auth, all domain modules; also serves `apps/web` static files when self-hosted |
| worker (same image) | pg-boss | Receipt OCR and parsing, AI parsing, embeddings, integration sync, expiry checks, reports, deletion |
| `apps/web` | React, Vite, TanStack Query | Full web client |
| `apps/mobile` | Expo / React Native + Swift/Kotlin modules | iOS and Android clients, offline journal |
| `apps/site` | Astro | Product website, docs, waitlist |
| PostgreSQL | 16+, pgvector, pg_trgm, (pg_bigm) | All state, the job queue and embeddings |
| Object storage | S3-compatible, or a local volume | Receipt and food photos, export archives |

## 4. Repository layout

![Monorepo layout](diagrams/monorepo-layout.png)

```text
apps/
  api/            Hono server; src/modules/<module>/{routes,service,repo,jobs}.ts
  web/            React + Vite
  mobile/         Expo app; modules/ for Swift/Kotlin Expo Modules
  site/           Astro
packages/
  contracts/      Zod schemas → OpenAPI + typed client (single source of API truth)
  db/             Drizzle schema + migrations (implements DATABASE_SCHEMA.md)
  nutrition-core/ BMI/BMR/TDEE, unit conversion, nutrition aggregation (pure, shared with clients)
  market-packs/   JP, GLOBAL (+ _template)
  i18n/           message catalogs (en, ja), formatting helpers
  ui-tokens/      colours, typography, spacing for web, mobile and site
infra/            docker compose, Dockerfiles, deploy examples
docs/             PRD, ADRs, diagrams
```

## 5. API modules

The API is a **modular monolith**:
- Each module owns its tables, and exposes a service interface to other modules.
- Cross-module calls go through services, never through another module's tables.
- Long or external work goes to jobs.

| Module | Owns | Key operations |
|---|---|---|
| identity | users, auth_identities, sessions, devices, consents | register, login, sessions, consents, admin |
| profile | user_profiles, body_measurements, health_goals, nutrition_targets, dietary_restrictions, food_preferences | profile CRUD, target calculation (via nutrition-core) |
| food | ingredients, aliases, food_items, nutrition_*, unit_conversions, recipes | search, recipe CRUD, nutrition computation |
| markets | markets, expiry_defaults (+ pack loading) | pack install and upgrade, market lookups |
| receipts | receipts, receipt_lines | upload, process (job), review, confirm |
| inventory | inventory_items, inventory_events | adjust, consume, expiry job, waste |
| journal | journal_entries, journal_items, satiety_logs, symptom_logs, health_states | log, parse, confirm |
| planning | meal_plans, meal_plan_items, cook_sessions, shopping_list_items | generate, activate, swap, cook |
| budget | budgets, budget_allocations, expenses | budget, expenses, remaining |
| reports | reports | weekly/monthly generation (job) |
| ai | ai_runs, conversations, conversation_messages | orchestrator, tools, validation, audit |
| memory | food_memories, embeddings | extract, confirm, retrieve |
| integrations | integration_connections, integration_sync_runs, external_refs | connect, sync (job) |
| data | data_requests | export, deletion |

**Transactions that span modules** (confirming a receipt, cooking a recipe, confirming a journal
entry) run in one Postgres transaction, coordinated by the initiating module's service. They call
other services with a shared transaction handle. These are the only places where module boundaries
share a transaction.

## 6. Key flows

| Flow | Diagram |
|---|---|
| Receipt → pantry + budget | ![Sequence: receipt to pantry](diagrams/seq-receipt-to-pantry.png) |
| Meal plan generation | ![Sequence: meal plan generation](diagrams/seq-meal-plan-generation.png) |
| Cook a recipe (one transaction) | ![Sequence: cook recipe](diagrams/seq-cook-recipe.png) |
| AI request with tools, validation and audit | ![Sequence: ai request](diagrams/seq-ai-request.png) |
| Conversational onboarding | ![Sequence: conversational onboarding](diagrams/seq-conversational-onboarding.png) |
| Grocy two-way sync | ![Sequence: grocy sync](diagrams/seq-grocy-sync.png) |
| Account deletion | ![Sequence: data deletion](diagrams/seq-data-deletion.png) |

## 7. Lifecycles

| Entity | Diagram |
|---|---|
| Receipt | ![Lifecycle: receipt](diagrams/lifecycle-receipt.png) |
| Inventory item | ![Lifecycle: inventory item](diagrams/lifecycle-inventory-item.png) |
| Meal plan | ![Lifecycle: meal plan](diagrams/lifecycle-meal-plan.png) |
| Journal entry | ![Lifecycle: journal entry](diagrams/lifecycle-journal-entry.png) |
| Food memory | ![Lifecycle: food memory](diagrams/lifecycle-food-memory.png) |
| User account | ![Lifecycle: user account](diagrams/lifecycle-user-account.png) |

## 8. Cross-cutting concerns

- **AuthN:** opaque session tokens (hashed in the DB) for web (HttpOnly cookie) and mobile (secure storage); OIDC for self-hosters; Apple/Google in Cloud.
- **AuthZ:** every repository function takes `userId` and scopes queries. Admin role only for instance settings.
- **Validation:** Zod at the edge (`packages/contracts`); database constraints as the last line of defence.
- **Idempotency:** `Idempotency-Key` header on mutating mobile calls; `client_id` on journal entries.
- **Jobs:** pg-boss queues per job type, with retries, backoff and dead-letter; jobs are idempotent by key.
- **Files:** uploads go through the API (size and type checked, EXIF stripped) into object storage; signed URLs for reads; retention enforced by a job.
- **Secrets:** integration credentials and user AI keys are encrypted with an instance key (`ITM_ENCRYPTION_KEY`); Cloud uses KMS.
- **Observability:** pino JSON logs with request IDs; `/health` and `/health/ready`; optional OpenTelemetry.
- **i18n:** server returns message keys + params for user-facing errors; clients render them ([MULTILINGUAL_STRATEGY.md](MULTILINGUAL_STRATEGY.md)).
- **Security CI:** lint, type-check, tests, dependency audit, secret scanning.

## 9. Deployment

Self-hosted: one compose file with a reverse proxy,
`itadakimath-api`, `itadakimath-worker` (same image), `postgres` (pgvector image) and, optionally,
`ollama`. Migrations run on API start behind an advisory lock.

Cloud: same images. The hosting decision is deferred ([ADR 0009](adr/0009-hosting.md)).

![Self-hosted deployment](diagrams/deployment-selfhosted.png)
