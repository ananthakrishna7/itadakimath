# Itadakimath（いただきマス）

*Itadakimasu* ("let's eat") + *math*: the honest numbers behind every meal.

**An open, self-hostable personal food operating system.** Itadakimath runs your everyday food loop:
what you buy becomes what's in your kitchen, which becomes what you plan and eat, which keeps you on
target and within budget. It takes very little typing, and works in English and Japanese.

![The food loop](docs/diagrams/the-food-loop.png)

> **Status: working prototype (P0 web slice).** No release yet. The docs below are the source of truth;
> the code implements the core loop. See the [roadmap](docs/ROADMAP.md) and [what's built](#whats-in-the-prototype).

## What it does

- **Receipt → pantry → budget:** photograph a receipt; Itadakimath updates the pantry, expiry dates and food budget in one step.
- **Plans from what you have:** meal plans that use up expiring items, fit a daily budget and your nutrition targets, and mix cooking, leftovers, konbini and eating out.
- **Low-effort logging:** log from the plan or pantry with one tap, or in free text or (soon) by voice or photo.
- **Satiety and habits:** learn what keeps *you* full, with AI memories you confirm, edit or delete.
- **Honest nutrition:** computed from reference data (e.g. Japan's MEXT tables). Estimates show their source and confidence.
- **Markets, not just languages:** food data, units and receipt formats come from market packs (Japan, Global; more to come).
- **Yours to run:** self-host with Docker, bring your own AI key or use local models with Ollama, and connect Grocy and Mealie.

## Run it locally

Requirements: Node 24, pnpm (via corepack), Docker.

```bash
pnpm install
pnpm db:up                                   # Postgres (pgvector) in Docker
pnpm build                                   # build shared packages
ITM_OPEN_REGISTRATION=true pnpm dev          # API on :4000 (migrates + seeds on start), web on :5173
```

Open http://localhost:5173, create an account (the first one becomes admin), set your targets, then
**Receipts → Add a receipt → Use a sample receipt** to see the whole loop.

Demo data: `pnpm seed:demo` creates **demo@itadakimath.test / itadakimath-demo**, a solo office worker
in Tokyo with two weeks of receipts, cooking, konbini lunches, satiety ratings, food waste and a budget.
Re-running resets that account only.

To open it from a phone on the same network, run the web dev server on all interfaces
(`pnpm --filter @itadakimath/web dev -- --host 0.0.0.0`) and browse to `http://<your-computer's-LAN-IP>:5173`.
This is a development server: only do this on a network you trust.

Production-style single process (API serves the built web app on :4000):

```bash
pnpm build && pnpm start
```

Tests: `pnpm test` (unit) and `pnpm test:integration` (needs the Docker Postgres; uses an `itadakimath_test` database).

### What's in the prototype

| Works now | Not yet |
|---|---|
| Accounts with sessions (first user is admin) | OIDC, password reset |
| Profile → BMI/BMR/TDEE, calorie, protein and salt targets | Adaptive targets |
| Japan market pack (seed ingredients, konbini items, recipes, expiry defaults) | Full MEXT import, barcode lookup |
| Receipt **text** → parsed, matched lines → review → pantry + expense in one step; learns your corrections | Photo OCR / AI parsing (needs a provider) |
| Pantry with expiry, use, throw away (event history) | Low-stock thresholds |
| Next-meal suggestions scored by expiring stock, pantry coverage, targets and budget | Multi-day meal plans, shopping list |
| Cook a recipe → pantry deducted (cooked rice from raw rice) + journal entry | Leftovers |
| Journal (bought food, pantry, manual) with satiety ratings; konbini/eating-out cost → budget | Voice/photo logging, symptoms |
| Monthly budget, daily allowance, spending by category | Reports |
| EN / JA throughout | Other locales |

Nutrition values are rounded approximations based on Japan's MEXT food composition tables and are not
individually verified; konbini items are generic examples.

## Documentation

| | |
|---|---|
| Product | [PRD](docs/PRD.md) · [Roadmap](docs/ROADMAP.md) · [MVP scope](docs/MVP_SCOPE.md) · [Self-hosting](docs/SELF_HOSTING.md) · [Markets](docs/MARKETS.md) |
| Architecture | [Architecture](docs/ARCHITECTURE.md) · [Domain model](docs/DOMAIN_MODEL.md) · [Database schema](docs/DATABASE_SCHEMA.md) · [API](docs/API_SPEC.md) · [AI](docs/AI_ARCHITECTURE.md) · [Multilingual](docs/MULTILINGUAL_STRATEGY.md) |
| Decisions | [ADRs](docs/adr/README.md) |
| Diagrams | [docs/diagrams](docs/diagrams) (Mermaid sources + rendered PNGs; `scripts/render-diagrams.sh`) |
| Contributing | [CONTRIBUTING.md](CONTRIBUTING.md) |

## Planned stack

pnpm + Turborepo monorepo · Hono API on Node 22 · PostgreSQL + pgvector · React + Vite web ·
Expo (React Native) mobile with native Swift/Kotlin modules · Astro product site.
The reasons are in the [ADRs](docs/adr/README.md).

## Health note

Itadakimath provides nutrition information and planning support, not medical advice. It does not
diagnose or treat any condition.

## License & editions

- **Code:** [GNU AGPL v3.0 or later](LICENSE) (`AGPL-3.0-or-later`). You may self-host, modify and
  redistribute Itadakimath. If you run a modified version as a network service, you must make your
  modified source available to its users.
- **Docs:** [CC BY 4.0](docs/LICENSE.md).
- **Name:** the Itadakimath name and logo are not covered by the licence; forks should use their own name.
- **Use:** Itadakimath is built for self-hosting and personal or household use. There is no hosted service.

Versions published before the license change remain available under the MIT license.
