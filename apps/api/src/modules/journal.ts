import { and, asc, eq, gte, inArray, lt } from "drizzle-orm";
import { Hono } from "hono";
import { JournalCreateBody, SatietyBody, type JournalEntry, type Macros } from "@itadakimath/contracts";
import { schema as s, type Db, type Tx } from "@itadakimath/db";
import { rounded, scale } from "@itadakimath/nutrition-core";
import { uuidv7 } from "uuidv7";
import type { AppEnv } from "../context.js";
import { getCatalog } from "../lib/catalog.js";
import { problem } from "../lib/problem.js";
import { dayRange, localDate } from "../lib/time.js";
import { validate } from "../lib/validate.js";
import { consumeItem } from "./inventory.service.js";

const zero: Macros = { caloriesKcal: 0, proteinG: 0, carbsG: 0, fatG: 0, saltEquivG: 0 };
const addM = (a: Macros, b: Macros): Macros => ({
  caloriesKcal: a.caloriesKcal + b.caloriesKcal,
  proteinG: a.proteinG + b.proteinG,
  carbsG: a.carbsG + b.carbsG,
  fatG: a.fatG + b.fatG,
  saltEquivG: a.saltEquivG + b.saltEquivG,
});
const roundM = (m: Macros): Macros => ({
  caloriesKcal: Math.round(m.caloriesKcal),
  proteinG: Math.round(m.proteinG * 10) / 10,
  carbsG: Math.round(m.carbsG * 10) / 10,
  fatG: Math.round(m.fatG * 10) / 10,
  saltEquivG: Math.round(m.saltEquivG * 10) / 10,
});

export async function journalForDay(db: Db, userId: string, tz: string, day: string): Promise<JournalEntry[]> {
  const [start, end] = dayRange(day, tz);
  const entries = await db
    .select()
    .from(s.journalEntries)
    .where(and(eq(s.journalEntries.userId, userId), gte(s.journalEntries.eatenAt, start), lt(s.journalEntries.eatenAt, end)))
    .orderBy(asc(s.journalEntries.eatenAt));
  if (entries.length === 0) return [];
  const ids = entries.map((e) => e.id);
  const items = await db.select().from(s.journalItems).where(inArray(s.journalItems.journalEntryId, ids));
  const satiety = await db.select().from(s.satietyLogs).where(inArray(s.satietyLogs.journalEntryId, ids));
  return entries.map((e) => {
    const its = items.filter((i) => i.journalEntryId === e.id).map((i) => ({
      id: i.id,
      description: i.description,
      quantityG: i.quantityG,
      confidence: i.confidence,
      caloriesKcal: i.caloriesKcal,
      proteinG: i.proteinG,
      carbsG: i.carbsG,
      fatG: i.fatG,
      saltEquivG: i.saltEquivG,
    }));
    const sat = satiety.find((x) => x.journalEntryId === e.id);
    return {
      id: e.id,
      eatenAt: e.eatenAt.toISOString(),
      mealType: e.mealType,
      placeType: e.placeType,
      costAmount: e.costAmount,
      items: its,
      totals: roundM(its.reduce(addM, zero)),
      satiety: sat ? { hungerBefore: sat.hungerBefore, fullnessAfter: sat.fullnessAfter, energyScore: sat.energyScore } : null,
    };
  });
}

type JournalItemInsert = Macros & { description: string; quantityG?: number | null; recipeId?: string; foodItemId?: string; inventoryItemId?: string; confidence?: number };

/**
 * Insert-or-return by (user, clientId). Side effects (stock consumption, items, expenses) run in
 * `build` only when this call created the entry, so retries never double-count. A concurrent
 * duplicate blocks on the unique index until the first transaction commits, then sees the conflict.
 */
export async function insertJournalEntry(
  tx: Tx,
  input: {
    userId: string;
    clientId: string;
    mealType: string;
    inputType: string;
    eatenAt?: Date;
    placeType?: string | null;
    costAmount?: number | null;
    rawText?: string | null;
  },
  build: () => Promise<JournalItemInsert[]>,
): Promise<{ id: string; created: boolean }> {
  const id = uuidv7();
  const inserted = await tx
    .insert(s.journalEntries)
    .values({
      id,
      userId: input.userId,
      clientId: input.clientId,
      eatenAt: input.eatenAt ?? new Date(),
      mealType: input.mealType,
      inputType: input.inputType,
      rawText: input.rawText ?? null,
      placeType: input.placeType ?? null,
      costAmount: input.costAmount ?? null,
    })
    .onConflictDoNothing()
    .returning({ id: s.journalEntries.id });
  if (inserted.length === 0) {
    const [existing] = await tx.select({ id: s.journalEntries.id }).from(s.journalEntries).where(and(eq(s.journalEntries.userId, input.userId), eq(s.journalEntries.clientId, input.clientId)));
    return { id: existing!.id, created: false };
  }
  const items = await build();
  await tx.insert(s.journalItems).values(
    items.map((i) => ({
      id: uuidv7(),
      journalEntryId: id,
      recipeId: i.recipeId ?? null,
      foodItemId: i.foodItemId ?? null,
      inventoryItemId: i.inventoryItemId ?? null,
      description: i.description,
      quantityG: i.quantityG ?? null,
      caloriesKcal: i.caloriesKcal,
      proteinG: i.proteinG,
      carbsG: i.carbsG,
      fatG: i.fatG,
      saltEquivG: i.saltEquivG,
      confidence: i.confidence ?? 1,
    })),
  );
  if (input.costAmount && input.costAmount > 0 && (input.placeType === "konbini" || input.placeType === "restaurant")) {
    await tx.insert(s.expenses).values({
      id: uuidv7(),
      userId: input.userId,
      category: input.placeType === "konbini" ? "convenience" : "eating_out",
      amount: input.costAmount,
      currency: "JPY",
      spentAt: input.eatenAt ?? new Date(),
      journalEntryId: id,
      source: "manual",
    });
  }
  return { id, created: true };
}

export const journal = new Hono<AppEnv>()
  .get("/journal", async (c) => {
    const user = c.get("user");
    const day = c.req.query("date") ?? localDate(user.timezone);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) throw problem(400, "journal.invalid_date", "date must be YYYY-MM-DD");
    return c.json({ date: day, items: await journalForDay(c.get("db"), user.id, user.timezone, day) });
  })
  .post("/journal", validate("json", JournalCreateBody), async (c) => {
    const body = c.req.valid("json");
    const db = c.get("db");
    const user = c.get("user");
    const catalog = await getCatalog(db);
    const lang = user.locale === "ja" ? "ja" : "en";

    const result = await db.transaction(async (tx) => {
      const item = body.item;
      const inputType = item.kind === "manual" ? "text" : "from_pantry";
      return insertJournalEntry(
        tx,
        {
          userId: user.id,
          clientId: body.clientId,
          mealType: body.mealType,
          inputType,
          ...(body.eatenAt ? { eatenAt: new Date(body.eatenAt) } : {}),
          placeType: body.placeType ?? null,
          costAmount: body.costAmount ?? null,
          rawText: item.kind === "manual" ? item.description : null,
        },
        async () => {
          if (item.kind === "food_item") {
            const f = catalog.foodItems.get(item.foodItemId);
            if (!f) throw problem(422, "journal.unknown_food_item", "Unknown food item");
            const m = rounded(scale(f.perServing, item.servings * 100));
            return [{ description: f.name[lang], quantityG: f.servingSizeG ? f.servingSizeG * item.servings : null, foodItemId: f.id, confidence: 0.7, ...m }];
          }
          if (item.kind === "inventory") {
            const { item: inv, used } = await consumeItem(tx, user.id, item.inventoryItemId, item.grams, { type: "journal_item" });
            const ing = inv.ingredientId ? catalog.ingredients.get(inv.ingredientId) : undefined;
            if (!ing) throw problem(422, "journal.no_nutrition", "This pantry item has no nutrition data");
            return [{ description: inv.displayName, quantityG: used, inventoryItemId: inv.id, confidence: 0.9, ...rounded(scale(ing.per100g, used)) }];
          }
          return [{ description: item.description, caloriesKcal: item.caloriesKcal, proteinG: item.proteinG, carbsG: item.carbsG, fatG: item.fatG, saltEquivG: 0, confidence: 0.5 }];
        },
      );
    });
    return c.json({ id: result.id }, result.created ? 201 : 200);
  })
  .put("/journal/:id/satiety", validate("json", SatietyBody), async (c) => {
    const body = c.req.valid("json");
    const db = c.get("db");
    const user = c.get("user");
    const [e] = await db.select({ id: s.journalEntries.id }).from(s.journalEntries).where(and(eq(s.journalEntries.id, c.req.param("id")), eq(s.journalEntries.userId, user.id)));
    if (!e) throw problem(404, "journal.not_found", "Journal entry not found");
    const values = { hungerBefore: body.hungerBefore ?? null, fullnessAfter: body.fullnessAfter ?? null, energyScore: body.energyScore ?? null };
    await db.insert(s.satietyLogs).values({ id: uuidv7(), userId: user.id, journalEntryId: e.id, ...values }).onConflictDoUpdate({ target: s.satietyLogs.journalEntryId, set: values });
    return c.body(null, 204);
  })
  .delete("/journal/:id", async (c) => {
    const [r] = await c.get("db").delete(s.journalEntries).where(and(eq(s.journalEntries.id, c.req.param("id")), eq(s.journalEntries.userId, c.get("user").id))).returning({ id: s.journalEntries.id });
    if (!r) throw problem(404, "journal.not_found", "Journal entry not found");
    return c.body(null, 204);
  });
