# Markets and market packs

**Market is not language.** A *market* describes where the user buys and eats food. A *locale*
describes the language the UI and assistant use. A Tamil-speaking user in Tokyo uses the **JP**
market with the **ta** locale. A Japanese user in Bangalore uses the **IN** market with the **ja**
locale. The core never branches on country. Everything market-specific lives in a **market pack**.

![Markets ERD](diagrams/erd-integrations-markets.png)

## What a market pack contains

| Component | Purpose | JP example |
|---|---|---|
| `manifest` | code, name, currency, default locale, pack version, license of bundled data | `JP`, JPY, `ja` |
| Nutrition sources | Reference composition data for ingredients | Standard Tables of Food Composition in Japan (MEXT, 2020 8th ed.) |
| Food items | Packaged, convenience and restaurant items with serving sizes | Konbini onigiri, bento, salad chicken; chain menu items |
| Ingredient aliases | Local names, readings and common spellings | ナス / なす / 茄子 / nasu → eggplant |
| Unit conversions | Local measures to grams or millilitres | 1合 rice ≈ 150 g; 大さじ = 15 ml; 小さじ = 5 ml; 1パック (eggs) = 10 |
| Receipt rules | Parser hints for receipt layouts | Tax-inclusive (税込) vs tax-exclusive (税抜) totals, 8%/10% rates (軽減税率 marker ※), 値引/割引 discount lines, 点 quantity markers |
| Expiry defaults | Typical shelf life by category and storage | 豆腐 fridge 5 days; 納豆 fridge 7 days |
| Category map | Maps items to budget categories | Konbini → `convenience` |
| Seed recipes (optional) | Starter recipes in the pack's cuisine | 親子丼, 味噌汁, 野菜炒め |

Packs are versioned data, not code. They live in `packages/market-packs/<code>/` and are loaded
into reference tables at install or upgrade time.

## Pack interface (sketch)

```ts
// packages/market-packs/src/types.ts
export interface MarketPack {
  manifest: {
    code: string;            // "JP"
    name: Record<string, string>;
    currency: string;        // ISO 4217
    defaultLocale: string;   // BCP 47
    version: string;         // semver of the data
    dataLicenses: Array<{ source: string; license: string; url?: string }>;
  };
  nutritionSources(): AsyncIterable<NutritionSourceRow>;
  ingredients(): AsyncIterable<IngredientWithAliases>;
  foodItems(): AsyncIterable<FoodItemRow>;
  unitConversions(): UnitConversionRow[];
  expiryDefaults(): ExpiryDefaultRow[];
  receiptRules: ReceiptRules;      // consumed by the receipt pipeline
  categorize(line: ParsedReceiptLine): ExpenseCategory | "non_food";
}
```

## Japan pack (P0)

- **Nutrition data:** MEXT Standard Tables of Food Composition (8th edition and later supplements),
  imported with attribution. Includes 食塩相当量 (salt equivalent), which is the salt target used in Japan.
- **Convenience foods:** chains publish nutrition for some products, but there is no public API and
  products turn over weekly. The pack ships a curated seed set. Users add more through label photo
  or barcode capture (FR-MKT-006), and corrections can be contributed back to the pack.
- **Receipts:** dense, itemised, often half-width katakana abbreviations (e.g. ｷｬﾍﾞﾂ). Rules cover
  tax lines, discount lines, quantity notation and store-header detection.
- **Search:** kana/kanji/romaji normalisation (full-width/half-width folding, hiragana↔katakana) and
  `pg_bigm` or `pg_trgm` indexes. See [ADR 0002](adr/0002-postgres-pgvector.md).
- **Channel:** LINE as a chat and logging channel, using your own LINE Official Account (P2).

## Global pack (P0)

The fallback for any country without a dedicated pack: USDA FoodData Central and Open Food Facts
lookups, metric units, generic receipt rules, and currency from the user's settings. It makes the
self-hosted edition usable anywhere ("glocal") from day one.

## India pack (later)

- **Nutrition data:** Indian Food Composition Tables (IFCT 2017, NIN).
- **Aliases:** regional ingredient names across Tamil, Hindi and other languages (e.g. brinjal /
  kathirikai / baingan).
- **Units:** katori, tumbler, and per-piece measures for roti and idli.
- **Commerce:** cart hand-off to quick-commerce platforms (always with explicit approval).
- **Locales:** Tamil and Hindi, including mixed-language input.

## Contributing a market pack or locale

1. Copy `packages/market-packs/_template/` to `packages/market-packs/<code>/`.
2. Fill in the manifest and data files. Only include data whose license allows redistribution, and
   record each source in `dataLicenses`.
3. Add receipt fixtures (anonymised) under `fixtures/receipts/` and expected parses. CI runs the
   receipt-parser tests against them.
4. Locales are separate: add `packages/i18n/locales/<locale>.json`. Missing keys fall back to `en`.
5. Open a PR. Pack data is reviewed for licensing, format and anonymisation.
