# MVP Scope

## MVP Objective
Validate whether users find value in a personalized nutrition, recipe, inventory, and budgeting assistant before building full procurement automation.

## MVP In Scope

### 1. User Onboarding
- Basic account creation
- Height, weight, age, gender
- Dietary restrictions
- Health goals
- Activity level
- Preferred language
- Cuisine preferences

### 2. Nutrition Calculations
- BMI
- BMR
- TDEE
- Daily calorie target
- Basic macro targets

### 3. Recipe Management
- Add custom recipe
- Add ingredients and quantities
- Estimate nutrition per serving
- Mark cuisine and region
- Save favorites

### 4. Food Journal
- Text-based meal logging
- Voice note placeholder architecture
- Hunger score
- Fullness score
- Energy score
- Symptom notes

### 5. Inventory Tracking
- Add pantry items manually
- Track quantity and unit
- Track expiry date
- Reduce inventory when recipe is cooked

### 6. Meal Planning
- Generate simple weekly meal plan
- Consider user goals, preferences, budget, and inventory
- Allow user to replace meals

### 7. Budget Tracking
- Monthly food budget
- Grocery spend
- Eating-out spend
- Remaining budget

### 8. Basic Reports
- Weekly calorie and protein summary
- Budget utilization
- Most repeated foods
- Hunger/fullness observations

## MVP Out of Scope

- Fully automated grocery ordering
- Payment integration
- Real-time vendor price scraping
- Restaurant ordering
- Medical diagnosis
- Wearable integration
- IoT fridge integration
- Advanced family account support

## MVP Success Metrics

- Users log food at least 4 days per week.
- Users add at least 5 custom recipes.
- Users use at least 1 generated meal plan.
- Users report that recommendations feel more local and realistic than generic diet apps.
- Users can identify monthly food spending patterns.

## Recommended MVP Build Order

1. Backend foundation
2. User profile and nutrition calculation
3. Recipe model and nutrition estimation
4. Food journal
5. Inventory model
6. Meal planner
7. Budget tracker
8. Basic reports
9. Flutter UI
10. AI assistant integration