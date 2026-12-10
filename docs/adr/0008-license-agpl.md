# 0008 — AGPL-3.0-or-later for code, CC BY 4.0 for docs, trademark for the name

- Status: Accepted (implemented in PR #19)
- Date: 2026-12-10

## Context
Itadakimath is fully self-hostable. (A managed edition was planned at the time; it was dropped in
[0012](0012-self-hosted-personal-use.md), and the licence stays the same.) A permissive license lets
anyone run a modified copy as a closed hosted service. The project has a single copyright holder, so
it can relicense now at no cost.

## Decision
- Code: **GNU AGPL v3.0 or later**: OSI-approved; network use of a modified version requires offering its source.
- Docs: **CC BY 4.0**.
- The **"Itadakimath" name and logo** are trademarks and are not covered by either license.
- A **CLA** (CLA Assistant) will be required before the first outside contribution is merged, so App Store distribution and future dual licensing stay possible.

## Consequences
- Commits before the switch remain MIT; they contain documentation only.
- Some organisations avoid AGPL dependencies. That's acceptable for an end-user application.
