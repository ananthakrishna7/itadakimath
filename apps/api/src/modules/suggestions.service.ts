/**
 * Rules-based meal suggestions (docs/diagrams/seq-meal-plan-generation.png, FR-PLAN-001..004).
 * Deterministic: no AI. Scores recipes and convenience items for the next meal.
 */
import { sql } from "drizzle-orm";
import { schema as s, type Db } from "@itadakimath/db";
import type { InventoryItem, Macros, Name, Suggestion, SuggestionsResponse, Targets } from "@itadakimath/contracts";
import type { Catalog } from "../lib/catalog.js";

export interface PlannerInput {
  catalog: Catalog;
  pantry: InventoryItem[];
  targets: Targets | null;
  eaten: Macros;
  dailyAllowance: number | null;
  localHour: number;
  /** ingredient id → price per gram from the user's own receipts */
  pricePerG: Map<string, number>;
  userId: string;
  limit?: number;
}

const DEFAULT_TARGETS = { caloriesKcal: 2000, proteinG: 60 };

export function slotFor(hour: number): { slot: SuggestionsResponse["slot"]; mealsLeft: number } {
  if (hour < 10) return { slot: "breakfast", mealsLeft: 3 };
  if (hour < 15) return { slot: "lunch", mealsLeft: 2 };
  if (hour < 21) return { slot: "dinner", mealsLeft: 1 };
  return { slot: "snack", mealsLeft: 1 };
}

/** 0..1 penalty for spending `cost` against a per-meal budget; with no money left, any cost is fully over. */
function overBudgetFactor(cost: number, perMealBudget: number | null): number {
  if (perMealBudget === null) return 0;
  if (perMealBudget <= 0) return cost > 0 ? 1 : 0;
  return Math.min(1, Math.max(0, (cost - perMealBudget) / perMealBudget));
}

const urgencyWeight = (days: number) => (days <= 1 ? 1 : days <= 3 ? 0.6 : days <= 7 ? 0.25 : 0);

export function planSuggestions(input: PlannerInput): SuggestionsResponse {
  const { catalog } = input;
  const { slot, mealsLeft } = slotFor(input.localHour);
  const t = input.targets ?? DEFAULT_TARGETS;
  const remainingKcal = t.caloriesKcal - input.eaten.caloriesKcal;
  const remainingProtein = t.proteinG - input.eaten.proteinG;
  const mealCalories = Math.round(slot === "snack" ? Math.min(400, Math.max(150, remainingKcal)) : Math.min(1200, Math.max(250, remainingKcal / mealsLeft)));
  const mealProtein = Math.max(10, remainingProtein / mealsLeft);
  const perMealBudget = input.dailyAllowance !== null ? Math.round(input.dailyAllowance / mealsLeft) : null;

  // pantry by ingredient, soonest-expiring first (expired items are excluded)
  const stock = new Map<string, InventoryItem[]>();
  for (const item of input.pantry) {
    if (!item.ingredientId || item.status === "expired" || item.quantityG <= 0) continue;
    stock.set(item.ingredientId, [...(stock.get(item.ingredientId) ?? []), item]);
  }
  for (const list of stock.values()) list.sort((a, b) => (a.daysToExpiry ?? 9999) - (b.daysToExpiry ?? 9999));

  const pricePerG = (ingredientId: string) => input.pricePerG.get(ingredientId) ?? (catalog.ingredients.get(ingredientId)?.typicalPricePer100g ?? 50) / 100;

  const fit = (m: Macros) => {
    const kcalFit = 1 - Math.min(1, Math.abs(m.caloriesKcal - mealCalories) / mealCalories);
    const proteinFit = Math.min(1, m.proteinG / mealProtein);
    return { kcalFit, proteinFit };
  };

  const results: Suggestion[] = [];

  for (const r of catalog.recipes) {
    if (r.ownerUserId && r.ownerUserId !== input.userId) continue;
    let totalValue = 0;
    let usedValue = 0;
    let urgency = 0;
    let costToBuy = 0;
    const usesExpiring: Suggestion["usesExpiring"] = [];
    const missing: Suggestion["missing"] = [];

    for (const ri of r.ingredients) {
      const need = ri.grams / r.servings;
      const ing = catalog.ingredients.get(ri.ingredientId);
      if (!ing) continue;
      const pools: Array<{ items: InventoryItem[]; factor: number }> = [
        { items: stock.get(ri.ingredientId) ?? [], factor: 1 },
        ...(catalog.equivalents.get(ri.ingredientId) ?? []).map((e) => ({ items: stock.get(e.sourceId) ?? [], factor: e.factor })),
      ];
      const havePieces = pools.flatMap((p) => p.items.map((it) => ({ it, grams: it.quantityG / p.factor })));
      if (ri.optional && havePieces.length === 0) continue;

      const value = need * pricePerG(ri.ingredientId);
      totalValue += value;
      let left = need;
      for (const { it, grams } of havePieces) {
        if (left <= 0) break;
        const take = Math.min(grams, left);
        left -= take;
        const share = (take / need) * value;
        usedValue += share;
        const d = it.daysToExpiry ?? 9999;
        urgency += urgencyWeight(d) * (take / need);
        if (d <= 3 && !usesExpiring.some((u) => u.name.en === ing.name.en)) usesExpiring.push({ name: ing.name, daysToExpiry: d });
      }
      if (left > 0.5) {
        costToBuy += left * pricePerG(ri.ingredientId);
        if (ing.category !== "condiment") missing.push({ name: ing.name, grams: Math.round(left) });
      }
    }

    const coverage = totalValue > 0 ? usedValue / totalValue : 0;
    const urgencyNorm = Math.min(1, urgency / 2);
    const { kcalFit, proteinFit } = fit(r.perServing);
    const overBudget = overBudgetFactor(costToBuy, perMealBudget);
    const score = 40 * urgencyNorm + 25 * coverage + 20 * kcalFit + 15 * proteinFit - 30 * overBudget;

    const reasons: Suggestion["reasons"] = [];
    for (const u of usesExpiring.slice(0, 2)) reasons.push({ code: "uses_expiring", params: { en: u.name.en, ja: u.name.ja, days: u.daysToExpiry } });
    if (coverage >= 0.5) reasons.push({ code: "pantry_coverage", params: { pct: Math.round(coverage * 100) } });
    reasons.push({ code: "cost_to_buy", params: { amount: Math.round(costToBuy) } });
    if (kcalFit >= 0.7) reasons.push({ code: "fits_calories", params: { kcal: r.perServing.caloriesKcal } });
    if (r.perServing.proteinG >= mealProtein) reasons.push({ code: "high_protein", params: { g: r.perServing.proteinG } });
    if (overBudget > 0) reasons.push({ code: "over_budget" });

    results.push({
      kind: "recipe",
      id: r.id,
      title: r.title,
      score: Math.round(score * 10) / 10,
      costToBuy: Math.round(costToBuy),
      perServing: r.perServing,
      pantryCoverage: Math.round(coverage * 100) / 100,
      usesExpiring,
      missing,
      reasons,
    });
  }

  for (const f of catalog.foodItems.values()) {
    const cost = f.typicalPrice ?? 0;
    const { kcalFit, proteinFit } = fit(f.perServing);
    const overBudget = overBudgetFactor(cost, perMealBudget);
    const score = 20 * kcalFit + 15 * proteinFit - 30 * overBudget;
    const reasons: Suggestion["reasons"] = [{ code: "no_cooking" }, { code: "cost_to_buy", params: { amount: cost } }];
    if (kcalFit >= 0.7) reasons.push({ code: "fits_calories", params: { kcal: f.perServing.caloriesKcal } });
    if (f.perServing.proteinG >= mealProtein) reasons.push({ code: "high_protein", params: { g: f.perServing.proteinG } });
    if (overBudget > 0) reasons.push({ code: "over_budget" });
    results.push({
      kind: "food_item",
      id: f.id,
      title: f.name,
      score: Math.round(score * 10) / 10,
      costToBuy: cost,
      perServing: { caloriesKcal: f.perServing.caloriesKcal, proteinG: f.perServing.proteinG, carbsG: f.perServing.carbsG, fatG: f.perServing.fatG, saltEquivG: f.perServing.saltEquivG },
      pantryCoverage: 0,
      usesExpiring: [],
      missing: [],
      reasons,
    });
  }

  results.sort((a, b) => b.score - a.score);
  return { slot, mealCalories, perMealBudget, suggestions: results.slice(0, input.limit ?? 6) };
}

/** Latest price per gram per ingredient from the user's confirmed receipts. */
export async function userPrices(db: Db, userId: string): Promise<Map<string, number>> {
  const rows = await db.execute<{ ingredient_id: string; per_g: string }>(sql`
    select distinct on (l.ingredient_id) l.ingredient_id, (l.line_total - l.discount) / nullif(l.stock_grams, 0) as per_g
    from ${s.receiptLines} l join ${s.receipts} r on r.id = l.receipt_id
    where r.user_id = ${userId} and r.status = 'confirmed' and l.ingredient_id is not null and l.stock_grams > 0
    order by l.ingredient_id, r.created_at desc`);
  return new Map(rows.filter((r) => r.per_g !== null).map((r) => [r.ingredient_id, Number(r.per_g)]));
}

export type { Name };
