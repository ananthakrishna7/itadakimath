# NutriPilot Domain Model

## Core Entities

### User
Represents a person using the system.

Fields:
- id
- name
- email
- phone
- preferred_locale
- preferred_voice_locale
- timezone
- created_at

### UserProfile
Stores demographic and physical profile data.

Fields:
- user_id
- age
- gender
- height_cm
- weight_kg
- bmi
- activity_level
- occupation_type
- region
- ethnicity

### HealthGoal
Stores user objectives.

Examples:
- weight_loss
- weight_gain
- maintenance
- muscle_gain
- general_wellness

### DietaryRestriction
Examples:
- vegetarian
- vegan
- jain
- gluten_free
- lactose_intolerant
- diabetic_friendly
- allergy_based

### FoodPreference
Stores likes, dislikes, cuisine preferences, satiety feedback, and comfort foods.

### Ingredient
Represents a raw ingredient.

Fields:
- name
- localized_names
- category
- default_unit
- nutrition_reference_id

### Recipe
Represents built-in or user-created recipes.

Fields:
- title
- cuisine
- region
- language
- source_type
- preparation_time
- difficulty
- servings

### RecipeIngredient
Links recipes to ingredients with quantities.

### NutritionProfile
Stores calculated nutrition for recipes, meals, and ingredients.

Fields:
- calories
- protein_g
- carbs_g
- fat_g
- fiber_g
- sodium_mg
- iron_mg
- calcium_mg
- vitamin_c_mg

### MealPlan
Represents a planned schedule of meals.

Fields:
- user_id
- start_date
- end_date
- budget_target
- health_goal_id

### MealPlanItem
Represents breakfast, lunch, dinner, or snack entries.

### FoodJournalEntry
Stores user meal logs.

Fields:
- user_id
- timestamp
- input_type
- raw_text
- image_url
- detected_foods
- estimated_nutrition

### SymptomLog
Tracks symptoms such as acidity, bloating, headache, fatigue, cramps, cold, fever, nausea, or digestive discomfort.

### SatietyLog
Tracks hunger/fullness patterns.

Fields:
- meal_id
- fullness_score
- hunger_after_hours
- energy_score

### HealthState
Temporary context such as normal, cold, recovery, stress, menstrual_support, travel, exam_week, or overtime.

### InventoryItem
Tracks pantry and household stock.

Fields:
- user_id
- ingredient_id
- quantity
- unit
- storage_location
- expiry_date
- reorder_threshold

### GroceryNeed
Represents predicted required purchases.

### Vendor
Represents grocery or restaurant vendors.

Examples:
- Amazon
- Flipkart
- Swiggy Instamart
- Blinkit
- Zepto
- Zomato
- Local store

### VendorProduct
Vendor-specific product listings.

### PriceSnapshot
Historical price observations.

### CartRecommendation
Optimized purchase plan.

### Budget
Monthly budget rules.

Fields:
- user_id
- month
- total_food_budget
- grocery_budget
- restaurant_budget

### Expense
Tracks grocery and eating-out spending.

### Report
Generated daily, weekly, or monthly analytics.

## Important Relationships

- User has one UserProfile.
- User has many HealthGoals.
- User has many FoodPreferences.
- User has many FoodJournalEntries.
- User has many InventoryItems.
- Recipe has many RecipeIngredients.
- Recipe has one or more NutritionProfiles.
- MealPlan has many MealPlanItems.
- MealPlanItems may reference Recipes or restaurant meals.
- InventoryItems map to Ingredients.
- GroceryNeeds are generated from MealPlans and InventoryItems.
- CartRecommendations are generated from GroceryNeeds, Vendors, and PriceSnapshots.
- Reports summarize Journal, Expense, Inventory, and MealPlan data.