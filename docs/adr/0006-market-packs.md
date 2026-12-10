# 0006 — Market packs, separate from locale

- Status: Accepted
- Date: 2026-12-10

## Context
Food data, stores, units, receipt formats and currency differ by country, independently of the
language a person speaks. Japan comes first, but the self-hosted edition must be usable anywhere.

## Decision
Model **market** (where you buy and eat) separately from **locale** (UI and assistant language).
Market-specific behaviour is versioned **data** in `packages/market-packs/<code>` that implements a
`MarketPack` interface. Packs at launch: **JP** and **GLOBAL**; **IN** comes later. See [MARKETS.md](../MARKETS.md).

## Consequences
- The core never branches on country codes; new markets are contributions, not forks.
- Each pack must track the data license of every bundled source.
- Receipt-parser fixtures per pack become part of CI.
