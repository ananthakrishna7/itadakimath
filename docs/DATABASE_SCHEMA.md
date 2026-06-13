# Database Schema Outline

Recommended database: PostgreSQL.

## users
- id UUID PK
- name TEXT
- email TEXT UNIQUE
- phone TEXT NULL
- preferred_locale TEXT
- preferred_voice_locale TEXT
- timezone TEXT
- created_at TIMESTAMP
- updated_at TIMESTAMP

## user_profiles
- id UUID PK
- user_id UUID FK users.id
- age INT
- gender TEXT
- height_cm NUMERIC
- weight_kg NUMERIC
- bmi NUMERIC
- activity_level TEXT
- occupation_type TEXT
- region TEXT
- ethnicity TEXT

## health_goals
- id UUID PK
- user_id UUID FK users.id
- goal_type TEXT
- target_weight_kg NUMERIC NULL
- target_date DATE NULL
- priority INT
- active BOOLEAN

## dietary_restrictions
- id UUID PK
- user_id UUID FK users.id
- restriction_type TEXT
- severity TEXT
- notes TEXT

## food_preferences
- id UUID PK
- user_id UUID FK users.id
- food_name TEXT
- preference_type TEXT
- score INT
- notes TEXT

## ingredients
- id UUID PK
- canonical_name TEXT
- category TEXT
- default_unit TEXT
- localized_names JSONB

## recipes
- id UUID PK
- user_id UUID NULL FK users.id
- title TEXT
- cuisine TEXT
- region TEXT
- language TEXT
- source_type TEXT
- prep_time_minutes INT
- difficulty TEXT
- servings NUMERIC
- instructions TEXT

## recipe_ingredients
- id UUID PK
- recipe_id UUID FK recipes.id
- ingredient_id UUID FK ingredients.id
- quantity NUMERIC
- unit TEXT
- notes TEXT

## nutrition_profiles
- id UUID PK
- entity_type TEXT
- entity_id UUID
- calories NUMERIC
- protein_g NUMERIC
- carbs_g NUMERIC
- fat_g NUMERIC
- fiber_g NUMERIC
- sodium_mg NUMERIC
- iron_mg NUMERIC
- calcium_mg NUMERIC
- confidence_score NUMERIC

## food_journal_entries
- id UUID PK
- user_id UUID FK users.id
- logged_at TIMESTAMP
- input_type TEXT
- raw_text TEXT
- image_url TEXT NULL
- estimated_calories NUMERIC
- estimated_protein_g NUMERIC
- notes TEXT

## symptom_logs
- id UUID PK
- user_id UUID FK users.id
- journal_entry_id UUID NULL FK food_journal_entries.id
- symptom_type TEXT
- severity INT
- notes TEXT
- logged_at TIMESTAMP

## satiety_logs
- id UUID PK
- user_id UUID FK users.id
- journal_entry_id UUID FK food_journal_entries.id
- fullness_score INT
- hunger_after_hours NUMERIC
- energy_score INT
- mood_score INT

## health_states
- id UUID PK
- user_id UUID FK users.id
- state_type TEXT
- starts_at TIMESTAMP
- ends_at TIMESTAMP NULL
- notes TEXT
- active BOOLEAN

## inventory_items
- id UUID PK
- user_id UUID FK users.id
- ingredient_id UUID FK ingredients.id
- quantity NUMERIC
- unit TEXT
- storage_location TEXT
- expiry_date DATE NULL
- reorder_threshold NUMERIC NULL

## meal_plans
- id UUID PK
- user_id UUID FK users.id
- start_date DATE
- end_date DATE
- budget_target NUMERIC
- generated_by TEXT
- status TEXT

## meal_plan_items
- id UUID PK
- meal_plan_id UUID FK meal_plans.id
- planned_date DATE
- meal_type TEXT
- recipe_id UUID NULL FK recipes.id
- external_food_name TEXT NULL
- estimated_cost NUMERIC
- estimated_calories NUMERIC

## budgets
- id UUID PK
- user_id UUID FK users.id
- month DATE
- total_food_budget NUMERIC
- grocery_budget NUMERIC
- restaurant_budget NUMERIC

## expenses
- id UUID PK
- user_id UUID FK users.id
- expense_type TEXT
- vendor_name TEXT
- amount NUMERIC
- spent_at TIMESTAMP
- notes TEXT

## vendors
- id UUID PK
- name TEXT
- vendor_type TEXT
- region TEXT
- integration_status TEXT

## vendor_products
- id UUID PK
- vendor_id UUID FK vendors.id
- ingredient_id UUID NULL FK ingredients.id
- name TEXT
- brand TEXT
- quantity NUMERIC
- unit TEXT
- product_url TEXT

## price_snapshots
- id UUID PK
- vendor_product_id UUID FK vendor_products.id
- price NUMERIC
- delivery_fee NUMERIC
- observed_at TIMESTAMP

## reports
- id UUID PK
- user_id UUID FK users.id
- report_type TEXT
- period_start DATE
- period_end DATE
- payload JSONB
- created_at TIMESTAMP