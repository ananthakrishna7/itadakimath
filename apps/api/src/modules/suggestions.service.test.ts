import { describe, expect, it } from "vitest";
import type { Catalog } from "../lib/catalog.js";
import { planSuggestions, slotFor } from "./suggestions.service.js";

const zero = { caloriesKcal: 0, proteinG: 0, carbsG: 0, fatG: 0, fiberG: 0, saltEquivG: 0 };
const ing = (id: string, en: string, category = "vegetable", price = 20) => ({
  id, packRef: null, canonicalName: en, category, name: { en, ja: en }, per100g: zero, unitWeightG: 100, typicalPricePer100g: price, defaultStorage: "fridge",
});

function catalog(): Catalog {
  const ingredients = new Map([ing("cab", "Cabbage"), ing("pork", "Pork", "meat", 200), ing("salmon", "Salmon", "fish", 250)].map((i) => [i.id, i]));
  return {
    marketCode: "JP",
    ingredients,
    byPackRef: new Map(),
    recipes: [
      { id: "stirfry", packRef: null, ownerUserId: null, title: { en: "Stir fry", ja: "炒め" }, cuisine: null, servings: 1, cookMinutes: 10, steps: { en: [], ja: [] },
        ingredients: [{ ingredientId: "cab", grams: 200, optional: false }, { ingredientId: "pork", grams: 80, optional: false }], perServing: { ...zero, caloriesKcal: 550, proteinG: 22 } },
      { id: "salmon", packRef: null, ownerUserId: null, title: { en: "Salmon", ja: "鮭" }, cuisine: null, servings: 1, cookMinutes: 10, steps: { en: [], ja: [] },
        ingredients: [{ ingredientId: "salmon", grams: 100, optional: false }], perServing: { ...zero, caloriesKcal: 550, proteinG: 22 } },
      { id: "private", packRef: null, ownerUserId: "someone-else", title: { en: "Secret", ja: "秘密" }, cuisine: null, servings: 1, cookMinutes: 10, steps: { en: [], ja: [] },
        ingredients: [], perServing: { ...zero, caloriesKcal: 550, proteinG: 30 } },
    ],
    foodItems: new Map(),
    equivalents: new Map(),
    expiryDays: new Map(),
  };
}

const pantryItem = (ingredientId: string, quantityG: number, daysToExpiry: number) => ({
  id: `${ingredientId}-1`, ingredientId, displayName: ingredientId, name: null, quantityG, storageLocation: "fridge", expiresOn: null, daysToExpiry, status: "in_stock" as const,
});

const base = { targets: null, eaten: { caloriesKcal: 0, proteinG: 0, carbsG: 0, fatG: 0, saltEquivG: 0 }, dailyAllowance: 1500, localHour: 19, pricePerG: new Map<string, number>(), userId: "me" };

describe("slotFor", () => {
  it("maps local hours to meal slots", () => {
    expect(slotFor(7)).toEqual({ slot: "breakfast", mealsLeft: 3 });
    expect(slotFor(12).slot).toBe("lunch");
    expect(slotFor(19).slot).toBe("dinner");
    expect(slotFor(23).slot).toBe("snack");
  });
});

describe("planSuggestions", () => {
  it("ranks the recipe that uses expiring stock first and explains why", () => {
    const r = planSuggestions({ ...base, catalog: catalog(), pantry: [pantryItem("cab", 500, 1), pantryItem("pork", 200, 2)] });
    expect(r.suggestions[0]!.id).toBe("stirfry");
    expect(r.suggestions[0]!.costToBuy).toBe(0);
    expect(r.suggestions[0]!.reasons.map((x) => x.code)).toEqual(expect.arrayContaining(["uses_expiring", "pantry_coverage"]));
  });

  it("prices what is missing and flags meals over the per-meal budget", () => {
    const r = planSuggestions({ ...base, dailyAllowance: 100, catalog: catalog(), pantry: [] });
    const salmon = r.suggestions.find((s) => s.id === "salmon")!;
    expect(salmon.costToBuy).toBe(250);
    expect(salmon.missing).toEqual([{ name: { en: "Salmon", ja: "Salmon" }, grams: 100 }]);
    expect(salmon.reasons.map((x) => x.code)).toContain("over_budget");
  });

  it("still penalises cost when the budget is already used up", () => {
    const r = planSuggestions({ ...base, dailyAllowance: 0, catalog: catalog(), pantry: [] });
    expect(r.perMealBudget).toBe(0);
    const salmon = r.suggestions.find((s) => s.id === "salmon")!;
    expect(salmon.reasons.map((x) => x.code)).toContain("over_budget");
    const withBudget = planSuggestions({ ...base, dailyAllowance: 3000, catalog: catalog(), pantry: [] }).suggestions.find((s) => s.id === "salmon")!;
    expect(salmon.score).toBeLessThan(withBudget.score);
  });

  it("never suggests another user's private recipes and ignores expired stock", () => {
    const expired = { ...pantryItem("salmon", 300, -1), status: "expired" as const };
    const r = planSuggestions({ ...base, catalog: catalog(), pantry: [expired] });
    expect(r.suggestions.some((s) => s.id === "private")).toBe(false);
    expect(r.suggestions.find((s) => s.id === "salmon")!.pantryCoverage).toBe(0);
  });
});
