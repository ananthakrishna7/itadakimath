import { and, eq, ilike, isNull, or } from "drizzle-orm";
import { Hono } from "hono";
import type { FoodItem, Recipe } from "@itadakimath/contracts";
import { schema as s } from "@itadakimath/db";
import { normalizeFoodText } from "@itadakimath/market-packs";
import type { AppEnv } from "../context.js";
import { requireUser } from "../lib/auth.js";
import { getCatalog, type Catalog, type CatalogRecipe } from "../lib/catalog.js";
import { problem } from "../lib/problem.js";

export function toApiRecipe(r: CatalogRecipe, catalog: Catalog): Recipe {
  return {
    id: r.id,
    title: r.title,
    cuisine: r.cuisine,
    servings: r.servings,
    cookMinutes: r.cookMinutes,
    perServing: r.perServing,
    ingredients: r.ingredients.map((i) => ({ ingredientId: i.ingredientId, name: catalog.ingredients.get(i.ingredientId)?.name ?? { en: "?", ja: "?" }, grams: i.grams, optional: i.optional })),
    steps: r.steps,
  };
}

export const foods = new Hono<AppEnv>()
  .use(requireUser)
  .get("/foods/search", async (c) => {
    const q = normalizeFoodText(c.req.query("q") ?? "");
    if (q.length < 1) return c.json({ ingredients: [] });
    const db = c.get("db");
    const catalog = await getCatalog(db);
    const rows = await db
      .selectDistinct({ ingredientId: s.ingredientAliases.ingredientId })
      .from(s.ingredientAliases)
      .where(
        and(
          ilike(s.ingredientAliases.aliasNormalized, `%${q.replace(/[%_\\]/g, (m) => `\\${m}`)}%`),
          or(isNull(s.ingredientAliases.userId), eq(s.ingredientAliases.userId, c.get("user").id)),
        ),
      )
      .limit(20);
    return c.json({
      ingredients: rows.map((r) => catalog.ingredients.get(r.ingredientId)).filter((i) => !!i).map((i) => ({ id: i.id, name: i.name, category: i.category })),
    });
  })
  .get("/ingredients", async (c) => {
    const catalog = await getCatalog(c.get("db"));
    return c.json({ items: [...catalog.ingredients.values()].map((i) => ({ id: i.id, name: i.name, category: i.category })) });
  })
  .get("/recipes", async (c) => {
    const catalog = await getCatalog(c.get("db"));
    const userId = c.get("user").id;
    return c.json({ items: catalog.recipes.filter((r) => !r.ownerUserId || r.ownerUserId === userId).map((r) => toApiRecipe(r, catalog)) });
  })
  .get("/recipes/:id", async (c) => {
    const catalog = await getCatalog(c.get("db"));
    const r = catalog.recipes.find((x) => x.id === c.req.param("id") && (!x.ownerUserId || x.ownerUserId === c.get("user").id));
    if (!r) throw problem(404, "recipe.not_found", "Recipe not found");
    return c.json(toApiRecipe(r, catalog));
  })
  .get("/food-items", async (c) => {
    const catalog = await getCatalog(c.get("db"));
    const items: FoodItem[] = [...catalog.foodItems.values()].map((f) => ({ id: f.id, name: f.name, category: f.category, servingSizeG: f.servingSizeG, perServing: f.perServing, typicalPrice: f.typicalPrice }));
    return c.json({ items });
  });
