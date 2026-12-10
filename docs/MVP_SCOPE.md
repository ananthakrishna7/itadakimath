# MVP scope

The MVP is staged. **P0 (self-hosted preview)** is the first release; **P2 (v1.0)** is the first
stable community release. Full scope per phase is in [ROADMAP.md](ROADMAP.md), and requirements are in
[PRD.md](PRD.md) §7.

## What the MVP must prove

1. The food loop works: receipt → pantry → plan → log → budget, with little effort.
2. Receipt extraction is accurate enough on real Japanese receipts (≥ 90% of line items).
3. People log at least 4 days per week, because logging from the plan or pantry is fast.
4. Plans are trusted: zero allergen violations, and realistic costs and portions for single-person households.

## P0 in scope

- Self-hosted deploy (docker compose), single-user and multi-user instances, OIDC.
- Profile, deterministic targets, goals, restrictions, preferences, conversational onboarding.
- Japan + Global market packs; EN/JA UI; Japanese-aware food search.
- Recipes with computed nutrition, AI parse and gap-filling, confidence labels.
- Receipt upload, review and confirm, written to pantry events + expense in one step.
- Pantry with storage locations, expiry, low stock, waste.
- Rules-based planner (cook, leftover, konbini, eat-out), daily budget, shopping list, cook flow.
- Text journal from plan, pantry or free text; place and cost; satiety rating.
- Monthly budget with categories; weekly report.
- BYOK AI (OpenAI-compatible, Anthropic, Ollama) with tool whitelist, validation, audit, spend caps.
- Grocy sync, Mealie import.
- Export, deletion, consents, no telemetry by default.

## Out of scope for the MVP

- Automated ordering or payments (any purchase needs explicit approval, and cart hand-off is later).
- Medical diagnosis or disease-specific diets.
- Wearables, HealthKit / Health Connect (later).
- Households and family sharing (later).
- Restaurant reservations and ordering.
- Desktop apps.
- Real-time vendor price scraping.

## Build order (P0)

1. Monorepo scaffold, CI, `packages/db` with migrations, `docker compose` (superseding PR #18 — [ADR 0010](adr/0010-supersede-bootstrap-stack.md)).
2. Identity, profile, `nutrition-core` targets (unit-tested).
3. Market packs (JP, GLOBAL) loader; ingredient search with JA normalisation.
4. Recipes + nutrition computation.
5. Pantry + inventory events.
6. Receipts pipeline (OCR engine abstraction, JP rules, review UI).
7. Journal + satiety.
8. Budget + expenses.
9. Planner + shopping list + cook flow.
10. AI orchestrator (providers, tools, validation, audit), then parsing features on top.
11. Reports, export/deletion.
12. Grocy and Mealie integrations.
13. Self-hosting docs, admin settings, release.
