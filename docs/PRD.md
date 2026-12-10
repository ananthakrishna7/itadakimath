# Itadakimath — Product Requirements Document v2

| | |
|---|---|
| Status | Draft for review |
| Version | 2.0 (supersedes [v1](archive/PRD_v1.md)) |
| Owner | Ananthakrishnan Balajee |
| Last updated | 2026-12-10 |
| Related | [Roadmap](ROADMAP.md) · [Markets](MARKETS.md) · [Self-hosting](SELF_HOSTING.md) · [Architecture](ARCHITECTURE.md) · [Decisions](adr/README.md) |

## 1. Vision

Itadakimath (いただきマス — *itadakimasu*, "let's eat", plus *math*) is an open, self-hostable
**personal food operating system** for personal and household use, run on your own server. It runs the everyday food
loop for you: what you buy becomes what's in your kitchen, which becomes what you plan and eat,
which keeps you on target and within budget. It does this with as little typing as possible, in
the language you actually use.

![The food loop](diagrams/the-food-loop.png)

## 2. Problem

Food decisions involve four things at once: nutrition, what's at home, money, and time. Today these
live in separate tools:

- **Calorie trackers** know what you ate, but not what's in your fridge or what it cost.
- **Budget apps** know how much you spent on food, but not what you bought or whether it was nutritious.
- **Recipe and meal-plan apps** assume a family that cooks, and ignore your pantry, your budget and your targets.
- **Pantry apps** need manual entry, so people stop using them within weeks.

Newer apps have started linking receipts, pantry and recipe suggestions, but they are early,
rarely include a real food budget or nutrition targets, and almost none can be self-hosted. No
mature product closes the whole loop.

People who are short on time feel this most: working adults and students living alone, who mix
convenience-store food, eating out and quick cooking. They end up throwing food away, overspending,
and missing simple nutrition targets such as protein.

## 3. Product principles

1. **Close the loop.** Every input should update everything it touches. One receipt updates pantry,
   budget and tomorrow's plan.
2. **Near-zero effort.** Receipts, plans and the pantry pre-fill logging. Typing is the fallback.
3. **Honest numbers.** Nutrition estimates carry confidence and source. No fake precision.
   Deterministic math is never delegated to AI.
4. **Market-aware, not just translated.** Food data, stores, units and receipt formats come from
   [market packs](MARKETS.md). Language is a separate, independent setting.
5. **The user owns the data.** Self-hostable, exportable, deletable. AI memory is visible and confirmable.
6. **Nutrition support, not medicine.** No diagnosis or treatment claims.
7. **Human approval before money moves.** Nothing is ever purchased automatically without explicit approval.

## 4. Target users

### Launch focus (P0–P2)

| Persona | Context | Jobs to be done |
|---|---|---|
| **Haruka, 29, office worker in Tokyo** | Lives alone, works late, lunch from a konbini or a nearby restaurant, cooks two or three times a week, fridge often has forgotten vegetables | "Tell me what to eat tonight using what I already have, under ¥800, with enough protein." "Show me where my food money goes." |
| **Ren, 21, university student** | Small room, rice cooker and one burner, tight monthly allowance, irregular schedule | "Keep me fed on ¥1,200 a day without eating konbini onigiri every meal." "Stop me wasting the vegetables I bought." |
| **Priya, 31, foreign resident in Japan** | Engineer, reads limited Japanese, cooks her home cuisine with local ingredients | "Read my Japanese receipts in English." "Map Japanese ingredient names to the ones I know, and estimate nutrition for my family recipes." |
| **Sam, 35, self-hoster** | Runs a home server with Grocy and other tools; privacy-minded; any country | "Run it myself with my own AI key or local models, and connect it to the tools I already use." |

### Later

- Indian households and students (India market pack, Tamil/Hindi locales, quick-commerce).
- Families and shared households.
- People with medically supervised diets (only with professional-review paths).

## 5. Goals and non-goals

**Goals**

- G1: A user can go from a photographed receipt to an updated pantry and budget in under 60 seconds.
- G2: Logging a typical meal takes under 10 seconds when the food came from the plan, the pantry or a receipt.
- G3: Daily plans respect allergies and restrictions 100% of the time, and budget and targets within a stated tolerance.
- G4: Every feature runs on a small home server, with bring-your-own or fully local AI.
- G5: EN and JA are first-class from day one, and a new locale or market pack needs no code changes in the core.

**Non-goals (for now)**

- Medical diagnosis, treatment plans, or disease-specific diets.
- Automated purchasing or payments.
- Competing on the size of a generic food database or on photo-only calorie counting.
- Desktop apps. Web plus mobile only.
- A hosted service, paid tiers or monetisation ([ADR 0012](adr/0012-self-hosted-personal-use.md)).
- Re-building a general household organiser (calendar, chores); integrate with one instead.
- Social features, public recipe feeds, or coaching marketplaces.

## 6. Key user journeys

1. **Onboarding (about 3 minutes).** Pick a language and a market. Answer a short form (age, height,
   weight, sex for calculation, activity). Then describe your eating life in free text; Itadakimath
   proposes facts and you confirm them. → [sequence](diagrams/seq-conversational-onboarding.png)
2. **Receipt to pantry.** Photograph a supermarket or konbini receipt and review the matched lines.
   Pantry, expiry dates and budget update in one step. → [sequence](diagrams/seq-receipt-to-pantry.png)
3. **Plan the next days.** Ask for a plan for the next few days with a daily budget. It uses expiring
   items first, mixes cooking, leftovers, konbini and eating out, and lists the gaps to buy.
   → [sequence](diagrams/seq-meal-plan-generation.png)
4. **Cook.** "Cooked the curry, 2 servings, 1 for tomorrow." The pantry is decremented, leftovers are
   added, and today's journal is filled. → [sequence](diagrams/seq-cook-recipe.png)
5. **Log what you ate.** One tap from the plan or pantry, or free text such as "salmon onigiri and
   salad chicken from 7-Eleven". Rate fullness later.
6. **Reflect.** A weekly view of nutrition against targets, spend against budget, food wasted, and
   what kept you full.
7. **Ask.** "I have a cold, what should I eat tonight with what I have?" The answer uses the pantry,
   your health context and the guardrails. → [sequence](diagrams/seq-ai-request.png)

## 7. Functional requirements

IDs are stable. **Phase**: P0 = self-hosted preview, P1 = mobile beta, P2 = v1.0 community release,
L = later. See [ROADMAP.md](ROADMAP.md).

### 7.1 Accounts and identity (ACC)

| ID | Requirement | Phase |
|---|---|---|
| FR-ACC-001 | Email + password sign-up and sign-in (argon2id), with session tokens that can be revoked per device | P0 |
| FR-ACC-002 | OIDC sign-in, so self-hosters can plug in their own identity provider | P0 |
| FR-ACC-003 | Sign in with Apple and Google (via the instance's own OIDC provider configuration) | L |
| FR-ACC-004 | Single-user mode for self-hosting (first user is admin; registration can be closed) | P0 |
| FR-ACC-005 | Password reset by email (self-hosted: SMTP optional; admin reset otherwise) | P0 |
| FR-ACC-006 | Multiple users on one self-hosted instance, each with isolated data | P0 |

### 7.2 Profile, goals and targets (PROF)

| ID | Requirement | Phase |
|---|---|---|
| FR-PROF-001 | Profile: birth date, sex for calculation (incl. "unspecified"), height, weight, activity level, occupation type, household size, cooking skill, kitchen equipment | P0 |
| FR-PROF-002 | Deterministic BMI, BMR (Mifflin-St Jeor), TDEE and a daily calorie target; macro targets (protein, carbs, fat, fiber) and a salt target | P0 |
| FR-PROF-003 | Goals (lose, maintain, gain, muscle, general wellness) with an optional target weight and date, and a safe rate cap | P0 |
| FR-PROF-004 | Weight history; targets recalculated from it, and later adjusted based on the actual weight trend | P0 / L (adaptive) |
| FR-PROF-005 | Dietary restrictions with type and severity (allergy, intolerance, religious, lifestyle). Allergies are hard constraints everywhere | P0 |
| FR-PROF-006 | Likes and dislikes for ingredients, foods, recipes and cuisines | P0 |
| FR-PROF-007 | Conversational onboarding: free text → proposed facts → user confirms each one | P0 |

### 7.3 Markets, food data and units (MKT)

| ID | Requirement | Phase |
|---|---|---|
| FR-MKT-001 | Each user has one market, chosen independently of UI language | P0 |
| FR-MKT-002 | Market packs ship nutrition reference data, packaged/convenience food items, unit conversions (e.g. 合, 大さじ), receipt-parsing rules and currency | P0 |
| FR-MKT-003 | Japan pack and a Global fallback pack | P0 |
| FR-MKT-004 | Ingredient aliases per locale, plus personal aliases learned from corrections | P0 |
| FR-MKT-005 | Barcode (GTIN) lookup against market items and Open Food Facts | P1 |
| FR-MKT-006 | Users can add a custom food item with nutrition from the label (label photo → fields) | P0 manual / P1 photo |
| FR-MKT-007 | Pack data updates without an app release (versioned packs) | P2 |
| FR-MKT-008 | India pack | L |

### 7.4 Recipes and nutrition estimation (REC)

| ID | Requirement | Phase |
|---|---|---|
| FR-REC-001 | Create and edit recipes: ingredients with quantity and unit, steps, servings, time, difficulty, cuisine and region tags | P0 |
| FR-REC-002 | Paste free text or a URL → structured recipe (AI parse), for the user to review | P0 |
| FR-REC-003 | Nutrition per serving calculated deterministically from ingredient data; AI only fills gaps (unknown ingredient, missing quantity). Each value has a source and a confidence | P0 |
| FR-REC-004 | Low-confidence estimates are visibly flagged and can be corrected | P0 |
| FR-REC-005 | Search recipes across languages (an alias in EN or JA finds the same recipe) | P0 |
| FR-REC-006 | Favourites | P0 |
| FR-REC-007 | Ingredient substitution suggestions that respect restrictions | P1 |

### 7.5 Receipts (RCPT)

| ID | Requirement | Phase |
|---|---|---|
| FR-RCPT-001 | Upload a receipt image (web) or capture one with the camera (mobile) | P0 web / P1 mobile |
| FR-RCPT-002 | Extract store, date, line items (name, quantity, price, discounts), tax and total using the market pack's receipt rules | P0 |
| FR-RCPT-003 | Match lines to ingredients or food items, with confidence; non-food lines are recognised and excluded from the pantry | P0 |
| FR-RCPT-004 | Review screen: fix matches, quantities and storage location, choose lines to add to the pantry; corrections become personal aliases | P0 |
| FR-RCPT-005 | Confirming writes pantry events and an expense in one transaction | P0 |
| FR-RCPT-006 | Validation: line totals must reconcile with the receipt total, within a tolerance, or the receipt is flagged | P0 |
| FR-RCPT-007 | Receipt images are kept only for a period the user chooses (default: deleted after confirmation) | P0 |
| FR-RCPT-008 | OCR engine can be swapped: local OCR or a BYOK vision model | P0 |
| FR-RCPT-009 | Optional auto-confirm for high-confidence receipts | P2 |

### 7.6 Pantry and inventory (INV)

| ID | Requirement | Phase |
|---|---|---|
| FR-INV-001 | Inventory items with quantity, unit, storage location (pantry, fridge, freezer), expiry date and opened date | P0 |
| FR-INV-002 | Every quantity change is an append-only event (purchased, consumed, cooked, adjusted, discarded, expired, synced) | P0 |
| FR-INV-003 | Default expiry estimated from the item category when none is given | P0 |
| FR-INV-004 | Low-stock threshold and expiring-soon views; daily expiry job | P0 |
| FR-INV-005 | Record discards for food-waste reporting | P0 |
| FR-INV-006 | Quick adjust ("used half the cabbage") by text | P1 |
| FR-INV-007 | Depletion prediction from consumption history | L |

### 7.7 Planning and cooking (PLAN)

| ID | Requirement | Phase |
|---|---|---|
| FR-PLAN-001 | Generate a plan of 1–7 days. Each meal slot is cook, leftover, konbini/packaged, or eat-out | P0 |
| FR-PLAN-002 | Hard constraints: allergies, restrictions, equipment, the user's time windows | P0 |
| FR-PLAN-003 | Scoring: uses expiring pantry items first, fits the daily budget, fits targets, variety, satiety history | P0 (rules) / P1 (satiety) |
| FR-PLAN-004 | Each meal shows estimated cost, kcal, protein, and a short "why" | P0 |
| FR-PLAN-005 | Swap a meal or regenerate a day; constraints are re-checked on every change | P0 |
| FR-PLAN-006 | Shopping list for plan gaps and low stock | P0 |
| FR-PLAN-007 | Cook a recipe: the pantry is decremented, leftovers are created, and the journal is optionally filled, in one transaction | P0 |
| FR-PLAN-008 | AI can explain the plan and suggest alternatives, but cannot bypass constraints | P1 |

### 7.8 Journal and health context (JRN)

| ID | Requirement | Phase |
|---|---|---|
| FR-JRN-001 | Log a meal by: tap from plan, tap from pantry, free text, voice (transcribed), photo, barcode | P0 text, plan, pantry / P1 voice, photo, barcode |
| FR-JRN-002 | Free-text and photo entries are parsed into items with confidence, for the user to review | P0 |
| FR-JRN-003 | Record the place (home, konbini, restaurant, work) and optional cost; eating-out cost becomes an expense | P0 |
| FR-JRN-004 | Satiety: hunger before, fullness after, when hunger returned, energy and mood (1–5) | P0 |
| FR-JRN-005 | Symptoms linked to meals (e.g. bloating, acidity, fatigue), with severity | P1 |
| FR-JRN-006 | Temporary health context (cold, recovery, stress, menstrual phase, exam week, travel) adjusts suggestions; it requires health-context consent | P1 |
| FR-JRN-007 | Journal drafts work offline on mobile and sync without duplicates | P1 |

### 7.9 Budget and spending (BUD)

| ID | Requirement | Phase |
|---|---|---|
| FR-BUD-001 | Monthly food budget with allocations (grocery, eating out, convenience, delivery) | P0 |
| FR-BUD-002 | Expenses from receipts, the journal (eating out) and manual entry | P0 |
| FR-BUD-003 | Remaining budget per month and per day, and the pace against the budget | P0 |
| FR-BUD-004 | Cost per meal and cost per 10 g of protein insights | P1 |

### 7.10 Reports (RPT)

| ID | Requirement | Phase |
|---|---|---|
| FR-RPT-001 | Weekly: calories and protein against targets, spend against budget, logging streak | P0 |
| FR-RPT-002 | Monthly: nutrition trends, spend by category, food waste, most repeated foods, satiety observations | P1 |
| FR-RPT-003 | Export reports as CSV | P1 |

### 7.11 Food memory and AI assistant (AI)

| ID | Requirement | Phase |
|---|---|---|
| FR-AI-001 | The assistant answers food questions using only whitelisted tools over the user's own data | P0 |
| FR-AI-002 | AI provider is configurable: an OpenAI-compatible API, the Anthropic API, or local Ollama; per-instance and per-user keys | P0 |
| FR-AI-003 | Food memory: facts extracted from chats and journals start as candidates and become active only when the user confirms them | P1 |
| FR-AI-004 | Users can view, edit and delete every memory; deleting one removes its embedding too | P1 |
| FR-AI-005 | Every AI action is recorded in an audit log (model, tools, validation result), without storing raw input by default | P0 |
| FR-AI-006 | Output validation: allergens re-checked, numbers recomputed deterministically, medical-claim filter | P0 |
| FR-AI-007 | Bilingual and mixed-language input (EN/JA); the answer is in the user's chosen language | P0 |
| FR-AI-008 | Usage limits and a per-user AI spend cap (self-hosted: configurable) | P0 |
| FR-AI-009 | LINE as a chat and logging channel | P2 |

### 7.12 Integrations (INT)

| ID | Requirement | Phase |
|---|---|---|
| FR-INT-001 | Grocy: two-way inventory sync | P0 |
| FR-INT-002 | Mealie and Tandoor: recipe import | P0 / P1 |
| FR-INT-003 | KitchenOwl: shopping-list sync | L |
| FR-INT-004 | Integration credentials are encrypted at rest and can be revoked | P0 |
| FR-INT-005 | Itadakimath exposes its own MCP server so personal AI assistants can read and write pantry, journal and plans, scoped by user consent | L |
| FR-INT-006 | Apple HealthKit and Android Health Connect: weight and activity | L |
| FR-INT-007 | Grocery cart preparation with explicit approval (no automated payment) | L |
| FR-INT-008 | OpenFamily: push shopping-list gaps and planned meals; read budget categories | P2 |

### 7.13 Localization (I18N)

| ID | Requirement | Phase |
|---|---|---|
| FR-I18N-001 | Every UI string uses translation keys; EN and JA are complete at launch | P0 |
| FR-I18N-002 | Language is independent of market and device language | P0 |
| FR-I18N-003 | Dates, numbers, currency and units are formatted per locale and market | P0 |
| FR-I18N-004 | Japanese search: kana/kanji/romaji-tolerant matching for foods and ingredients | P0 |
| FR-I18N-005 | Community-contributed locales without core changes | P1 |

### 7.14 Data rights and privacy (DATA)

| ID | Requirement | Phase |
|---|---|---|
| FR-DATA-001 | Full data export (JSON + CSV + images) | P0 |
| FR-DATA-002 | Account deletion with a 14-day grace period, then hard deletion of user data, embeddings and files → [sequence](diagrams/seq-data-deletion.png) | P0 |
| FR-DATA-003 | Separate, revocable consents: AI processing, food memory, health context, receipt image retention | P0 |
| FR-DATA-004 | Self-hosted installs send no telemetry by default; an anonymous install ping is opt-in | P0 |

### 7.15 Notifications (NOTIF)

| ID | Requirement | Phase |
|---|---|---|
| FR-NOTIF-001 | In-app reminders: expiring items, log nudges, satiety follow-up | P0 |
| FR-NOTIF-002 | Push without a central service: Web Push (VAPID) for the PWA, UnifiedPush on Android, own APNs/FCM keys for self-built apps | P1 |
| FR-NOTIF-003 | Quiet hours and per-type opt-out | P1 |

### 7.16 Self-hosting and operations (OPS)

| ID | Requirement | Phase |
|---|---|---|
| FR-OPS-001 | One `docker compose up` deploy (API + worker + Postgres), with optional Ollama → [deployment](diagrams/deployment-selfhosted.png) | P0 |
| FR-OPS-002 | Runs on a small home server (2 vCPU, 4 GB RAM without local LLM) | P0 |
| FR-OPS-003 | Automatic database migrations on upgrade; documented backup and restore | P0 |
| FR-OPS-004 | Admin settings page: AI provider, OCR engine, registration, SMTP, market packs | P0 |
| FR-OPS-005 | Health and readiness endpoints; structured logs | P0 |

## 8. Non-functional requirements

| Area | Requirement |
|---|---|
| Privacy | Health-related data is opt-in and minimised. Raw AI prompts are not stored by default. Receipt images expire. Every user-owned row is deletable through a cascade from `users` |
| Security | OWASP ASVS L2 as the target; argon2id; per-device sessions; secrets encrypted at rest; rate limiting; dependency and secret scanning in CI |
| Performance | API p95 < 300 ms for non-AI reads; receipt processed in < 20 s p95 with hosted OCR; plan generation < 5 s (rules) |
| Offline | Mobile journal and pantry adjustments work offline and sync idempotently (`client_id`, `Idempotency-Key`) |
| Accessibility | WCAG 2.2 AA on web; platform accessibility APIs on mobile; dynamic type |
| Portability | Postgres-only state (plus object storage); no vendor-specific services in the core |
| Scale path | Schema rules (UUIDv7, `user_id` everywhere, reference data separate) keep future sharding by user cheap. See [ADR 0002](adr/0002-postgres-pgvector.md) |
| Reliability | Single node; documented backup/restore; offline-first mobile hides short outages |
| Observability | Structured JSON logs, request IDs, AI run audit; optional OpenTelemetry export |
| Licensing | Code AGPL-3.0-or-later, docs CC BY 4.0 ([ADR 0008](adr/0008-license-agpl.md)) |

## 9. AI safety rules

1. AI never decides allergens, restrictions, budget arithmetic, BMI/BMR/TDEE or inventory quantities.
   Deterministic code does, and re-checks every AI output.
2. Nutrition values from AI are labelled as estimates with a confidence score.
3. No diagnosis, treatment or disease-specific claims. Serious symptoms lead to a recommendation to
   see a medical professional.
4. Health context and food memory need explicit consent, and are never used for anything other than the user's own recommendations.
5. Tools are whitelisted and scoped to the requesting user. Write tools need user confirmation.
6. Every AI run is auditable (model, prompt version, tools called, validation outcome).

## 10. Success metrics (product quality)

| Metric | Target |
|---|---|
| Days with at least one log, per active user per week | ≥ 4 |
| Share of active users who confirm at least one receipt per week | ≥ 50% |
| Receipt line-item extraction accuracy (test set) | ≥ 90% |
| Plan acceptance (plans activated / plans generated) | ≥ 40% |
| Allergen violations in generated plans | 0 |
| Median time to log a meal from the plan or pantry | < 10 s |

## 11. Risks

| Risk | Impact | Mitigation |
|---|---|---|
| Receipt OCR accuracy on dense Japanese receipts | Core loop breaks | Early test set; review screen; personal aliases; swappable engines |
| Convenience-store product data churns weekly | Stale nutrition | Label/barcode capture, user contributions, versioned packs |
| AI cost per user | Users face API bills | Rules-first planning, caching, small or local models for parsing, spend caps |
| Scope creep across many domains | Nothing ships | Strict phase scope; every feature must serve the loop |
| Health-data sensitivity | Trust and legal risk | Consent model, minimisation, deletion, no medical claims |
| Solo-maintainer bandwidth | Slow progress | Self-hosted first; modular monolith; community packs and locales |

## 12. Open questions

1. Which OCR engine is the default for self-hosting: a local model or a BYOK vision LLM?
2. How far should convenience-store data be contributed by the community, and how is it moderated?
3. Will households (shared pantry, separate journals) be needed before P2?
4. Should the mobile app support several servers at once (e.g. home and a family member's instance)?
5. What is the minimum viable LINE experience for P2: logging only, or planning too?
