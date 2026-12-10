import { and, eq } from "drizzle-orm";
import { Hono } from "hono";
import { z } from "zod";
import { CookBody, type CookResult, type Today } from "@itadakimath/contracts";
import { schema as s } from "@itadakimath/db";
import { rounded, scale } from "@itadakimath/nutrition-core";
import { uuidv7 } from "uuidv7";
import type { AppEnv } from "../context.js";
import { getCatalog } from "../lib/catalog.js";
import { problem } from "../lib/problem.js";
import { localDate, localHour, monthOf } from "../lib/time.js";
import { validate } from "../lib/validate.js";
import { budgetStatus } from "./budget.service.js";
import { consumeIngredient, listInventory } from "./inventory.service.js";
import { insertJournalEntry, journalForDay } from "./journal.js";
import { currentTargets } from "./profile.js";
import { planSuggestions, userPrices } from "./suggestions.service.js";

const SuggestQuery = z.object({ hour: z.coerce.number().int().min(0).max(23).optional(), limit: z.coerce.number().int().min(1).max(20).default(6) });

export const planning = new Hono<AppEnv>()
  .get("/suggestions/next-meal", async (c) => {
    const db = c.get("db");
    const user = c.get("user");
    const catalog = await getCatalog(db);
    const today = localDate(user.timezone);
    const [pantry, targets, entries, budget, prices] = await Promise.all([
      listInventory(db, user.id, catalog, today),
      currentTargets(db, user.id),
      journalForDay(db, user.id, user.timezone, today),
      budgetStatus(db, user.id, user.timezone, monthOf(today), today),
      userPrices(db, user.id),
    ]);
    const eaten = entries.reduce((a, e) => ({ caloriesKcal: a.caloriesKcal + e.totals.caloriesKcal, proteinG: a.proteinG + e.totals.proteinG, carbsG: a.carbsG + e.totals.carbsG, fatG: a.fatG + e.totals.fatG, saltEquivG: a.saltEquivG + e.totals.saltEquivG }), { caloriesKcal: 0, proteinG: 0, carbsG: 0, fatG: 0, saltEquivG: 0 });
    const q = SuggestQuery.safeParse({ hour: c.req.query("hour"), limit: c.req.query("limit") });
    if (!q.success) throw problem(400, "validation_failed", "hour must be 0-23 and limit 1-20");
    return c.json(
      planSuggestions({ catalog, pantry, targets, eaten, dailyAllowance: budget.dailyAllowance, localHour: q.data.hour ?? localHour(user.timezone), pricePerG: prices, userId: user.id, limit: q.data.limit }),
    );
  })
  .get("/today", async (c) => {
    const db = c.get("db");
    const user = c.get("user");
    const catalog = await getCatalog(db);
    const today = localDate(user.timezone);
    const [pantry, targets, entries, budget, prices] = await Promise.all([
      listInventory(db, user.id, catalog, today),
      currentTargets(db, user.id),
      journalForDay(db, user.id, user.timezone, today),
      budgetStatus(db, user.id, user.timezone, monthOf(today), today),
      userPrices(db, user.id),
    ]);
    const eaten = entries.reduce(
      (a, e) => ({ caloriesKcal: a.caloriesKcal + e.totals.caloriesKcal, proteinG: a.proteinG + e.totals.proteinG, carbsG: a.carbsG + e.totals.carbsG, fatG: a.fatG + e.totals.fatG, saltEquivG: a.saltEquivG + e.totals.saltEquivG }),
      { caloriesKcal: 0, proteinG: 0, carbsG: 0, fatG: 0, saltEquivG: 0 },
    );
    const body: Today = {
      date: today,
      targets,
      eaten: { caloriesKcal: Math.round(eaten.caloriesKcal), proteinG: Math.round(eaten.proteinG * 10) / 10, carbsG: Math.round(eaten.carbsG), fatG: Math.round(eaten.fatG), saltEquivG: Math.round(eaten.saltEquivG * 10) / 10 },
      entries: entries.length,
      budget,
      expiringSoon: pantry.filter((p) => p.daysToExpiry !== null && p.daysToExpiry <= 3).slice(0, 8),
      suggestions: planSuggestions({ catalog, pantry, targets, eaten, dailyAllowance: budget.dailyAllowance, localHour: localHour(user.timezone), pricePerG: prices, userId: user.id, limit: 3 }),
    };
    return c.json(body);
  })
  .post("/cook-sessions", validate("json", CookBody), async (c) => {
    const body = c.req.valid("json");
    if (body.eatServings > body.servings) throw problem(400, "cook.eat_more_than_cooked", "Can't eat more servings than cooked");
    const db = c.get("db");
    const user = c.get("user");
    const catalog = await getCatalog(db);
    const recipe = catalog.recipes.find((r) => r.id === body.recipeId && (!r.ownerUserId || r.ownerUserId === user.id));
    if (!recipe) throw problem(404, "recipe.not_found", "Recipe not found");
    const lang = user.locale === "ja" ? "ja" : "en";

    const result = await db.transaction(async (tx): Promise<{ created: boolean; body: CookResult }> => {
      const cookSessionId = uuidv7();
      const claimed = await tx
        .insert(s.cookSessions)
        .values({ id: cookSessionId, userId: user.id, clientId: body.clientId, recipeId: recipe.id, servingsCooked: body.servings, leftoverServings: body.servings - body.eatServings })
        .onConflictDoNothing()
        .returning({ id: s.cookSessions.id });
      if (claimed.length === 0) {
        // retry of a request that already succeeded: return it without touching the pantry again
        const [existing] = await tx.select({ id: s.cookSessions.id }).from(s.cookSessions).where(and(eq(s.cookSessions.userId, user.id), eq(s.cookSessions.clientId, body.clientId)));
        const [entry] = await tx.select({ id: s.journalEntries.id }).from(s.journalEntries).where(and(eq(s.journalEntries.userId, user.id), eq(s.journalEntries.clientId, body.clientId)));
        return { created: false, body: { cookSessionId: existing!.id, journalEntryId: entry?.id ?? null, consumed: [], shortfalls: [], perServing: recipe.perServing } };
      }
      const consumed: CookResult["consumed"] = [];
      const shortfalls: CookResult["shortfalls"] = [];
      for (const ri of recipe.ingredients) {
        const grams = (ri.grams * body.servings) / recipe.servings;
        const name = catalog.ingredients.get(ri.ingredientId)?.name ?? { en: "?", ja: "?" };
        const r = await consumeIngredient(tx, catalog, user.id, ri.ingredientId, grams, { type: "cook_session", id: cookSessionId });
        if (r.consumedG > 0) consumed.push({ name, grams: r.consumedG });
        // condiments are pantry staples nobody tracks by the gram; don't report them as missing
        const isCondiment = catalog.ingredients.get(ri.ingredientId)?.category === "condiment";
        if (r.shortfallG > 0 && !ri.optional && !isCondiment) shortfalls.push({ name, grams: r.shortfallG });
      }
      let journalEntryId: string | null = null;
      if (body.eatServings > 0) {
        const m = rounded(scale(recipe.perServing, body.eatServings * 100));
        const entry = await insertJournalEntry(
          tx,
          { userId: user.id, clientId: body.clientId, mealType: body.mealType, inputType: "from_plan", placeType: "home" },
          async () => [{ description: recipe.title[lang], recipeId: recipe.id, confidence: 0.85, ...m }],
        );
        journalEntryId = entry.id;
      }
      return { created: true, body: { cookSessionId, journalEntryId, consumed, shortfalls, perServing: recipe.perServing } };
    });
    return c.json(result.body, result.created ? 201 : 200);
  });
