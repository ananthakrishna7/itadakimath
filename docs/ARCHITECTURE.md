# NutriPilot Architecture

## Architectural Goal
NutriPilot should be built as a modular, API-first system that can support mobile apps, web clients, AI workers, vendor integrations, analytics pipelines, and future automation agents.

## Recommended Stack

### Mobile App
- Flutter
- Local persistence for offline journal drafts
- Locale-aware UI
- Voice input support

### Backend API
- Python FastAPI
- PostgreSQL
- SQLAlchemy / SQLModel
- Redis for caching and background job coordination
- Object storage for food images, receipts, and scanned documents

### AI Layer
- LLM orchestration service
- Retrieval layer for user food memory
- Nutrition estimation service
- Recipe parsing service
- Health-context recommendation service
- Multilingual speech-to-text and text-to-speech adapters

### Background Workers
- Grocery price refresh jobs
- Inventory depletion prediction
- Report generation
- Vendor cart preparation
- Nutrition data enrichment

## High-Level System Components

```text
Mobile App / Web App
        |
        v
API Gateway / FastAPI Backend
        |
        +--> Auth & User Service
        +--> Profile & Health Service
        +--> Recipe Service
        +--> Nutrition Service
        +--> Journal Service
        +--> Inventory Service
        +--> Meal Planning Service
        +--> Budget Service
        +--> Vendor Integration Service
        +--> Reporting Service
        +--> AI Concierge Service

Background Workers
        |
        +--> Price Comparison Jobs
        +--> Nutrition Estimation Jobs
        +--> Monthly Report Jobs
        +--> Inventory Forecast Jobs

Data Layer
        |
        +--> PostgreSQL
        +--> Redis
        +--> Object Storage
        +--> Vector Store
```

## Design Principles

1. Privacy-first handling of health and food data.
2. Human approval before spending money.
3. Strong separation between nutrition advice and medical claims.
4. Locale-aware from day one.
5. Modular vendor integrations.
6. Explicit audit trails for AI-generated recommendations.

## Core Services

### User & Profile Service
Stores identity, demographics, goals, allergies, dietary restrictions, activity level, language preferences, and health context.

### Recipe Service
Manages built-in recipes, user recipes, ingredients, preparation steps, cuisines, regional tags, and serving sizes.

### Nutrition Service
Calculates nutrition for meals and recipes using known nutrition databases and AI-assisted estimation where exact data is unavailable.

### Journal Service
Stores meal logs, voice notes, images, hunger levels, fullness levels, symptoms, mood, sleep, and energy.

### Meal Planning Service
Generates meal plans using user goals, inventory, budget, satiety patterns, cooking effort, and schedule constraints.

### Inventory Service
Tracks pantry, refrigerator, freezer, expiration dates, quantities, replenishment thresholds, and consumption events.

### Budget Service
Tracks monthly food budget, grocery spend, restaurant spend, projected spend, and savings opportunities.

### Vendor Integration Service
Compares prices and prepares carts across supported grocery and restaurant platforms.

### AI Concierge Service
Handles conversational workflows such as: "I have a cold", "I feel hungry at night", "What can I cook with eggs and rice?", and "Reduce my monthly food budget by 1000 rupees."