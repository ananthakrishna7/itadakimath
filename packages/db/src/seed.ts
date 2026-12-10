/**
 * Loads market packs into the reference tables. Idempotent: rows are keyed by pack_ref and updated in place.
 */
import { eq } from "drizzle-orm";
import { getPack, normalizeFoodText, type MarketPack } from "@itadakimath/market-packs";
import { uuidv7 } from "uuidv7";
import type { Db } from "./client.js";
import * as s from "./schema.js";

export async function seedMarketPack(db: Db, code = "JP"): Promise<void> {
  const pack: MarketPack = getPack(code);
  await db.transaction(async (tx) => {
    await tx
      .insert(s.markets)
      .values({ code, name: pack.manifest.name, currency: pack.manifest.currency, defaultLocale: pack.manifest.defaultLocale, packVersion: pack.manifest.version })
      .onConflictDoUpdate({ target: s.markets.code, set: { packVersion: pack.manifest.version, name: pack.manifest.name } });

    const sourceCode = code === "JP" ? "MEXT_2020" : `${code}_PACK`;
    await tx.insert(s.nutritionSources).values({ id: uuidv7(), code: sourceCode, marketCode: code, version: pack.manifest.version, license: pack.manifest.dataLicenses[0]?.license ?? null }).onConflictDoNothing();
    await tx.insert(s.nutritionSources).values({ id: uuidv7(), code: "USER", marketCode: null, version: null, license: null }).onConflictDoNothing();
    const [source] = await tx.select().from(s.nutritionSources).where(eq(s.nutritionSources.code, sourceCode));

    const ingredientIds = new Map<string, string>();
    for (const ing of pack.ingredients) {
      const [row] = await tx
        .insert(s.ingredients)
        .values({ id: uuidv7(), packRef: ing.ref, canonicalName: ing.canonicalName, category: ing.category, densityGPerMl: ing.densityGPerMl ?? null })
        .onConflictDoUpdate({ target: s.ingredients.packRef, set: { category: ing.category, densityGPerMl: ing.densityGPerMl ?? null } })
        .returning({ id: s.ingredients.id });
      const ingredientId = row!.id;
      ingredientIds.set(ing.ref, ingredientId);

      await tx.delete(s.ingredientAliases).where(eq(s.ingredientAliases.ingredientId, ingredientId));
      const aliasRows = [
        { locale: "ja", alias: ing.names.ja, isPrimary: true },
        { locale: "en", alias: ing.names.en, isPrimary: true },
        ...ing.aliases.map((a) => ({ locale: /[a-z]/i.test(a) ? "en" : "ja", alias: a, isPrimary: false })),
      ];
      await tx.insert(s.ingredientAliases).values(
        aliasRows.map((a) => ({ id: uuidv7(), ingredientId, locale: a.locale, alias: a.alias, aliasNormalized: normalizeFoodText(a.alias), isPrimary: a.isPrimary, source: "seed" })),
      );

      await tx.delete(s.unitConversions).where(eq(s.unitConversions.ingredientId, ingredientId));
      await tx.insert(s.unitConversions).values({ id: uuidv7(), ingredientId, fromUnit: "piece", toUnit: "g", factor: ing.unitWeightG, marketCode: code });

      const p = ing.per100g;
      await tx
        .insert(s.nutritionFacts)
        .values({ id: uuidv7(), subjectType: "ingredient", subjectId: ingredientId, basis: "per_100g", ...p, sourceId: source!.id, confidence: 0.9 })
        .onConflictDoUpdate({
          target: [s.nutritionFacts.subjectType, s.nutritionFacts.subjectId, s.nutritionFacts.basis, s.nutritionFacts.sourceId],
          set: { ...p },
        });
    }

    for (const item of pack.foodItems) {
      const [row] = await tx
        .insert(s.foodItems)
        .values({ id: uuidv7(), packRef: item.ref, marketCode: code, name: item.name, servingSizeG: item.servingSizeG, category: item.category, sourceId: source!.id })
        .onConflictDoUpdate({ target: s.foodItems.packRef, set: { name: item.name, servingSizeG: item.servingSizeG } })
        .returning({ id: s.foodItems.id });
      await tx
        .insert(s.nutritionFacts)
        .values({ id: uuidv7(), subjectType: "food_item", subjectId: row!.id, basis: "per_serving", ...item.serving, sourceId: source!.id, confidence: 0.7 })
        .onConflictDoUpdate({
          target: [s.nutritionFacts.subjectType, s.nutritionFacts.subjectId, s.nutritionFacts.basis, s.nutritionFacts.sourceId],
          set: { ...item.serving },
        });
    }

    for (const r of pack.recipes) {
      const [row] = await tx
        .insert(s.recipes)
        .values({ id: uuidv7(), packRef: r.ref, title: r.title, locale: pack.manifest.defaultLocale, cuisine: r.cuisine, sourceType: "seed", servings: r.servings, cookMinutes: r.minutes, steps: r.steps, visibility: "public" })
        .onConflictDoUpdate({ target: s.recipes.packRef, set: { title: r.title, steps: r.steps, cookMinutes: r.minutes } })
        .returning({ id: s.recipes.id });
      await tx.delete(s.recipeIngredients).where(eq(s.recipeIngredients.recipeId, row!.id));
      await tx.insert(s.recipeIngredients).values(
        r.ingredients.map((ri, i) => ({
          id: uuidv7(),
          recipeId: row!.id,
          ingredientId: ingredientIds.get(ri.ref)!,
          rawText: `${pack.ingredients.find((x) => x.ref === ri.ref)?.names.ja ?? ri.ref} ${ri.grams}g`,
          quantityG: ri.grams,
          optional: ri.optional ?? false,
          position: i + 1,
        })),
      );
    }

    for (const e of pack.expiryDefaults) {
      await tx
        .insert(s.expiryDefaults)
        .values({ id: uuidv7(), marketCode: code, category: e.category, storageLocation: e.storage, shelfLifeDays: e.shelfLifeDays })
        .onConflictDoUpdate({ target: [s.expiryDefaults.marketCode, s.expiryDefaults.category, s.expiryDefaults.storageLocation], set: { shelfLifeDays: e.shelfLifeDays } });
    }
  });
}
