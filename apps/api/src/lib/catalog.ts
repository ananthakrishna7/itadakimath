/**
 * In-memory view of reference food data (ingredients, names, nutrition, recipes, food items).
 * Reference data only changes when a market pack is (re)loaded, so it is cached per process.
 */
import { eq, inArray } from "drizzle-orm";
import { schema as s, type Db } from "@itadakimath/db";
import { getPack } from "@itadakimath/market-packs";
import { ZERO, scale, sum, rounded, type Nutrients } from "@itadakimath/nutrition-core";
import type { Name } from "@itadakimath/contracts";

export interface CatalogIngredient {
  id: string;
  packRef: string | null;
  canonicalName: string;
  category: string;
  name: Name;
  per100g: Nutrients;
  unitWeightG: number | null;
  typicalPricePer100g: number | null;
  defaultStorage: string;
}

export interface CatalogRecipe {
  id: string;
  packRef: string | null;
  ownerUserId: string | null;
  title: Name;
  cuisine: string | null;
  servings: number;
  cookMinutes: number | null;
  steps: { en: string[]; ja: string[] };
  ingredients: Array<{ ingredientId: string; grams: number; optional: boolean }>;
  perServing: Nutrients;
}

export interface CatalogFoodItem {
  id: string;
  packRef: string | null;
  name: Name;
  category: string;
  servingSizeG: number | null;
  perServing: Nutrients;
  typicalPrice: number | null;
}

export interface Catalog {
  marketCode: string;
  ingredients: Map<string, CatalogIngredient>;
  byPackRef: Map<string, CatalogIngredient>;
  recipes: CatalogRecipe[];
  foodItems: Map<string, CatalogFoodItem>;
  /** target ingredient id → [{ sourceId, factor }] */
  equivalents: Map<string, Array<{ sourceId: string; factor: number }>>;
  expiryDays: Map<string, number>; // `${category}:${storage}`
}

let cached: Promise<Catalog> | null = null;

export function invalidateCatalog() {
  cached = null;
}

export function getCatalog(db: Db, marketCode = "JP"): Promise<Catalog> {
  cached ??= loadCatalog(db, marketCode).catch((e) => {
    cached = null;
    throw e;
  });
  return cached;
}

const nutrientsOf = (f: typeof s.nutritionFacts.$inferSelect): Nutrients => ({
  caloriesKcal: f.caloriesKcal,
  proteinG: f.proteinG,
  carbsG: f.carbsG,
  fatG: f.fatG,
  fiberG: f.fiberG,
  saltEquivG: f.saltEquivG,
});

async function loadCatalog(db: Db, marketCode: string): Promise<Catalog> {
  const pack = getPack(marketCode);
  const packIngredients = new Map(pack.ingredients.map((i) => [i.ref, i]));
  const packFoods = new Map(pack.foodItems.map((f) => [f.ref, f]));

  const ingRows = await db.select().from(s.ingredients);
  const aliasRows = await db
    .select()
    .from(s.ingredientAliases)
    .where(eq(s.ingredientAliases.isPrimary, true));
  const facts = await db.select().from(s.nutritionFacts);
  const factBy = new Map(facts.map((f) => [`${f.subjectType}:${f.subjectId}`, f]));

  const ingredients = new Map<string, CatalogIngredient>();
  const byPackRef = new Map<string, CatalogIngredient>();
  for (const r of ingRows) {
    const names = aliasRows.filter((a) => a.ingredientId === r.id && !a.userId);
    const p = r.packRef ? packIngredients.get(r.packRef) : undefined;
    const fact = factBy.get(`ingredient:${r.id}`);
    const ing: CatalogIngredient = {
      id: r.id,
      packRef: r.packRef,
      canonicalName: r.canonicalName,
      category: r.category,
      name: {
        en: names.find((a) => a.locale === "en")?.alias ?? r.canonicalName,
        ja: names.find((a) => a.locale === "ja")?.alias ?? r.canonicalName,
      },
      per100g: fact ? nutrientsOf(fact) : ZERO,
      unitWeightG: p?.unitWeightG ?? null,
      typicalPricePer100g: p?.typicalPricePer100g ?? null,
      defaultStorage: p?.defaultStorage ?? "pantry",
    };
    ingredients.set(r.id, ing);
    if (r.packRef) byPackRef.set(r.packRef, ing);
  }

  const recipeRows = await db.select().from(s.recipes);
  const riRows = recipeRows.length
    ? await db.select().from(s.recipeIngredients).where(inArray(s.recipeIngredients.recipeId, recipeRows.map((r) => r.id)))
    : [];
  const recipes: CatalogRecipe[] = recipeRows.map((r) => {
    const items = riRows
      .filter((ri) => ri.recipeId === r.id && ri.ingredientId)
      .sort((a, b) => a.position - b.position)
      .map((ri) => ({ ingredientId: ri.ingredientId!, grams: ri.quantityG ?? 0, optional: ri.optional }));
    const total = sum(items.map((i) => scale(ingredients.get(i.ingredientId)?.per100g ?? ZERO, i.grams)));
    const perServing = rounded(scale(total, 100 / Math.max(r.servings, 0.01)));
    return {
      id: r.id,
      packRef: r.packRef,
      ownerUserId: r.ownerUserId,
      title: { en: r.title.en ?? r.title.ja ?? "", ja: r.title.ja ?? r.title.en ?? "" },
      cuisine: r.cuisine,
      servings: r.servings,
      cookMinutes: r.cookMinutes,
      steps: { en: r.steps.en ?? [], ja: r.steps.ja ?? [] },
      ingredients: items,
      perServing,
    };
  });

  const foodRows = await db.select().from(s.foodItems).where(eq(s.foodItems.active, true));
  const foodItems = new Map<string, CatalogFoodItem>();
  for (const f of foodRows) {
    const fact = factBy.get(`food_item:${f.id}`);
    const p = f.packRef ? packFoods.get(f.packRef) : undefined;
    foodItems.set(f.id, {
      id: f.id,
      packRef: f.packRef,
      name: { en: f.name.en ?? f.name.ja ?? "", ja: f.name.ja ?? f.name.en ?? "" },
      category: f.category,
      servingSizeG: f.servingSizeG,
      perServing: fact ? nutrientsOf(fact) : ZERO,
      typicalPrice: p?.typicalPrice ?? null,
    });
  }

  const equivalents = new Map<string, Array<{ sourceId: string; factor: number }>>();
  for (const e of pack.equivalents) {
    const t = byPackRef.get(e.target);
    const src = byPackRef.get(e.source);
    if (t && src) equivalents.set(t.id, [...(equivalents.get(t.id) ?? []), { sourceId: src.id, factor: e.factor }]);
  }

  const expiryRows = await db.select().from(s.expiryDefaults).where(eq(s.expiryDefaults.marketCode, marketCode));
  const expiryDays = new Map(expiryRows.map((e) => [`${e.category}:${e.storageLocation}`, e.shelfLifeDays]));

  return { marketCode, ingredients, byPackRef, recipes, foodItems, equivalents, expiryDays };
}
