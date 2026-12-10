# 0004 — Expo / React Native with native Swift and Kotlin modules

- Status: Accepted
- Date: 2026-12-10

## Context
The product wants apps that feel native on each platform, and must stay maintainable for one
developer. Japanese text input (IME) must work flawlessly. Platform features matter: camera receipt
capture, home-screen widgets, HealthKit / Health Connect, Live Activities. Flutter draws its own
widgets and adds Dart. Fully native apps would mean three implementations of every feature (iOS,
Android, web).

## Decision
Build `apps/mobile` with **Expo (React Native, New Architecture)**:
- UI renders real platform views (UIKit / Android Views), so text input and IME are native.
- `expo prebuild` generates the real `ios/` and `android/` projects. We start with Continuous Native Generation and config plugins; we can commit and hand-edit the projects later if needed.
- Platform-specific features are **Expo Modules written in Swift and Kotlin** (receipt camera with document detection, widgets, HealthKit / Health Connect).
- Use Expo UI (SwiftUI / Jetpack Compose components) and `.ios.tsx` / `.android.tsx` files where platform conventions differ.
- Expo Router for navigation, using native stack and tab components.
- Shared logic and contracts come from `packages/*`.

## Consequences
- One TypeScript codebase for most of the app; native code only where it adds real value.
- We must design deliberately for each platform's conventions instead of shipping identical screens.
- Push uses Web Push (PWA), UnifiedPush, or the builder's own APNs/FCM credentials; there is no project relay ([SELF_HOSTING](../SELF_HOSTING.md)).
