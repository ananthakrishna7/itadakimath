import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { makeTestApp } from "./helpers.js";

const t = makeTestApp();
const receiptText = readFileSync(fileURLToPath(new URL("../../../packages/market-packs/src/jp/fixtures/supermarket-exclusive.txt", import.meta.url)), "utf8");
let token: string;
let ids: Record<string, string> = {};

beforeAll(async () => {
  await t.reset();
  ({ token } = await t.signUp());
  const ing = await t.call("GET", "/v1/ingredients", { token });
  ids = Object.fromEntries(ing.body.items.map((i: { id: string; name: { en: string } }) => [i.name.en, i.id]));
});
afterAll(() => t.close());

describe("profile → targets", () => {
  it("computes deterministic targets and activates the account", async () => {
    const r = await t.call("PUT", "/v1/profile", {
      token,
      body: { birthDate: "1997-06-01", sexForCalc: "female", heightCm: 158, weightKg: 52, activityLevel: "light", goal: "maintain" },
    });
    expect(r.status).toBe(200);
    expect(r.body.targets).toMatchObject({ bmrKcal: 1202, proteinG: 52, saltEquivG: 6.5 });
    const me = await t.call("GET", "/v1/me", { token });
    expect(me.body).toMatchObject({ hasProfile: true, status: "active" });
  });

  it("refuses minors", async () => {
    const r = await t.call("PUT", "/v1/profile", { token, body: { birthDate: "2015-01-01", sexForCalc: "male", heightCm: 140, weightKg: 35, activityLevel: "light", goal: "maintain" } });
    expect(r.status).toBe(422);
  });
});

describe("receipt → pantry + budget", () => {
  let receiptId: string;

  it("parses and matches a Japanese receipt", async () => {
    const r = await t.call("POST", "/v1/receipts/parse", { token, body: { text: receiptText } });
    expect(r.status).toBe(201);
    receiptId = r.body.id;
    expect(r.body).toMatchObject({ storeName: "スーパーみどり 中央店", totalAmount: 1267, taxMode: "exclusive", warnings: [] });
    const byName = Object.fromEntries(r.body.lines.map((l: any) => [l.parsedName, l]));
    expect(byName["キャベツ"].ingredient.name.en).toBe("Cabbage");
    expect(byName["国産鶏むね肉"]).toMatchObject({ quantity: 2, stockGrams: 600 });
    expect(byName["たまご 10個入"].stockGrams).toBe(500);
    expect(byName["レジ袋"]).toMatchObject({ category: "non_food", addToInventory: false });
  });

  it("lets the user fix a line, then confirms everything in one step", async () => {
    const r0 = await t.call("GET", `/v1/receipts/${receiptId}`, { token });
    const tofu = r0.body.lines.find((l: any) => l.parsedName === "木綿豆腐");
    const patched = await t.call("PATCH", `/v1/receipts/${receiptId}/lines/${tofu.id}`, { token, body: { stockGrams: 350 } });
    expect(patched.body.lines.find((l: any) => l.id === tofu.id).stockGrams).toBe(350);

    const r = await t.call("POST", `/v1/receipts/${receiptId}/confirm`, { token, body: {} });
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ inventoryItemsCreated: 5, expense: { amount: 1267, category: "grocery" } });

    const again = await t.call("POST", `/v1/receipts/${receiptId}/confirm`, { token, body: {} });
    expect(again.status).toBe(409);

    const inv = await t.call("GET", "/v1/inventory", { token });
    const cabbage = inv.body.items.find((i: any) => i.ingredientId === ids["Cabbage"]);
    expect(cabbage).toMatchObject({ quantityG: 1200, storageLocation: "fridge", expiresOn: "2026-12-16" });
    expect(inv.body.items.find((i: any) => i.ingredientId === ids["Tofu (firm)"]).quantityG).toBe(350);
  });

  it("tracks the spend against a monthly budget", async () => {
    await t.call("PUT", "/v1/budgets/2026-12", { token, body: { totalAmount: 40000 } });
    const s = await t.call("GET", "/v1/budgets/2026-12/status", { token });
    expect(s.body).toMatchObject({ totalAmount: 40000, spent: 1267, remaining: 38733, byCategory: { grocery: 1267 } });
  });

  it("learns personal aliases from corrections", async () => {
    const r = await t.call("POST", "/v1/receipts/parse", { token, body: { text: "店\nﾑﾈﾆｸ徳用 ¥398\n合計 ¥398" } });
    const line = r.body.lines[0];
    expect(line.ingredient).toBeNull();
    await t.call("PATCH", `/v1/receipts/${r.body.id}/lines/${line.id}`, { token, body: { ingredientId: ids["Chicken breast"] } });
    const c = await t.call("POST", `/v1/receipts/${r.body.id}/confirm`, { token, body: {} });
    expect(c.body.aliasesLearned).toBe(1);
    const again = await t.call("POST", "/v1/receipts/parse", { token, body: { text: "店\nﾑﾈﾆｸ徳用 ¥398\n合計 ¥398" } });
    expect(again.body.lines[0].ingredient.name.en).toBe("Chicken breast");
  });
});

describe("pantry, cooking and journal", () => {
  it("cooks a recipe in one transaction, drawing cooked rice from raw rice stock", async () => {
    for (const [name, grams] of [["Chicken thigh", 300], ["Onion", 200], ["Rice (uncooked)", 2000], ["Soy sauce", 500], ["Sugar", 500]] as const) {
      expect((await t.call("POST", "/v1/inventory", { token, body: { ingredientId: ids[name], quantityG: grams } })).status).toBe(201);
    }
    const recipes = await t.call("GET", "/v1/recipes", { token });
    const oyako = recipes.body.items.find((r: any) => r.title.ja === "親子丼");
    const before = await t.call("GET", "/v1/today", { token });

    const r = await t.call("POST", "/v1/cook-sessions", { token, body: { recipeId: oyako.id, servings: 1, eatServings: 1, mealType: "dinner", clientId: randomUUID() } });
    expect(r.status).toBe(201);
    expect(r.body.shortfalls).toEqual([]);
    expect(r.body.consumed.map((c: any) => c.name.en)).toContain("Cooked rice");

    const inv = await t.call("GET", "/v1/inventory", { token });
    const rice = inv.body.items.find((i: any) => i.ingredientId === ids["Rice (uncooked)"]);
    expect(rice.quantityG).toBeCloseTo(2000 - 200 / 2.2, 0);
    const eggs = inv.body.items.find((i: any) => i.ingredientId === ids["Egg"]);
    expect(eggs.quantityG).toBe(400);

    const after = await t.call("GET", "/v1/today", { token });
    expect(after.body.eaten.caloriesKcal - before.body.eaten.caloriesKcal).toBe(oyako.perServing.caloriesKcal);
  });

  it("logs a konbini item with cost as a convenience expense, idempotently", async () => {
    const foods = await t.call("GET", "/v1/food-items", { token });
    const onigiri = foods.body.items.find((f: any) => f.name.en === "Salmon onigiri");
    const clientId = randomUUID();
    const body = { clientId, mealType: "lunch", placeType: "konbini", costAmount: 160, item: { kind: "food_item", foodItemId: onigiri.id } };
    const first = await t.call("POST", "/v1/journal", { token, body });
    const second = await t.call("POST", "/v1/journal", { token, body });
    expect(first.status).toBe(201);
    expect(second.status).toBe(200);
    expect(second.body.id).toBe(first.body.id);

    expect((await t.call("PUT", `/v1/journal/${first.body.id}/satiety`, { token, body: { hungerBefore: 4, fullnessAfter: 3 } })).status).toBe(204);
    const j = await t.call("GET", "/v1/journal", { token });
    expect(j.body.items.find((e: any) => e.id === first.body.id).satiety).toMatchObject({ hungerBefore: 4, fullnessAfter: 3 });
    const s = await t.call("GET", "/v1/budgets/2026-12/status", { token });
    expect(s.body.byCategory.convenience).toBe(160);
  });

  it("discards an item and removes it from the pantry", async () => {
    const inv = await t.call("GET", "/v1/inventory", { token });
    const sprouts = inv.body.items.find((i: any) => i.ingredientId === ids["Bean sprouts"]);
    expect((await t.call("POST", `/v1/inventory/${sprouts.id}/events`, { token, body: { type: "discard" } })).status).toBe(204);
    const after = await t.call("GET", "/v1/inventory", { token });
    expect(after.body.items.some((i: any) => i.id === sprouts.id)).toBe(false);
  });
});

describe("suggestions", () => {
  it("prefers recipes that use expiring pantry items", async () => {
    const r = await t.call("GET", "/v1/suggestions/next-meal?hour=19", { token });
    expect(r.status).toBe(200);
    expect(r.body.slot).toBe("dinner");
    const top = r.body.suggestions[0];
    expect(top.kind).toBe("recipe");
    expect(top.reasons.map((x: any) => x.code)).toContain("pantry_coverage");
    expect(r.body.suggestions.every((s: any, i: number, a: any[]) => i === 0 || a[i - 1].score >= s.score)).toBe(true);
  });
});

describe("isolation", () => {
  it("never exposes another user's data", async () => {
    const other = await t.signUp();
    const mine = await t.call("GET", "/v1/receipts", { token });
    const theirs = await t.call("GET", `/v1/receipts/${mine.body.items[0].id}`, { token: other.token });
    expect(theirs.status).toBe(404);
    const inv = await t.call("GET", "/v1/inventory", { token: other.token });
    expect(inv.body.items).toEqual([]);
  });
});
