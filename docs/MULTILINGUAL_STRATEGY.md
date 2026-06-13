# Multilingual Strategy

## Goal
NutriPilot must support users in the language they naturally use for food, health, shopping, and household routines.

## Supported MVP Locales
- English
- Tamil
- Hindi

## Future Locales
- Telugu
- Malayalam
- Kannada
- Bengali
- Marathi
- Other Indian and international languages

## Requirements

### UI Localization
- All static UI strings should use translation keys.
- Dates, currency, units, and number formats should respect locale.
- Users should be able to choose app language independently from device language.

### Voice Input
Use speech-to-text for:
- food journaling
- recipe entry
- inventory updates
- AI assistant queries

### Voice Output
Use text-to-speech for:
- meal recommendations
- cooking instructions
- reminders
- accessibility support

### Recipe Localization
Recipes should support:
- localized names
- regional ingredient names
- local measurements
- transliteration where useful

Example:
- eggplant / brinjal / kathirikai / baingan

### Code-Mixed Language
The assistant should handle mixed-language input.

Examples:
- "Mujhe protein zyada chahiye but budget kam hai"
- "Inniku light ah sapdanum"
- "I ate curd rice and pickle"

### Data Model Requirements
Use localized_names JSON fields for ingredients and recipes.

### Search Requirements
Searching for a food item in one language should find equivalent recipes and ingredients in other languages.

### AI Requirements
The AI layer should:
- detect language
- preserve user-preferred language
- translate internally only when needed
- return culturally appropriate recommendations

## Risks

- Food names are highly regional.
- Direct translation may be wrong.
- Nutrition databases may not include local cooked dishes.
- Voice recognition may struggle with code-mixed speech.

## Mitigation

- Maintain regional synonym dictionaries.
- Allow user correction.
- Store corrected aliases.
- Prefer user food memory over generic translations.