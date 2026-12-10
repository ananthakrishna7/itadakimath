# AI architecture

AI in Itadakimath is a **constrained decision layer**, not a chatbot bolted on. It parses messy input,
ranks and explains options, and remembers what the user confirms. Deterministic code owns every
number and every constraint. See [ADR 0007](adr/0007-ai-provider-abstraction.md).

## 1. Responsibilities

| Deterministic code (never AI) | AI |
|---|---|
| BMI, BMR, TDEE, macro targets | Parse free-text meals, recipes and onboarding answers |
| Allergen and restriction filtering | Normalise receipt lines and match them to foods |
| Budget arithmetic, totals reconciliation | Fill nutrition gaps for unknown ingredients (labelled `AI_ESTIMATE`) |
| Inventory quantities and expiry | Explain plans; suggest swaps and substitutions |
| Nutrition aggregation from known data | Extract candidate food memories |
| Plan constraint checking and scoring | Converse in EN/JA (mixed-language input too) |

## 2. Components

```text
apps/api/src/modules/ai/
  providers/     AiProvider interface + adapters (openai_compatible, anthropic)
  orchestrator/  run(purpose, user, input): context → model → tools → validate → audit
  tools/         whitelisted tools (read tools; write tools need user confirmation)
  prompts/       versioned prompt templates per purpose and locale
  validators/    allergen check, numeric recompute, schema check, medical-claim filter
```

### Provider interface

```ts
interface AiProvider {
  chat(req: { system: string; messages: Msg[]; tools?: ToolSchema[]; responseSchema?: JsonSchema }):
    Promise<{ message: Msg; toolCalls: ToolCall[]; usage: Usage }>;
  vision(req: { images: Uint8Array[]; prompt: string; responseSchema?: JsonSchema }): Promise<...>;
  embed(texts: string[]): Promise<number[][]>;
}
```

Configured per purpose (chat, parse, vision, embeddings). Self-hosted: bring your own key or
Ollama ([EDITIONS.md](EDITIONS.md)). Cloud: bundled.

## 3. Request flow

![AI request](diagrams/seq-ai-request.png)

1. **Gate:** check the `ai_processing` consent, rate limit and spend cap.
2. **Context:** targets, restrictions, active health state (if consented), confirmed food memories
   (vector + SQL retrieval, always filtered by `user_id`), today's journal and budget status.
3. **Model:** system prompt (versioned) + context + tool schemas.
4. **Tools:** executed by a whitelist executor, always scoped to the requesting user. Read tools run
   directly. Write tools (create a journal entry, add a pantry item) return a **proposal** that the
   user confirms in the UI.
5. **Validate:**
   - check JSON schema conformance
   - re-check allergens and restrictions against every suggested item
   - recompute numbers from data
   - filter medical claims
   - reject or correct
6. **Audit:** write an `ai_runs` row (provider, model, prompt version, tool calls, validation
   status, safety flags, tokens, latency). Raw input is stored only as a digest by default.

## 4. Tools (initial whitelist)

| Tool | Kind | Purpose |
|---|---|---|
| get_profile_targets | read | Targets and restrictions |
| get_inventory | read | Pantry with expiry |
| search_foods | read | Ingredients and food items (cross-locale) |
| search_recipes | read | Recipes, including the user's own |
| get_budget_status | read | Remaining budget, daily pace |
| get_journal | read | Recent entries and totals |
| get_food_memories | read | Confirmed memories only |
| match_ingredient / match_food_item | read | Used by receipt and journal parsing |
| propose_journal_entry | write-proposal | Draft an entry for user confirmation |
| propose_meal_swap | write-proposal | Suggest a swap (re-validated by the planner) |
| propose_food_memory | write-proposal | Candidate memory |

## 5. Receipt pipeline

![Receipt lifecycle](diagrams/lifecycle-receipt.png)

1. **OCR** (engine per settings):
   - `local`: an on-device or server OCR model with Japanese support
   - `vision`: a BYOK vision model returns structured lines directly
   - `hosted`: the Cloud pipeline
2. **Market rules** (`receiptRules` in the [market pack](MARKETS.md)): detect the store header, tax
   lines, discount lines, quantity notation and half-width katakana abbreviations.
3. **Normalise and match**: the AI maps each line to an ingredient or food item with a confidence. It
   uses personal aliases first, then pack aliases, then fuzzy search.
4. **Validate**: line totals must reconcile with the total (± rounding); quantities must be plausible;
   non-food lines are excluded.
5. **Review**: the user confirms. Corrections become personal `ingredient_aliases`, which improve
   future matches without any model training.

Quality is measured against a fixture set of anonymised receipts per market pack (target ≥ 90%
line-item accuracy).

## 6. Food memory

![Food memory lifecycle](diagrams/lifecycle-food-memory.png)

- **Sources:** onboarding chat, assistant chats, journal notes, and detected satiety patterns (a
  deterministic job notices "high fullness after X" and proposes a candidate).
- **Lifecycle:** candidates become active only when confirmed. Rejected candidates are kept as
  suppression hashes so they aren't proposed again. Deletion removes the row and its embedding.
- **Retrieval:** pgvector cosine similarity over `embeddings` where `subject_type = 'food_memory'`,
  filtered by `user_id` and `status = 'confirmed'`, then re-ranked by recency and kind.
- **Consent:** the `food_memory` consent gates extraction and retrieval.

## 7. Safety rules

1. No diagnosis, treatment or disease-specific claims. Serious-symptom keywords trigger a
   "please see a medical professional" response and a safety flag.
2. Allergens are hard constraints; any output containing a restricted item is rejected or corrected.
3. Nutrition estimates show their source and confidence. Low-confidence values are visually flagged.
4. Health context changes tone and suggestions, never targets, without the user's confirmation.
5. Every AI action is auditable, and every write is user-confirmed.

## 8. Cost control

- Rules-first planning: AI explains and polishes, but doesn't generate from scratch.
- Small or local models for parsing; larger models only for conversation.
- Cache by input digest for pure parsing (the same receipt line text maps to the same match).
- Per-instance and per-user spend caps (FR-AI-008), with usage shown in `/v1/ai/usage`.

## 9. Evaluation

- Fixture suites per purpose: receipts (per market), meal text (EN/JA/mixed), recipes.
- Metrics: extraction accuracy, match precision, allergen-violation rate (must be 0), and the
  validation-correction rate.
- Run in CI against a pinned small local model, and nightly against configured providers.
