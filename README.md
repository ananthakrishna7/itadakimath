# Itadakimath（いただきマス）

*Itadakimasu* ("let's eat") + *math*: the honest numbers behind every meal.

**An open, self-hostable personal food operating system.** Itadakimath runs your everyday food loop:
what you buy becomes what's in your kitchen, which becomes what you plan and eat, which keeps you on
target and within budget. It takes very little typing, and works in English and Japanese.

![The food loop](docs/diagrams/the-food-loop.png)

> **Status: design / prototype.** No release yet. The product and architecture docs below are the
> current source of truth. Code is coming next. See the [roadmap](docs/ROADMAP.md).

## What it does

- **Receipt → pantry → budget:** photograph a receipt; Itadakimath updates the pantry, expiry dates and food budget in one step.
- **Plans from what you have:** meal plans that use up expiring items, fit a daily budget and your nutrition targets, and mix cooking, leftovers, konbini and eating out.
- **Low-effort logging:** log from the plan or pantry with one tap, or in free text or (soon) by voice or photo.
- **Satiety and habits:** learn what keeps *you* full, with AI memories you confirm, edit or delete.
- **Honest nutrition:** computed from reference data (e.g. Japan's MEXT tables). Estimates show their source and confidence.
- **Markets, not just languages:** food data, units and receipt formats come from market packs (Japan, Global; more to come).
- **Yours to run:** self-host with Docker, bring your own AI key or use local models with Ollama, and connect Grocy and Mealie.

## Documentation

| | |
|---|---|
| Product | [PRD](docs/PRD.md) · [Roadmap](docs/ROADMAP.md) · [MVP scope](docs/MVP_SCOPE.md) · [Editions](docs/EDITIONS.md) · [Markets](docs/MARKETS.md) |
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
- **Name:** "Itadakimath™" is a trademark and is not licensed for use by forks or third-party hosted services.
- **Editions:** Itadakimath is designed to be fully self-hostable. A managed edition (Itadakimath Cloud)
  is planned; it runs the same code with hosting, backups and bundled AI handled for you.

Versions published before the license change remain available under the MIT license.
