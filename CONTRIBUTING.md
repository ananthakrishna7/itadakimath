# Contributing to Itadakimath

Thanks for your interest! Itadakimath is in the design / prototype stage, so the docs in
[`docs/`](docs) are the best place to start.

## Ground rules

- **License:** contributions are accepted under AGPL-3.0-or-later (code) and CC BY 4.0 (docs).
  A Contributor License Agreement (via CLA Assistant) will be required before outside
  contributions are merged; the bot will prompt you on your first PR.
- **Trademark:** forks are welcome, but must not use the Itadakimath name or logo.
- **Privacy:** never commit real receipts, personal data, API keys or secrets. Anonymise fixtures.
- **Health:** no features or copy that diagnose or treat medical conditions.

## Workflow

1. Open an issue (or comment on one) before large changes.
2. Branch from `main`: `feat/…`, `fix/…`, `docs/…`, `chore/…`.
3. Open a PR. Use a [Conventional Commits](https://www.conventionalcommits.org/) **PR title**; PRs are squash-merged and the title becomes the commit message.
4. CI must pass. The single required check is **`ci-ok`**.
5. Resolve all review conversations before merging.

## Docs and diagrams

- Diagrams are Mermaid sources in `docs/diagrams/*.mmd` with rendered PNGs committed next to them.
- After editing a `.mmd`, run `scripts/render-diagrams.sh docs/diagrams`. It uses a local Chrome if
  present; otherwise Puppeteer downloads one.
- Decisions go in `docs/adr/` as a new numbered ADR. Supersede old decisions; don't rewrite them.

## Market packs and locales

See [docs/MARKETS.md](docs/MARKETS.md#contributing-a-market-pack-or-locale) and
[docs/MULTILINGUAL_STRATEGY.md](docs/MULTILINGUAL_STRATEGY.md#contributing-a-locale).

## Repository rules (for maintainers)

Current (solo maintainer):
- `main` ruleset: no deletion, no force-push, linear history, PR required, **0 approvals**, conversations resolved, squash only.
- Bypass: repository admin role (always).
- Required status check: `ci-ok` (added once this workflow is on `main`).

When a second maintainer joins:
- Require 1 approval + code-owner review; require approval of the most recent push.
- Change the admin bypass mode from `always` to `pull_request`.
- Consider signed commits, a merge queue, and a tag ruleset protecting `v*`.
