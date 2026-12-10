import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { makeTestApp } from "./helpers.js";

const t = makeTestApp();
let token: string;
let ids: Record<string, string> = {};

beforeAll(async () => {
  await t.reset();
  ({ token } = await t.signUp());
  await t.call("PUT", "/v1/profile", { token, body: { birthDate: "1995-01-01", sexForCalc: "female", heightCm: 160, weightKg: 55, activityLevel: "light", goal: "maintain" } });
  const ing = await t.call("GET", "/v1/ingredients", { token });
  ids = Object.fromEntries(ing.body.items.map((i: { id: string; name: { en: string } }) => [i.name.en, i.id]));
});
afterAll(() => t.close());

const stockOf = async (ingredient: string) => {
  const inv = await t.call("GET", "/v1/inventory", { token });
  return inv.body.items.filter((i: any) => i.ingredientId === ids[ingredient]).reduce((a: number, i: any) => a + i.quantityG, 0);
};

describe("idempotent writes", () => {
  it("a retried pantry journal entry deducts stock once", async () => {
    const add = await t.call("POST", "/v1/inventory", { token, body: { ingredientId: ids["Tofu (firm)"], quantityG: 300 } });
    const body = { clientId: randomUUID(), mealType: "lunch", item: { kind: "inventory", inventoryItemId: add.body.id, grams: 100 } };
    expect((await t.call("POST", "/v1/journal", { token, body })).status).toBe(201);
    expect((await t.call("POST", "/v1/journal", { token, body })).status).toBe(200);
    expect(await stockOf("Tofu (firm)")).toBe(200);
  });

  it("a retried cook request deducts ingredients once", async () => {
    await t.call("POST", "/v1/inventory", { token, body: { ingredientId: ids["Natto"], quantityG: 135 } });
    await t.call("POST", "/v1/inventory", { token, body: { ingredientId: ids["Rice (uncooked)"], quantityG: 1000 } });
    const recipes = await t.call("GET", "/v1/recipes", { token });
    const natto = recipes.body.items.find((r: any) => r.title.ja === "納豆ごはん");
    const body = { recipeId: natto.id, servings: 1, eatServings: 0, mealType: "breakfast", clientId: randomUUID() };
    const first = await t.call("POST", "/v1/cook-sessions", { token, body });
    const retry = await t.call("POST", "/v1/cook-sessions", { token, body });
    expect(first.status).toBe(201);
    expect(retry.status).toBe(200);
    expect(retry.body.cookSessionId).toBe(first.body.cookSessionId);
    expect(await stockOf("Natto")).toBe(90);
  });
});

describe("deleting a meal removes its spend", () => {
  it("cascades the konbini expense", async () => {
    const foods = await t.call("GET", "/v1/food-items", { token });
    const onigiri = foods.body.items.find((f: any) => f.name.en === "Salmon onigiri");
    const r = await t.call("POST", "/v1/journal", { token, body: { clientId: randomUUID(), mealType: "lunch", placeType: "konbini", costAmount: 160, item: { kind: "food_item", foodItemId: onigiri.id } } });
    const month = new Date().toISOString().slice(0, 7);
    const before = await t.call("GET", `/v1/budgets/${month}/status`, { token });
    expect((await t.call("DELETE", `/v1/journal/${r.body.id}`, { token })).status).toBe(204);
    const after = await t.call("GET", `/v1/budgets/${month}/status`, { token });
    expect(before.body.spent - after.body.spent).toBe(160);
  });
});

describe("routing and errors", () => {
  it("returns 404 for unknown paths when signed in", async () => {
    const r = await t.call("GET", "/v1/does-not-exist", { token });
    expect(r.status).toBe(404);
    expect(r.body.code).toBe("not_found");
  });

  it("returns 400, not 500, for malformed JSON", async () => {
    const res = await t.app.request("/v1/journal", { method: "POST", headers: { authorization: `Bearer ${token}`, "content-type": "application/json" }, body: "{not json" });
    expect(res.status).toBe(400);
  });

  it("validates suggestion query parameters", async () => {
    expect((await t.call("GET", "/v1/suggestions/next-meal?limit=abc", { token })).status).toBe(400);
    expect((await t.call("GET", "/v1/suggestions/next-meal?hour=25", { token })).status).toBe(400);
    const ok = await t.call("GET", "/v1/suggestions/next-meal?hour=8&limit=2", { token });
    expect(ok.body.suggestions).toHaveLength(2);
  });

  it("caps inventory amounts", async () => {
    const inv = await t.call("GET", "/v1/inventory", { token });
    const r = await t.call("POST", `/v1/inventory/${inv.body.items[0].id}/events`, { token, body: { type: "consume", quantityG: 1e12 } });
    expect(r.status).toBe(400);
  });
});

describe("browser sessions", () => {
  it("does not expose the session token in the body to web clients", async () => {
    const email = `web-${randomUUID()}@example.test`;
    const r = await t.call("POST", "/v1/auth/register", { body: { email, password: "correct horse battery" }, headers: { "x-itadakimath-client": "web" } });
    expect(r.status).toBe(201);
    expect(r.body.token).toBeUndefined();
    expect(r.headers.get("set-cookie")).toMatch(/itm_session=/);
  });

  it("marks the cookie Secure behind an HTTPS proxy", async () => {
    const r = await t.call("POST", "/v1/auth/login", { body: { email: (await t.signUp()).email, password: "correct horse battery" }, headers: { "x-forwarded-proto": "https" } });
    expect(r.headers.get("set-cookie")).toMatch(/Secure/i);
  });

  it("concurrent duplicate sign-ups give one account and a 409", async () => {
    const email = `race-${randomUUID()}@example.test`;
    const body = { email, password: "correct horse battery" };
    const results = await Promise.all([t.call("POST", "/v1/auth/register", { body }), t.call("POST", "/v1/auth/register", { body })]);
    expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
  });
});
