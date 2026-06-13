# NutriPilot API Specification

This document defines the initial API surface for the MVP.

## Auth

### POST /auth/register
Create account.

### POST /auth/login
Authenticate user.

### GET /me
Return authenticated user.

## Profile

### GET /profile
Return user profile.

### PUT /profile
Update age, gender, height, weight, activity level, region, language preferences, and occupation type.

### GET /profile/nutrition-targets
Return BMI, BMR, TDEE, calorie target, and macro targets.

## Preferences

### GET /preferences
Return food preferences.

### POST /preferences
Create preference.

### PUT /preferences/{id}
Update preference.

### DELETE /preferences/{id}
Remove preference.

## Recipes

### GET /recipes
List recipes.

### POST /recipes
Create custom recipe.

### GET /recipes/{id}
Get recipe details.

### PUT /recipes/{id}
Update recipe.

### DELETE /recipes/{id}
Delete recipe.

### POST /recipes/{id}/estimate-nutrition
Estimate nutrition for a recipe.

## Journal

### GET /journal
List journal entries.

### POST /journal
Create meal log.

### GET /journal/{id}
Read journal entry.

### PUT /journal/{id}
Update journal entry.

### DELETE /journal/{id}
Delete journal entry.

## Health Context

### POST /health-states
Set temporary health state.

Examples:
- cold
- stress
- menstrual_support
- recovery

### GET /health-states/current
Get active health state.

## Inventory

### GET /inventory
List inventory items.

### POST /inventory
Add inventory item.

### PUT /inventory/{id}
Update quantity, unit, expiry, and storage location.

### DELETE /inventory/{id}
Remove item.

## Meal Plans

### POST /meal-plans/generate
Generate meal plan.

### GET /meal-plans/current
Get current meal plan.

### PUT /meal-plans/{id}/items/{item_id}
Replace or edit planned meal.

## Budget

### GET /budget/current
Get active monthly budget.

### PUT /budget/current
Update budget.

### POST /expenses
Log grocery or restaurant expense.

### GET /expenses
List expenses.

## Reports

### GET /reports/weekly
Weekly summary.

### GET /reports/monthly
Monthly nutrition, budget, inventory, and habit report.

## AI Concierge

### POST /ai/chat
Natural language assistant.

### POST /ai/parse-recipe
Convert freeform recipe into structured recipe.

### POST /ai/parse-food-log
Convert meal text or voice transcript into structured journal entry.

### POST /ai/suggest-meal
Suggest meal using inventory, budget, goals, and health state.