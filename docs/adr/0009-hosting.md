# 0009 — Hosting for Itadakimath Cloud

- Status: **Withdrawn** by [0012](0012-self-hosted-personal-use.md): no hosted edition is planned. Kept for history.
- Date: 2026-12-10

## Context
Self-hosted deployments are covered by Docker Compose. The managed edition needs a hosting decision
for compute, managed Postgres (with pgvector and, ideally, pg_bigm), object storage, regions
(Japan first) and availability targets.

## Options to evaluate
- Containers on a managed platform (e.g. Cloud Run, Fly.io, ECS) + managed Postgres (e.g. Cloud SQL, RDS/Aurora, Neon, Supabase).
- A self-managed VPS or Kubernetes cluster (cheaper; more operations work).

## Decision criteria
Japan region; pgvector + Japanese search extension support; point-in-time recovery; standby
failover; cost at 100 / 1,000 / 10,000 users; operations burden for one person; portability (the
same containers as self-hosting).
