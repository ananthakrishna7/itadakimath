# 0005 — React + Vite web app, Astro product site

- Status: Accepted
- Date: 2026-12-10

## Decision
- `apps/web`: **React + Vite** single-page app. It is behind sign-in, so it needs no server rendering. It's served as static files by the API container in self-hosted installs.
- `apps/site`: **Astro** marketing and docs site (EN/JA), mostly static with small interactive islands; it shares `packages/i18n` and `packages/ui-tokens`.
- No desktop app for now. The web app is installable as a PWA, and a Tauri wrapper can be considered later.

## Consequences
- Two different build stacks, but each is the simplest fit for its job.
- The waitlist form on the site posts to a small endpoint, or to a third-party form service until Cloud exists.
