# 0011 — Rename the project to Itadakimath

- Status: Accepted
- Date: 2026-12-10

## Context
The working name "NutriPilot" was already in use by several nutrition apps in the App Store, an
earlier (lapsed) US trademark existed for nutrition software, and the matching .com, .app, .jp and
.io domains were registered. Launching under that name would invite confusion and a weak or
indefensible trademark.

## Decision
Rename the project to **Itadakimath** (いただきマス): *itadakimasu*, the phrase said before a
meal, plus *math*, the honest numbers behind every meal (nutrition, pantry, budget). In katakana
the closing マス also reads as "box/grid", a nod to bento and planners.

At the time of the decision: no App Store (US/JP) or GitHub projects used the name, the .com,
.app and .jp domains were unregistered, and web searches found no product by that name. Trademark
searches in Japan (J-PlatPat) and the US (USPTO) for classes 9 and 42 remain to be done before filing.

## Consequences
- Repositories, docs, diagrams and identifiers are renamed (`itadakimath-api`, `ITM_` env prefix, `itm_session` cookie).
- GitHub keeps redirects from the old repository URLs.
- Earlier history and PR #18 still use the old name.
