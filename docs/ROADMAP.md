# Roadmap

![Roadmap](diagrams/roadmap.png)

Phases are sequenced by learning, not dates. Each phase has a clear scope; requirement IDs refer
to [PRD.md](PRD.md) §7.

## P0 — Self-hosted preview

**Goal:** the whole food loop works end-to-end on a self-hosted install, in English and Japanese.

- Web app (React + Vite), API and worker (Hono, Node), Postgres + pgvector, `docker compose` deploy (FR-OPS-*).
- Accounts, profiles, deterministic targets, restrictions and preferences (FR-ACC-001/002/004/005/006, FR-PROF-*).
- Japan + Global market packs, aliases, unit conversions (FR-MKT-001–004, 006).
- Recipes with deterministic nutrition and AI gap-filling (FR-REC-001–006).
- Receipt upload → review → pantry + expense (FR-RCPT-001–008).
- Pantry with event history, expiry and waste (FR-INV-001–005).
- Rules-based planner, shopping list, cook flow (FR-PLAN-001–007).
- Text journal, place and cost, satiety (FR-JRN-001–004).
- Budget and weekly report (FR-BUD-001–003, FR-RPT-001).
- BYOK AI with audit, validation and spend caps (FR-AI-001/002/005–008).
- Grocy sync and Mealie import (FR-INT-001, 002, 004).
- EN/JA i18n, Japanese search (FR-I18N-001–004).
- Export, deletion, consents, no telemetry (FR-DATA-*).

**Exit:** real-world installs, feedback from self-hosters *and* from people outside the self-hosting
community, and receipt accuracy on a Japanese receipt test set.

## P1 — Mobile beta

**Goal:** daily use on a phone, with near-zero logging effort.

- Expo app for iOS and Android, with native modules for camera/receipt capture (ADR 0004).
- Offline journal drafts and idempotent sync (FR-JRN-007).
- Voice, photo and barcode logging (FR-JRN-001, FR-MKT-005/006).
- Push through the relay, plus UnifiedPush (FR-NOTIF-002/003).
- Food memory with confirm/reject (FR-AI-003/004), satiety-aware planning (FR-PLAN-003, 008).
- Symptoms and health context (FR-JRN-005/006), monthly reports (FR-RPT-002/003).
- Community locales (FR-I18N-005), Tandoor import.

## P2 — Itadakimath Cloud, Japan

**Goal:** a managed edition for people who will never self-host.

- Managed hosting in a Japan region; hosting decision in [ADR 0009](adr/0009-hosting.md).
- Bundled AI and hosted receipt OCR; auto-confirm for high-confidence receipts (FR-RCPT-009).
- Sign in with Apple and Google (FR-ACC-003).
- LINE channel (FR-AI-009).
- Continuous market-pack updates (FR-MKT-007).
- Privacy policy and terms, consent flows, and compliance review for the Cloud edition.

## Later

- India market pack, Tamil and Hindi locales, quick-commerce cart hand-off with approval (FR-MKT-008, FR-INT-007).
- Households: a shared pantry and budget, with separate journals.
- HealthKit / Health Connect (FR-INT-006), adaptive TDEE (FR-PROF-004).
- Itadakimath MCP server for personal AI assistants (FR-INT-005).
- Restaurant planning, depletion prediction (FR-INV-007), KitchenOwl sync (FR-INT-003).
