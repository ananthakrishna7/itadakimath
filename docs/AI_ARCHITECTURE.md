# AI Architecture Strategy

## AI Product Role
AI should not be treated as a generic chatbot. It should act as a structured decision layer over nutrition, recipes, budget, health context, inventory, and procurement.

## Core AI Capabilities

### 1. Conversational Onboarding
Extract structured facts from freeform user messages.

Example:
> I work from home, sit most of the day, eat rice for lunch, and get hungry around 5 PM.

Extract:
- sedentary lifestyle
- rice preference
- hunger pattern
- likely snack risk

### 2. Recipe Parsing
Convert user recipes into structured ingredients, quantities, steps, servings, and nutrition estimates.

### 3. Food Log Parsing
Convert text, voice transcripts, or images into structured food journal entries.

### 4. Satiety Learning
Learn which meals keep a user full, energetic, or uncomfortable.

### 5. Health Context Adaptation
Adapt meals for temporary contexts:
- cold
- fever
- menstrual support
- recovery
- stress
- travel
- exam week

### 6. Grocery Optimization
Generate shopping recommendations using:
- meal plan
- existing inventory
- budget
- price snapshots
- vendor availability

### 7. Multilingual Assistance
Support multiple languages for:
- onboarding
- recipe entry
- food journaling
- meal recommendations
- voice interactions

## Safety Requirements

- Do not diagnose medical conditions.
- Provide nutrition guidance, not medical treatment.
- Recommend professional medical advice for serious symptoms.
- Mark AI-estimated nutrition with confidence scores.
- Keep an audit trail of AI decisions.

## AI Service Boundaries

### Deterministic Code Should Handle
- BMI
- BMR
- TDEE
- Budget arithmetic
- Inventory quantity updates
- Expiry checks
- Report aggregation

### AI Should Handle
- Freeform parsing
- Recipe normalization
- Ingredient substitution
- Meal recommendation reasoning
- Conversational explanations
- Locale-aware phrasing

## Memory Strategy

### Short-Term Context
Current conversation, active health state, current meal plan, inventory.

### Long-Term Food Memory
Persistent facts:
- preferences
- dislikes
- allergies
- satiety feedback
- recurring cravings
- regional cuisine preference
- budget behavior

### Retrieval
Use embeddings or structured filters to retrieve relevant user memories before generating recommendations.

## Recommended Agent Tools

- get_user_profile
- get_nutrition_targets
- get_inventory
- search_recipes
- estimate_recipe_nutrition
- create_food_journal_entry
- generate_meal_plan
- optimize_grocery_cart
- get_budget_status
- create_monthly_report