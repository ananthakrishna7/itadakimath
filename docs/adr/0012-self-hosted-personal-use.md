# 0012 — Self-hosted, personal use; no managed edition

- Status: Accepted
- Date: 2026-12-10

## Context
Earlier drafts planned a free self-hosted edition plus a paid managed edition. A broader review of
existing projects found that open-source household tools (for example OpenFamily, AGPL: pantry,
meal planner, budget, shopping, a Japanese UI, integrations) already cover much of the household
side well. Running a hosted service also brings operations, compliance and support work that
doesn't fit the project's goals.

## Decision
Itadakimath is a **self-hosted, personal and household** project. No hosted edition or paid tier
is planned.
- Every feature must work on a home server with bring-your-own or local AI.
- Notifications use self-hostable mechanisms (Web Push, UnifiedPush, or your own APNs/FCM credentials). There is no project-run relay.
- Focus on what household organisers don't do: **receipt → pantry, nutrition targets, a food journal with satiety, and plans that balance nutrition, pantry and budget**.
- Integrate rather than duplicate: Grocy, Mealie, Tandoor, and **OpenFamily** (shopping list, meal plan, budget categories) as integration targets.

The licence stays **AGPL-3.0-or-later** ([0008](0008-license-agpl.md)).

## Consequences
- [0009](0009-hosting.md) is withdrawn.
- Cloud-only requirements are dropped or rewritten (hosted OCR, bundled AI, Apple/Google sign-in, managed pack updates).
- P2 becomes a community v1.0 release rather than a managed launch.
- The product website becomes a project/docs site (no waitlist).
