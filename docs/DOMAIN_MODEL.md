# Domain model

The conceptual model behind [DATABASE_SCHEMA.md](DATABASE_SCHEMA.md). Entity names here map one-to-one
to tables (in `snake_case`, plural).

## Bounded contexts

| Context | Entities |
|---|---|
| Identity & access | User, AuthIdentity, Session, Device, Consent |
| Profile | UserProfile, BodyMeasurement, HealthGoal, NutritionTarget, DietaryRestriction, FoodPreference |
| Market & reference food | Market, NutritionSource, Ingredient, IngredientAlias, UnitConversion, FoodItem, NutritionFact, ExpiryDefault |
| Recipes | Recipe, RecipeIngredient, RecipeFavorite |
| Receipts & pantry | Receipt, ReceiptLine, InventoryItem, InventoryEvent |
| Journal & health | JournalEntry, JournalItem, SatietyLog, SymptomLog, HealthState |
| Planning & cooking | MealPlan, MealPlanItem, CookSession, ShoppingListItem |
| Budget & reports | Budget, BudgetAllocation, Expense, Report |
| AI & memory | AiRun, Conversation, ConversationMessage, FoodMemory, Embedding |
| Integrations & data rights | IntegrationConnection, IntegrationSyncRun, ExternalRef, DataRequest |

## Core entities

**User**: a person with a **locale** (language) and a **market** (where they buy food). These are independent.

**Market**: a country or region's food context, delivered as a [market pack](MARKETS.md): currency,
units, nutrition sources, food items, receipt rules, expiry defaults.

**Ingredient**: a raw food concept with a canonical English key. It has many **IngredientAliases**
across locales (なす, brinjal, kathirikai), including personal aliases learned from a user's corrections.

**FoodItem**: a concrete packaged, convenience or restaurant product sold in a market (a specific
onigiri or bento), optionally with a barcode. Products are retired, never deleted.

**NutritionFact**: nutrition for an Ingredient, FoodItem or Recipe, with a basis (per 100 g or per
serving), a **source** and a **confidence**. AI estimates are a source like any other (`AI_ESTIMATE`).

**Recipe**: owned by a user or shared (seed/pack). Its nutrition is computed from
RecipeIngredients; AI only fills gaps.

**Receipt → ReceiptLine**: a purchase record. Confirming it creates **InventoryEvents** (purchased)
and one **Expense**.

**InventoryItem**: something in the user's pantry, fridge or freezer. Its quantity is a
projection of its **InventoryEvents** (purchased, consumed, cooked, adjusted, discarded, expired, synced).

**JournalEntry → JournalItem**: what was eaten, when, where and at what cost. An item may reference
a Recipe, FoodItem or InventoryItem. **SatietyLog** (one per entry) and **SymptomLogs** capture how it felt.

**HealthState**: temporary context (cold, stress, menstrual phase, exam week…). It requires consent
and only adjusts recommendations.

**MealPlan → MealPlanItem**: a plan over a date range. Each item is cook, leftover, konbini or eat-out,
and is eventually *eaten*, *skipped* or *replaced*.

**CookSession**: cooking a recipe. It consumes inventory, creates leftovers, and can fill the journal, atomically.

**Budget → BudgetAllocation, Expense**: monthly money by category.

**FoodMemory**: a learned fact about the user ("miso soup + onigiri keeps me full until 3 pm"). It
starts as a *candidate* and is used only once *confirmed*.

**AiRun**: the audit record of one AI operation: model, prompt version, tool calls, validation outcome.

**IntegrationConnection**: a link to a user's external tool (Grocy, Mealie…), with **ExternalRefs**
mapping local IDs to external IDs.

**DataRequest**: an export or a deletion, with a grace period.

## Relationships (summary)

- User 1–1 UserProfile; User 1–N everything user-owned (cascade delete).
- Market 1–N FoodItem, NutritionSource, UnitConversion, ExpiryDefault; User N–1 Market.
- Ingredient 1–N IngredientAlias, NutritionFact; FoodItem 1–N NutritionFact.
- Recipe 1–N RecipeIngredient (→ Ingredient or FoodItem); Recipe 1–N NutritionFact.
- Receipt 1–N ReceiptLine; ReceiptLine 0–1 InventoryItem; Receipt 0–1 Expense.
- InventoryItem 1–N InventoryEvent; InventoryEvent → source (ReceiptLine, JournalItem, CookSession, manual, integration).
- JournalEntry 1–N JournalItem; JournalEntry 0–1 SatietyLog; JournalEntry 0–N SymptomLog.
- MealPlan 1–N MealPlanItem; MealPlanItem 0–1 JournalEntry; MealPlanItem 0–1 replaced_by MealPlanItem.
- CookSession → Recipe; CookSession 1–N InventoryEvent.
- Budget 1–N BudgetAllocation; Expense 0–1 Receipt, 0–1 JournalEntry.
- AiRun 1–N JournalEntry / Receipt / MealPlan / FoodMemory / ConversationMessage (produced by).
- FoodMemory 0–1 Embedding; Recipe and FoodItem 0–1 Embedding.
- IntegrationConnection 1–N IntegrationSyncRun, ExternalRef.

## Invariants

1. Allergies in DietaryRestriction are hard constraints for planning, suggestions and substitutions.
2. `inventory_items.quantity` equals the sum of its events' deltas, unit-normalised.
3. At most one **active** MealPlan per user.
4. A confirmed Receipt has exactly one Expense, and its food lines either have an InventoryEvent or are explicitly excluded.
5. Only confirmed FoodMemories are retrieved; deleting a memory deletes its Embedding.
6. HealthState and FoodMemory processing require the matching Consent.
7. AI outputs never write numbers that deterministic code can compute; those are recomputed.
