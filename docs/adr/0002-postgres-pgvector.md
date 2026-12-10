# 0002 — PostgreSQL + pgvector as the only database

- Status: Accepted
- Date: 2026-12-10

## Context
The domain is relational: recipes ↔ ingredients ↔ nutrition, inventory ↔ ingredients, receipts →
lines → inventory events → expenses, plans → items → journal. Several flows must be atomic (cooking
decrements the pantry and writes the journal; confirming a receipt writes the pantry and an
expense). The AI layer needs per-user semantic retrieval over food memories. The PR #18 bootstrap
used MongoDB plus Chroma.

## Decision
**PostgreSQL 16+** is the single source of truth, with these extensions:
- `pgvector` (HNSW indexes) for embeddings, kept in a separate `embeddings` table
- `pg_trgm` for fuzzy search
- `pg_bigm` for Japanese n-gram search where available (fallback: `pg_trgm` on normalised kana)
- `citext` for case-insensitive emails

Background jobs use **pg-boss** (Postgres-backed queue), so Redis is optional. Access goes through
**Drizzle ORM**, and migrations are checked in.

Self-hosted and Cloud editions use the **same schema**. MongoDB and Chroma are dropped.

## Scale path
Hundreds or thousands of users are trivial for one Postgres node. The design rules below keep
growth an operations exercise rather than a rewrite:

1. Every user-owned table has `user_id` and is reachable by `ON DELETE CASCADE` from `users`.
2. Primary keys are **UUIDv7**: time-ordered, so there is no global sequence to coordinate when sharding.
3. Reference data (`ingredients`, `food_items`, `nutrition_*`, `markets`) is separate from user data
   and read-mostly, so it can be replicated everywhere.
4. No cross-user joins in request paths.
5. Embeddings live in their own table and can move to a dedicated vector store behind the same interface.
6. Only widely supported extensions in the core.

Stages: one primary → read replicas (reports, analytics) → time-partitioned event tables
(`inventory_events`, `ai_runs`) → shard by `user_id` (Citus) or a Postgres-compatible distributed
database (e.g. Aurora, AlloyDB, CockroachDB, YugabyteDB). High-availability targets are a hosting
concern ([0009](0009-hosting.md)): standby replicas with automatic failover, and an offline-first
mobile client to hide brief outages.

## Consequences
- One database to back up and restore: self-hosting stays simple.
- Japanese full-text search depends on extension availability at the host. Normalisation in the app keeps a portable fallback.
- Event-sourced inventory needs projection logic. `inventory_items.quantity` is maintained transactionally from events.
