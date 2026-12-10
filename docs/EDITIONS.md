# Editions

Itadakimath comes in two editions built from **the same code**. There are no feature gates: the
self-hosted edition has every feature. The managed edition adds *operations*, meaning things you'd
otherwise run yourself.

| | Self-hosted | Itadakimath Cloud (planned) |
|---|---|---|
| License | AGPL-3.0-or-later | Same code |
| Features | All | All |
| Hosting, upgrades, backups | You | Managed |
| AI | Bring your own key (OpenAI-compatible, Anthropic) or local Ollama | Bundled, no setup |
| Receipt OCR | Local OCR model or your own vision-model key | Hosted pipeline tuned for receipts |
| Push notifications | Free shared relay (rate-limited, content-free) or UnifiedPush | Included, higher limits |
| LINE channel | Bring your own LINE Official Account | Included |
| Market pack updates | Pull new pack versions on upgrade | Continuous updates |
| Data location | Wherever you run it | Region chosen per market |
| Telemetry | None by default; opt-in anonymous install ping | Service analytics per the privacy policy |

## Bring your own AI

Admin settings (or environment variables) choose a provider for each purpose:

```env
# Chat, parsing and planning explanations
AI_PROVIDER=openai_compatible        # openai_compatible | anthropic | ollama
AI_BASE_URL=http://ollama:11434/v1   # any OpenAI-compatible endpoint
AI_API_KEY=                          # empty for local Ollama
AI_MODEL_CHAT=
AI_MODEL_PARSE=
AI_MODEL_VISION=                     # used for receipt/photo parsing when OCR_ENGINE=vision
EMBEDDINGS_MODEL=

# Receipt OCR
OCR_ENGINE=local                     # local | vision | hosted
AI_MONTHLY_SPEND_CAP_USD=10          # per instance; per-user caps in admin settings
```

Users on a shared instance can optionally supply their own keys. These are stored encrypted, and
used instead of the instance key.

Every AI feature degrades gracefully when no provider is configured:
- planning falls back to the rules engine
- journal entry falls back to manual entry
- receipts fall back to manual line entry

## Push notifications for self-hosted installs

Apple and Google only deliver pushes from the holder of the app's signing credentials. Store builds
of the mobile app therefore register with a **relay** run by the project:

1. The server sends the relay a *content-free* wake-up (device token + opaque ID).
2. The relay forwards it through APNs or FCM.
3. The app wakes, fetches the actual notification content from **your** server over HTTPS, and displays it.

The relay never sees food, health or budget data. Android users can choose **UnifiedPush** instead
(e.g. with ntfy) and avoid Google services entirely. Rate limits on the shared relay keep it free
to run.

## Mobile apps and self-hosting

The official iOS and Android apps let you enter a server URL at sign-in. One app serves
self-hosted instances and Cloud alike.

## Trademark

"Itadakimath" is a trademark. Forks are welcome under the AGPL, but must use a different name and
logo, and third-party hosted services may not be called "Itadakimath".
