# Database schema

PostgreSQL 16+ is the single source of truth ([ADR 0002](adr/0002-postgres-pgvector.md)). This
document is the authoritative outline. The Drizzle schema in `packages/db` implements it, and the
ERDs below are generated from the same names.

## Conventions

- **Keys:** `id uuid primary key` holding **UUIDv7**, generated in the app. Reference tables use natural keys where stable (`markets.code`).
- **Ownership:** every user-owned table has `user_id uuid not null references users(id) on delete cascade`, and an index whose first column is `user_id`.
- **Time:** `timestamptz` everywhere; `created_at` / `updated_at` default `now()`. Dates that are calendar concepts (`expires_on`, `month`) use `date`.
- **Enums:** `text` columns with `check` constraints, not Postgres enum types, so values are easy to migrate. Allowed values are listed in comments.
- **Money:** `numeric(12,2)` plus a `currency char(3)`. Never floats.
- **Nutrition:** `numeric(8,2)`; energy in kcal; salt as `salt_equiv_g`, with sodium derivable.
- **Soft vs hard delete:** user data is hard-deleted (cascade). Only `users` keeps a tombstone (`status = 'deleted'`, `deleted_at`).
- **Extensions:** `pgvector`, `pg_trgm`, `citext`; `pg_bigm` optional for Japanese search.
- **Row-level security:** not used in P0 (the API enforces `user_id` scoping in one query layer). Can be enabled later as defence in depth.

## 1. Identity and access

![Identity and access](diagrams/erd-identity-access.png)

```sql
create table markets (
  code text primary key,                      -- 'JP','GLOBAL','IN'
  name jsonb not null,                        -- {"en":"Japan","ja":"日本"}
  currency char(3) not null,
  default_locale text not null,
  units_system text not null default 'metric',
  receipt_parser text,                        -- e.g. 'jp_receipt_v1'
  pack_version text not null,
  enabled boolean not null default true
);

create table users (
  id uuid primary key,
  email citext unique not null,
  display_name text,
  locale text not null default 'en',          -- UI + assistant language (BCP 47)
  voice_locale text,
  timezone text not null,
  market_code text not null references markets(code),
  status text not null default 'onboarding'   -- onboarding|active|pending_deletion|deleted
    check (status in ('onboarding','active','pending_deletion','deleted')),
  is_admin boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table auth_identities (
  id uuid primary key,
  user_id uuid not null references users(id) on delete cascade,
  provider text not null,                     -- password|google|apple|oidc
  provider_subject text not null,
  password_hash text,                         -- argon2id; only for provider='password'
  unique (provider, provider_subject)
);

create table sessions (
  id uuid primary key,
  user_id uuid not null references users(id) on delete cascade,
  token_hash text unique not null,            -- SHA-256 of the opaque token
  device_label text,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  revoked_at timestamptz
);

create table devices (
  id uuid primary key,
  user_id uuid not null references users(id) on delete cascade,
  platform text not null,                     -- ios|android|web
  push_provider text,                         -- webpush|unifiedpush|apns|fcm
  push_token text,
  last_seen_at timestamptz
);

create table consents (
  id uuid primary key,
  user_id uuid not null references users(id) on delete cascade,
  purpose text not null,                      -- ai_processing|food_memory|health_context|receipt_image_retention
  granted boolean not null,
  policy_version text not null,
  granted_at timestamptz not null default now(),
  revoked_at timestamptz
);
create unique index consents_current on consents (user_id, purpose) where revoked_at is null;
```

## 2. Profile, goals and targets

![Profile and goals](diagrams/erd-profile-goals.png)

```sql
create table user_profiles (
  user_id uuid primary key references users(id) on delete cascade,
  birth_date date,
  sex_for_calc text check (sex_for_calc in ('female','male','unspecified')),
  height_cm numeric(5,1),
  weight_kg numeric(5,1),                     -- latest; mirrors body_measurements
  activity_level text,                        -- sedentary|light|moderate|active|very_active
  occupation_type text,
  household_size int default 1,
  cooking_skill text,                         -- none|basic|confident
  kitchen_equipment jsonb default '[]',       -- ["rice_cooker","microwave","one_burner"]
  updated_at timestamptz not null default now()
);

create table body_measurements (
  id uuid primary key,
  user_id uuid not null references users(id) on delete cascade,
  measured_at timestamptz not null,
  weight_kg numeric(5,1) not null,
  body_fat_pct numeric(4,1),
  source text not null default 'manual'       -- manual|healthkit|health_connect
);

create table health_goals (
  id uuid primary key,
  user_id uuid not null references users(id) on delete cascade,
  goal_type text not null,                    -- lose|maintain|gain|muscle|wellness
  target_weight_kg numeric(5,1),
  target_date date,
  priority int not null default 1,
  active boolean not null default true
);

create table nutrition_targets (
  id uuid primary key,
  user_id uuid not null references users(id) on delete cascade,
  effective_from date not null,
  calories_kcal numeric(7,1) not null,
  protein_g numeric(6,1), carbs_g numeric(6,1), fat_g numeric(6,1),
  fiber_g numeric(6,1), salt_equiv_g numeric(5,2),
  method text not null,                       -- mifflin_st_jeor|override|adaptive
  inputs jsonb not null                       -- snapshot of profile inputs used
);

create table dietary_restrictions (
  id uuid primary key,
  user_id uuid not null references users(id) on delete cascade,
  restriction_type text not null,             -- allergy|intolerance|religious|lifestyle
  ingredient_id uuid references ingredients(id),
  label text not null,                        -- 'vegetarian', 'buckwheat (soba)'
  severity text                               -- for allergies: mild|severe|anaphylaxis
);

create table food_preferences (
  id uuid primary key,
  user_id uuid not null references users(id) on delete cascade,
  subject_type text not null,                 -- ingredient|food_item|recipe|cuisine
  subject_id uuid,
  subject_text text,
  preference text not null,                   -- love|like|dislike|avoid
  source text not null default 'user'         -- user|food_memory
);
```

## 3. Food reference data, recipes and nutrition

![Food, recipes, nutrition](diagrams/erd-food-recipes-nutrition.png)

```sql
create table nutrition_sources (
  id uuid primary key,
  code text unique not null,                  -- MEXT_2020|IFCT_2017|FDC|OFF|USER|AI_ESTIMATE
  market_code text references markets(code),
  version text, license text, url text
);

create table ingredients (
  id uuid primary key,
  canonical_name text unique not null,        -- English canonical key, e.g. 'eggplant'
  category text not null,
  default_unit text not null,                 -- g|ml|piece
  density_g_per_ml numeric(6,3)
);

create table ingredient_aliases (
  id uuid primary key,
  ingredient_id uuid not null references ingredients(id) on delete cascade,
  locale text not null,
  alias text not null,
  alias_normalized text not null,             -- NFKC, kana-folded, lowercased
  user_id uuid references users(id) on delete cascade,   -- null = shared
  source text not null                        -- seed|user|ai
);
create index ingredient_aliases_trgm on ingredient_aliases using gin (alias_normalized gin_trgm_ops);
-- where available: create index ... using gin (alias_normalized gin_bigm_ops);

create table unit_conversions (
  id uuid primary key,
  ingredient_id uuid references ingredients(id),   -- null = generic
  from_unit text not null, to_unit text not null,
  factor numeric(10,4) not null,
  market_code text references markets(code)
);

create table food_items (
  id uuid primary key,
  market_code text not null references markets(code),
  name text not null,
  brand text,                                 -- maker or chain
  gtin text unique,
  serving_size_g numeric(7,1),
  serving_desc text,
  category text not null,                     -- konbini|restaurant|packaged|bakery
  source_id uuid not null references nutrition_sources(id),
  active boolean not null default true,       -- products are retired, not deleted
  updated_at timestamptz not null default now()
);

create table nutrition_facts (
  id uuid primary key,
  subject_type text not null,                 -- ingredient|food_item|recipe
  subject_id uuid not null,
  basis text not null,                        -- per_100g|per_serving
  calories_kcal numeric(8,2), protein_g numeric(8,2), carbs_g numeric(8,2),
  fat_g numeric(8,2), fiber_g numeric(8,2), salt_equiv_g numeric(8,2),
  micros jsonb,                               -- {"iron_mg":..,"calcium_mg":..}
  source_id uuid not null references nutrition_sources(id),
  confidence numeric(3,2) not null default 1.0,
  computed_at timestamptz not null default now(),
  unique (subject_type, subject_id, basis, source_id)
);

create table recipes (
  id uuid primary key,
  owner_user_id uuid references users(id) on delete cascade,  -- null = shared/seed
  title text not null, locale text not null,
  cuisine text, region text,
  source_type text not null,                  -- user|seed|import|ai_parsed
  source_url text,
  servings numeric(5,2) not null default 1,
  prep_minutes int, cook_minutes int, difficulty text,
  steps jsonb not null default '[]',
  visibility text not null default 'private', -- private|public
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table recipe_ingredients (
  id uuid primary key,
  recipe_id uuid not null references recipes(id) on delete cascade,
  ingredient_id uuid references ingredients(id),
  food_item_id uuid references food_items(id),
  raw_text text not null,
  quantity numeric(10,3), unit text,
  quantity_g numeric(10,2),                   -- normalised; null if unknown
  optional boolean not null default false,
  position int not null
);

create table recipe_favorites (
  user_id uuid references users(id) on delete cascade,
  recipe_id uuid references recipes(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, recipe_id)
);
```

`nutrition_facts` is polymorphic over `subject_type`. Integrity is enforced in the app layer and by
a nightly consistency job. Recipe facts are recomputed when any ingredient changes.

## 4. Journal and health context

![Journal and health](diagrams/erd-journal-health.png)

```sql
create table journal_entries (
  id uuid primary key,
  user_id uuid not null references users(id) on delete cascade,
  client_id uuid not null,                    -- generated on device; offline dedupe
  eaten_at timestamptz not null,
  meal_type text not null,                    -- breakfast|lunch|dinner|snack|drink
  input_type text not null,                   -- text|voice|photo|barcode|from_plan|from_pantry
  raw_text text, locale text,
  photo_object_key text,
  place_type text,                            -- home|konbini|restaurant|work|other
  cost_amount numeric(12,2),
  status text not null default 'draft',       -- draft|parsing|needs_review|confirmed
  ai_run_id uuid references ai_runs(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, client_id)
);
create index journal_by_day on journal_entries (user_id, eaten_at desc);

create table journal_items (
  id uuid primary key,
  journal_entry_id uuid not null references journal_entries(id) on delete cascade,
  recipe_id uuid references recipes(id) on delete set null,
  food_item_id uuid references food_items(id),
  inventory_item_id uuid references inventory_items(id) on delete set null,
  description text not null,
  quantity numeric(10,3), unit text, quantity_g numeric(10,2),
  calories_kcal numeric(8,2), protein_g numeric(8,2), carbs_g numeric(8,2), fat_g numeric(8,2),
  confidence numeric(3,2) not null default 1.0
);

create table satiety_logs (
  id uuid primary key,
  user_id uuid not null references users(id) on delete cascade,
  journal_entry_id uuid unique not null references journal_entries(id) on delete cascade,
  hunger_before int check (hunger_before between 1 and 5),
  fullness_after int check (fullness_after between 1 and 5),
  hungry_again_after_h numeric(4,1),
  energy_score int check (energy_score between 1 and 5),
  mood_score int check (mood_score between 1 and 5)
);

create table symptom_logs (
  id uuid primary key,
  user_id uuid not null references users(id) on delete cascade,
  journal_entry_id uuid references journal_entries(id) on delete set null,
  symptom_type text not null,
  severity int check (severity between 1 and 5),
  onset_at timestamptz not null,
  notes text
);

create table health_states (                  -- requires consent 'health_context'
  id uuid primary key,
  user_id uuid not null references users(id) on delete cascade,
  state_type text not null,                   -- cold|recovery|stress|menstrual|exam_week|travel
  starts_at timestamptz not null,
  ends_at timestamptz,                        -- null = ongoing
  notes text
);
```

## 5. Inventory, receipts and budget

![Inventory, receipts, budget](diagrams/erd-inventory-receipts-budget.png)

```sql
create table inventory_items (
  id uuid primary key,
  user_id uuid not null references users(id) on delete cascade,
  ingredient_id uuid references ingredients(id),
  food_item_id uuid references food_items(id),
  display_name text not null,
  quantity numeric(10,3) not null default 0,  -- projection of inventory_events
  unit text not null,
  storage_location text not null,             -- pantry|fridge|freezer|other
  expires_on date, opened_on date,
  reorder_threshold numeric(10,3),
  status text not null default 'in_stock',    -- in_stock|low|depleted|expired|discarded
  updated_at timestamptz not null default now()
);
create index inventory_expiring on inventory_items (user_id, expires_on) where status in ('in_stock','low');

create table inventory_events (               -- append-only; candidate for time partitioning
  id uuid primary key,
  user_id uuid not null references users(id) on delete cascade,
  inventory_item_id uuid not null references inventory_items(id) on delete cascade,
  event_type text not null,                   -- purchased|consumed|cooked|adjusted|discarded|expired|synced
  quantity_delta numeric(10,3) not null,
  unit text not null,
  occurred_at timestamptz not null,
  source_type text not null,                  -- receipt_line|journal_item|cook_session|manual|integration
  source_id uuid,
  created_at timestamptz not null default now()
);

create table receipts (
  id uuid primary key,
  user_id uuid not null references users(id) on delete cascade,
  market_code text not null references markets(code),
  store_name text, store_chain text,
  purchased_at timestamptz,
  currency char(3) not null,
  total_amount numeric(12,2), tax_amount numeric(12,2),
  image_object_key text,
  image_retain_until timestamptz,
  status text not null default 'uploaded',    -- uploaded|processing|needs_review|confirmed|failed|discarded
  ai_run_id uuid references ai_runs(id) on delete set null,
  created_at timestamptz not null default now()
);

create table receipt_lines (
  id uuid primary key,
  receipt_id uuid not null references receipts(id) on delete cascade,
  position int not null,
  raw_text text not null, parsed_name text,
  quantity numeric(10,3), unit text,
  unit_price numeric(12,2), discount numeric(12,2), line_total numeric(12,2),
  category text,                              -- food|drink|non_food
  ingredient_id uuid references ingredients(id),
  food_item_id uuid references food_items(id),
  match_confidence numeric(3,2),
  add_to_inventory boolean not null default true,
  inventory_item_id uuid references inventory_items(id) on delete set null
);

create table expenses (
  id uuid primary key,
  user_id uuid not null references users(id) on delete cascade,
  category text not null,                     -- grocery|eating_out|convenience|delivery|other
  vendor_name text,
  amount numeric(12,2) not null, currency char(3) not null,
  spent_at timestamptz not null,
  receipt_id uuid unique references receipts(id) on delete set null,
  journal_entry_id uuid references journal_entries(id) on delete set null,
  source text not null                        -- receipt|manual|integration
);
create index expenses_by_month on expenses (user_id, spent_at);

create table budgets (
  id uuid primary key,
  user_id uuid not null references users(id) on delete cascade,
  month date not null,                        -- first day of month
  currency char(3) not null,
  total_amount numeric(12,2) not null,
  unique (user_id, month)
);

create table budget_allocations (
  id uuid primary key,
  budget_id uuid not null references budgets(id) on delete cascade,
  category text not null,                     -- same values as expenses.category
  amount numeric(12,2) not null,
  unique (budget_id, category)
);
```

**Inventory projection rule:** an `inventory_events` insert and the matching
`inventory_items.quantity` / `status` update happen in the **same transaction**. A nightly job
recomputes quantities from events and reports any drift.

## 6. Planning and cooking

![Planning and cooking](diagrams/erd-planning-cooking.png)

```sql
create table meal_plans (
  id uuid primary key,
  user_id uuid not null references users(id) on delete cascade,
  start_date date not null, end_date date not null,
  status text not null default 'draft',       -- draft|active|completed|archived|discarded
  daily_budget_amount numeric(12,2), currency char(3),
  nutrition_target_id uuid references nutrition_targets(id),
  generated_by text not null,                 -- rules|ai|user
  generation_params jsonb not null default '{}',
  ai_run_id uuid references ai_runs(id) on delete set null,
  created_at timestamptz not null default now()
);
create unique index one_active_plan on meal_plans (user_id) where status = 'active';

create table meal_plan_items (
  id uuid primary key,
  meal_plan_id uuid not null references meal_plans(id) on delete cascade,
  planned_date date not null,
  meal_type text not null,
  option_type text not null,                  -- cook|leftover|konbini|eat_out
  recipe_id uuid references recipes(id) on delete set null,
  food_item_id uuid references food_items(id),
  external_food_name text,
  servings numeric(5,2) not null default 1,
  estimated_cost numeric(12,2), estimated_calories numeric(8,2), estimated_protein_g numeric(8,2),
  status text not null default 'planned',     -- planned|eaten|skipped|replaced
  journal_entry_id uuid references journal_entries(id) on delete set null,
  replaced_by_item_id uuid references meal_plan_items(id) on delete set null
);

create table cook_sessions (
  id uuid primary key,
  user_id uuid not null references users(id) on delete cascade,
  recipe_id uuid not null references recipes(id),
  meal_plan_item_id uuid references meal_plan_items(id) on delete set null,
  servings_cooked numeric(5,2) not null,
  leftover_servings numeric(5,2) not null default 0,
  cooked_at timestamptz not null
);

create table shopping_list_items (
  id uuid primary key,
  user_id uuid not null references users(id) on delete cascade,
  meal_plan_id uuid references meal_plans(id) on delete set null,
  ingredient_id uuid references ingredients(id),
  name text not null,
  quantity numeric(10,3), unit text,
  status text not null default 'needed',      -- needed|bought|skipped
  source text not null                        -- plan|low_stock|manual
);
```

## 7. AI, food memory and audit

![AI, memory, audit](diagrams/erd-ai-memory-audit.png)

```sql
create table ai_runs (                        -- audit; candidate for time partitioning
  id uuid primary key,
  user_id uuid references users(id) on delete set null,   -- anonymised on account deletion
  purpose text not null,                      -- parse_receipt|parse_food_log|parse_recipe|plan_meals|chat|extract_memory|onboarding
  provider text not null, model text not null,
  prompt_version text not null,
  input_digest text,                          -- hash only; raw input not stored by default
  tool_calls jsonb not null default '[]',
  output jsonb,
  validation_status text not null,            -- passed|corrected|rejected
  safety_flags text[] not null default '{}',
  tokens_in int, tokens_out int, latency_ms int,
  created_at timestamptz not null default now()
);

create table conversations (
  id uuid primary key,
  user_id uuid not null references users(id) on delete cascade,
  channel text not null,                      -- web|mobile|line
  locale text not null,
  started_at timestamptz not null default now()
);

create table conversation_messages (
  id uuid primary key,
  conversation_id uuid not null references conversations(id) on delete cascade,
  role text not null,                         -- user|assistant|tool
  content text not null,
  ai_run_id uuid references ai_runs(id) on delete set null,
  created_at timestamptz not null default now()
);

create table food_memories (                  -- requires consent 'food_memory'
  id uuid primary key,
  user_id uuid not null references users(id) on delete cascade,
  kind text not null,                         -- like|dislike|satiety_good|satiety_poor|discomfort|habit|craving
  statement text not null, locale text not null,
  ingredient_id uuid references ingredients(id),
  food_item_id uuid references food_items(id),
  recipe_id uuid references recipes(id) on delete set null,
  confidence numeric(3,2) not null,
  status text not null default 'candidate',   -- candidate|confirmed|rejected|expired|deleted
  source_type text not null,                  -- chat|journal|onboarding|satiety_pattern
  source_id uuid,
  ai_run_id uuid references ai_runs(id) on delete set null,
  confirmed_at timestamptz, expires_at timestamptz,
  created_at timestamptz not null default now()
);

create table embeddings (
  id uuid primary key,
  user_id uuid references users(id) on delete cascade,     -- null for shared reference data
  subject_type text not null,                 -- food_memory|recipe|food_item
  subject_id uuid not null,
  model text not null,
  embedding vector(1024) not null,            -- dimension fixed per deployment's embedding model
  created_at timestamptz not null default now(),
  unique (subject_type, subject_id, model)
);
create index embeddings_hnsw on embeddings using hnsw (embedding vector_cosine_ops);
```

Retrieval always filters by `user_id` (or `user_id is null` for reference data) **before** vector
ranking. Only `food_memories` with `status = 'confirmed'` are retrieved for recommendations.

## 8. Integrations, markets, data rights and reports

![Integrations, markets](diagrams/erd-integrations-markets.png)

```sql
create table expiry_defaults (
  id uuid primary key,
  market_code text not null references markets(code),
  category text not null,
  storage_location text not null,
  shelf_life_days int not null,
  after_opening_days int,
  unique (market_code, category, storage_location)
);

create table integration_connections (
  id uuid primary key,
  user_id uuid not null references users(id) on delete cascade,
  provider text not null,                     -- grocy|mealie|tandoor|kitchenowl|line
  base_url text,
  credentials_ciphertext text not null,       -- AES-256-GCM with the instance key
  status text not null default 'active',      -- active|error|revoked
  settings jsonb not null default '{}',
  last_synced_at timestamptz
);

create table integration_sync_runs (
  id uuid primary key,
  connection_id uuid not null references integration_connections(id) on delete cascade,
  direction text not null,                    -- import|export|two_way
  status text not null,                       -- running|succeeded|partial|failed
  stats jsonb, error text,
  started_at timestamptz not null, finished_at timestamptz
);

create table external_refs (
  id uuid primary key,
  connection_id uuid not null references integration_connections(id) on delete cascade,
  local_type text not null,                   -- inventory_item|recipe|ingredient
  local_id uuid not null,
  external_id text not null,
  external_updated_at timestamptz,
  unique (connection_id, local_type, external_id)
);

create table data_requests (
  id uuid primary key,
  user_id uuid not null references users(id) on delete cascade,
  request_type text not null,                 -- export|deletion
  status text not null,                       -- requested|processing|ready|completed|cancelled
  requested_at timestamptz not null default now(),
  execute_after timestamptz,                  -- deletion grace period (14 days)
  artifact_object_key text
);

create table reports (
  id uuid primary key,
  user_id uuid not null references users(id) on delete cascade,
  report_type text not null,                  -- weekly|monthly
  period_start date not null, period_end date not null,
  payload jsonb not null,
  created_at timestamptz not null default now(),
  unique (user_id, report_type, period_start)
);
```

Background jobs are stored by **pg-boss** in its own `pgboss` schema.

## Table inventory

| Group | Tables |
|---|---|
| Identity & access | markets, users, auth_identities, sessions, devices, consents |
| Profile | user_profiles, body_measurements, health_goals, nutrition_targets, dietary_restrictions, food_preferences |
| Food & recipes | nutrition_sources, ingredients, ingredient_aliases, unit_conversions, food_items, nutrition_facts, recipes, recipe_ingredients, recipe_favorites |
| Journal & health | journal_entries, journal_items, satiety_logs, symptom_logs, health_states |
| Inventory & budget | inventory_items, inventory_events, receipts, receipt_lines, expenses, budgets, budget_allocations |
| Planning | meal_plans, meal_plan_items, cook_sessions, shopping_list_items |
| AI | ai_runs, conversations, conversation_messages, food_memories, embeddings |
| Integrations & platform | expiry_defaults, integration_connections, integration_sync_runs, external_refs, data_requests, reports |

## Prototype implementation notes

The Drizzle schema in `packages/db/src/schema.ts` implements the P0 subset of the tables above (migrations in
`packages/db/drizzle/`). Differences from this outline, to be folded back in when the features settle:

- `pack_ref text unique` on `ingredients`, `food_items` and `recipes`: a stable market-pack identifier so pack
  upgrades update rows in place.
- `ingredient_aliases.is_primary`: marks the display name per locale.
- `food_items.name` and `recipes.title` are `jsonb` (`{"en": …, "ja": …}`) instead of a single text column.
- `receipts` adds `tax_mode`, `raw_text`, `warnings`; `receipt_lines` adds `stock_grams` and `storage_location`
  (what goes into the pantry on confirm).
- `user_profiles` drops `occupation_type`, `cooking_skill` and `kitchen_equipment` for now; the goal lives in
  `health_goals` (one active row per user).
- Not yet created: `devices`, `consents`, `dietary_restrictions`, `food_preferences`, `body_measurements`,
  `unit_conversions` beyond piece weights, `meal_plans`, `meal_plan_items`, `shopping_list_items`, `symptom_logs`,
  `health_states`, `budget_allocations`, AI/memory tables, integration tables, `data_requests`, `reports`.
- Day and month boundaries are computed in the API from the user's IANA timezone (`Intl`) and queried as UTC
  ranges, rather than with `AT TIME ZONE` in SQL. Some Postgres builds lack legacy aliases such as `Asia/Calcutta`.

## Scaling notes

See [ADR 0002](adr/0002-postgres-pgvector.md) for the staged path. In short:
- **Partition first:** `inventory_events` and `ai_runs` by month.
- **Replicate:** reference tables.
- **Shard last:** by `user_id`.
