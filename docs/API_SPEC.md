# API specification

The **source of truth** is the Zod schemas in `packages/contracts`. The OpenAPI 3.1 document is
generated from them (`/openapi.json`, browsable at `/docs` on non-production instances). This page
defines conventions and the endpoint map.

## Conventions

| Topic | Rule |
|---|---|
| Base path | `/v1` |
| Auth | `Authorization: Bearer <session token>` (mobile) or the HttpOnly `itm_session` cookie (web, with CSRF token header `X-CSRF-Token`) |
| Content | JSON (`application/json`); uploads use `multipart/form-data` |
| IDs | UUIDv7 strings |
| Time | RFC 3339 with offset; dates as `YYYY-MM-DD` in the user's timezone |
| Money | `{ "amount": "1280.00", "currency": "JPY" }` (decimal string) |
| Pagination | Cursor-based: `?limit=50&cursor=<opaque>` → `{ items, next_cursor }` |
| Filtering | Explicit query params per endpoint (`from`, `to`, `status`, `q`) |
| Idempotency | `Idempotency-Key` header is accepted on all `POST`s and **required** on mobile-originated creates; replays return the original response for 24 h |
| Async work | `202 Accepted` + resource with `status`; clients poll the resource or receive a push |
| Errors | RFC 9457 problem details: `{ type, title, status, code, detail, params, errors[] }`. `code` is a stable i18n key, e.g. `receipt.totals_mismatch` |
| Localization | `Accept-Language` overrides the user locale for server-rendered strings |
| Rate limits | `429` with `Retry-After`; stricter limits on AI and upload endpoints |
| Versioning | Additive changes within `/v1`; breaking changes go to `/v2` |

## Endpoint map

### Auth and account
| Method | Path | Purpose | FR |
|---|---|---|---|
| POST | /v1/auth/register | Create account (when registration is open) | ACC-001 |
| POST | /v1/auth/login | Email + password → session | ACC-001 |
| GET | /v1/auth/oidc/{provider}/start · /callback | OIDC sign-in | ACC-002 |
| POST | /v1/auth/logout | Revoke current session | ACC-001 |
| GET | /v1/me · PATCH /v1/me | Account, locale, market, timezone | ACC, MKT-001 |
| GET | /v1/me/sessions · DELETE /v1/me/sessions/{id} | Manage devices | ACC-001 |
| GET/PUT | /v1/me/consents | Read and update consents | DATA-003 |
| POST | /v1/me/export | Request data export (202) | DATA-001 |
| POST · DELETE | /v1/me/deletion | Request / cancel account deletion | DATA-002 |
| POST | /v1/devices | Register push token | NOTIF-002 |

### Profile and targets
| Method | Path | Purpose | FR |
|---|---|---|---|
| GET · PUT | /v1/profile | Profile | PROF-001 |
| POST | /v1/profile/measurements | Add weight | PROF-004 |
| GET | /v1/profile/targets | Current BMI/BMR/TDEE/macros (computed) | PROF-002 |
| CRUD | /v1/goals | Goals | PROF-003 |
| CRUD | /v1/restrictions | Dietary restrictions | PROF-005 |
| CRUD | /v1/preferences | Likes and dislikes | PROF-006 |
| POST | /v1/onboarding/chat | Free text → proposed facts | PROF-007 |

### Food and recipes
| Method | Path | Purpose | FR |
|---|---|---|---|
| GET | /v1/foods/search?q= | Search ingredients and food items across locales | I18N-004 |
| GET | /v1/foods/barcode/{gtin} | Barcode lookup | MKT-005 |
| POST | /v1/foods | Custom food item (label) | MKT-006 |
| CRUD | /v1/recipes | Recipes | REC-001 |
| POST | /v1/recipes/parse | Text or URL → draft recipe | REC-002 |
| POST | /v1/recipes/{id}/nutrition | Recompute nutrition | REC-003 |
| PUT · DELETE | /v1/recipes/{id}/favorite | Favourite | REC-006 |

### Receipts
| Method | Path | Purpose | FR |
|---|---|---|---|
| POST | /v1/receipts | Upload image (202, status `uploaded`) | RCPT-001 |
| GET | /v1/receipts · /v1/receipts/{id} | List, detail with lines | RCPT-002 |
| PATCH | /v1/receipts/{id}/lines/{line_id} | Correct a line | RCPT-004 |
| POST | /v1/receipts/{id}/confirm | Write pantry events + expense | RCPT-005 |
| POST | /v1/receipts/{id}/discard | Discard | RCPT |

### Pantry
| Method | Path | Purpose | FR |
|---|---|---|---|
| GET | /v1/inventory?location=&status=&expiring_within_days= | List | INV-001/004 |
| POST | /v1/inventory | Add item manually | INV-001 |
| PATCH | /v1/inventory/{id} | Edit metadata (location, expiry) | INV-001 |
| POST | /v1/inventory/{id}/events | Adjust / consume / discard (creates event) | INV-002/005 |
| GET | /v1/inventory/{id}/events | History | INV-002 |

### Journal
| Method | Path | Purpose | FR |
|---|---|---|---|
| GET | /v1/journal?from=&to= | Entries with items | JRN-001 |
| POST | /v1/journal | Create (text, from_plan, from_pantry, voice transcript, photo) | JRN-001/002 |
| PATCH · DELETE | /v1/journal/{id} | Edit / delete | JRN |
| POST | /v1/journal/{id}/confirm | Confirm parsed items | JRN-002 |
| PUT | /v1/journal/{id}/satiety | Satiety log | JRN-004 |
| CRUD | /v1/symptoms | Symptom logs | JRN-005 |
| GET · POST · PATCH | /v1/health-states | Health context (current via `?active=true`) | JRN-006 |

### Planning and cooking
| Method | Path | Purpose | FR |
|---|---|---|---|
| POST | /v1/meal-plans/generate | Generate a draft | PLAN-001–004 |
| GET | /v1/meal-plans?status= · /v1/meal-plans/{id} | List / detail | PLAN |
| POST | /v1/meal-plans/{id}/activate · /discard | Lifecycle | PLAN |
| POST | /v1/meal-plans/{id}/items/{item_id}/swap | Swap a meal | PLAN-005 |
| GET · PATCH | /v1/shopping-list | Shopping list | PLAN-006 |
| POST | /v1/cook-sessions | Cook a recipe (one transaction) | PLAN-007 |

### Budget and reports
| Method | Path | Purpose | FR |
|---|---|---|---|
| GET · PUT | /v1/budgets/{YYYY-MM} | Budget + allocations | BUD-001 |
| GET | /v1/budgets/{YYYY-MM}/status | Spent, remaining, daily pace | BUD-003 |
| CRUD | /v1/expenses | Expenses | BUD-002 |
| GET | /v1/reports/weekly?week= · /monthly?month= | Reports | RPT-001/002 |

### AI and memory
| Method | Path | Purpose | FR |
|---|---|---|---|
| POST | /v1/ai/chat | Message → answer (SSE streaming with `Accept: text/event-stream`) | AI-001/007 |
| GET | /v1/ai/conversations · /{id} | History | AI-001 |
| GET | /v1/food-memories?status= | List memories | AI-003/004 |
| PATCH · DELETE | /v1/food-memories/{id} | Confirm, reject, edit, delete | AI-003/004 |
| GET | /v1/ai/usage | Usage and spend against cap | AI-008 |

### Integrations
| Method | Path | Purpose | FR |
|---|---|---|---|
| GET · POST | /v1/integrations | List / connect (Grocy, Mealie, Tandoor) | INT-001/002/004 |
| DELETE | /v1/integrations/{id} | Revoke | INT-004 |
| POST | /v1/integrations/{id}/sync | Trigger a sync (202) | INT-001 |

### Admin (self-hosted instance)
| Method | Path | Purpose | FR |
|---|---|---|---|
| GET · PUT | /v1/admin/settings | AI provider, OCR engine, registration, SMTP | OPS-004 |
| GET · POST | /v1/admin/market-packs | Installed packs / install or upgrade | MKT-002 |
| GET | /v1/admin/users | Users on the instance | ACC-006 |

### Operations
| Method | Path | Purpose |
|---|---|---|
| GET | /health | Liveness |
| GET | /health/ready | DB reachable, migrations applied, queue running |
| GET | /openapi.json | Generated spec |

## Example: confirm a receipt

```http
POST /v1/receipts/0193b2c1-.../confirm
Idempotency-Key: 6f0c...
Content-Type: application/json

{ "lines": [ { "id": "0193b2c1-...", "add_to_inventory": true, "storage_location": "fridge" } ] }
```

```json
{
  "receipt": { "id": "0193b2c1-...", "status": "confirmed" },
  "inventory_events_created": 9,
  "expense": { "id": "0193b2c2-...", "category": "grocery", "amount": { "amount": "2148.00", "currency": "JPY" } },
  "budget_status": { "month": "2026-12", "remaining": { "amount": "21352.00", "currency": "JPY" } }
}
```

Error example:

```json
{
  "type": "/problems/receipt-totals-mismatch",
  "title": "Receipt lines don't add up to the total",
  "status": 422,
  "code": "receipt.totals_mismatch",
  "params": { "lines_total": "2048.00", "receipt_total": "2148.00" }
}
```
