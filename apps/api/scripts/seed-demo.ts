/**
 * Seeds a realistic demo account ("Yui", solo office worker in Tokyo) with two weeks of history,
 * driving the real API in-process so all data goes through the same validation and transactions.
 *
 *   pnpm --filter @itadakimath/api seed:demo
 *
 * Re-running deletes and recreates the demo account. Other accounts are untouched.
 */
import { randomUUID } from "node:crypto";
import { eq, sql } from "drizzle-orm";
import { createDb, runMigrations, schema as s, seedMarketPack } from "@itadakimath/db";
import { createApp } from "../src/app.js";
import { loadEnv } from "../src/env.js";

const EMAIL = process.env.DEMO_EMAIL ?? "demo@itadakimath.test";
const PASSWORD = process.env.DEMO_PASSWORD ?? "itadakimath-demo";
const DAYS = 14;
const TZ = "Asia/Tokyo";

const env = loadEnv({ ...process.env, ITM_OPEN_REGISTRATION: "true" });
await runMigrations(env.DATABASE_URL);
const { db, close } = createDb(env.DATABASE_URL);
await seedMarketPack(db, "JP");
const app = createApp({ db, env });

// deterministic randomness so every run produces the same story
let seed = 20261210;
const rand = () => ((seed = (seed * 1664525 + 1013904223) % 2 ** 32) / 2 ** 32);
const pick = <T,>(xs: T[]): T => xs[Math.floor(rand() * xs.length)]!;

let token = "";
async function call<T = any>(method: string, path: string, body?: unknown): Promise<T> {
  const res = await app.request(path, {
    method,
    headers: { authorization: `Bearer ${token}`, ...(body !== undefined ? { "content-type": "application/json" } : {}) },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`${method} ${path} → ${res.status} ${text}`);
  return (text ? JSON.parse(text) : null) as T;
}

// ── dates in Tokyo ──
const tokyoToday = new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date());
const dayOffset = (d: string, n: number) => {
  const x = new Date(`${d}T00:00:00Z`);
  x.setUTCDate(x.getUTCDate() + n);
  return x.toISOString().slice(0, 10);
};
const at = (date: string, hhmm: string) => `${date}T${hhmm}:00+09:00`;
const weekday = (date: string) => new Date(`${date}T12:00:00+09:00`).getUTCDay(); // 0 Sun … 6 Sat
const nowTokyoHHMM = new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date());

// ── reset demo user ──
await db.delete(s.users).where(sql`lower(${s.users.email}) = lower(${EMAIL})`);
const reg = await app.request("/v1/auth/register", {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ email: EMAIL, password: PASSWORD, displayName: "Yui", locale: "en", timezone: TZ }),
});
if (!reg.ok) throw new Error(`register failed: ${reg.status} ${await reg.text()}`);
token = ((await reg.json()) as { token: string }).token;
const [user] = await db.select().from(s.users).where(sql`lower(${s.users.email}) = lower(${EMAIL})`);
// backdate the account so the history looks natural
await db.update(s.users).set({ createdAt: new Date(`${dayOffset(tokyoToday, -DAYS)}T09:00:00+09:00`) }).where(eq(s.users.id, user!.id));

await call("PUT", "/v1/profile", { birthDate: "1997-05-14", sexForCalc: "female", heightCm: 158, weightKg: 52, activityLevel: "light", goal: "maintain" });

const recipes = (await call<{ items: any[] }>("GET", "/v1/recipes")).items;
const foods = (await call<{ items: any[] }>("GET", "/v1/food-items")).items;
const recipe = (ja: string) => recipes.find((r) => r.title.ja === ja)!;
const food = (en: string) => foods.find((f) => f.name.en === en)!;

// ── budgets for the months covered ──
const months = [...new Set([dayOffset(tokyoToday, -DAYS).slice(0, 7), tokyoToday.slice(0, 7)])];
for (const m of months) await call("PUT", `/v1/budgets/${m}`, { totalAmount: 40000 });

// ── supermarket receipts (exact totals, 8% food tax added at the till) ──
type Line = [name: string, price: number, qty?: number];
const STORES = ["スーパーみどり 中央店", "マルエツ風 駅前店", "まいばすけっと風 2丁目店"];
function receiptText(date: string, store: string, lines: Line[]): string {
  const [y, m, d] = date.split("-");
  let subtotal = 0;
  const body = lines.map(([name, price, qty]) => {
    const total = price * (qty ?? 1);
    subtotal += total;
    return qty && qty > 1 ? `${name}  ¥${total}※\n  ${qty}コ X 単${price}` : `${name}  ¥${price}※`;
  });
  const tax = Math.floor(subtotal * 0.08);
  return [store, `${y}年${m}月${d}日 18:4${Math.floor(rand() * 9)}  レジ0${1 + Math.floor(rand() * 4)}`, ...body, "レジ袋  ¥5", `小計  ¥${subtotal + 5}`, `消費税等(8%)  ¥${tax}`, `合計  ¥${subtotal + 5 + tax}`, "お預り  ¥5,000"].join("\n");
}
const BASKETS: Line[][] = [
  [["ｷｬﾍﾞﾂ", 198], ["国産鶏もも肉", 398], ["たまご 10個入", 258], ["玉ねぎ", 68, 2], ["にんじん", 49, 2], ["納豆", 88, 3], ["米 5kg", 2380], ["しょうゆ", 248]],
  [["豚ロース", 498], ["もやし", 39, 2], ["木綿豆腐", 88, 2], ["長ねぎ", 128], ["バナナ", 158], ["ヨーグルト", 178]],
  [["生鮭", 298, 2], ["ほうれん草", 178], ["じゃがいも", 49, 3], ["カレールウ", 238], ["牛乳", 228], ["トマト", 98]],
  [["豚ひき肉", 348], ["木綿豆腐", 88], ["みそ", 298], ["ｷｬﾍﾞﾂ", 178], ["納豆", 88, 3], ["もやし", 39]],
  [["国産鶏むね肉", 298, 2], ["なす", 68, 3], ["たまご 10個入", 268], ["玉ねぎ", 68, 2], ["バナナ", 168], ["ヨーグルト", 178]],
  [["生鮭", 318], ["ほうれん草", 168], ["長ねぎ", 128], ["にんじん", 49, 2], ["食パン", 158], ["木綿豆腐", 88]],
];
const shoppingDays = [-14, -11, -8, -5, -3, -1].map((n) => dayOffset(tokyoToday, n));

async function shop(date: string, i: number) {
  const r = await call("POST", "/v1/receipts/parse", { text: receiptText(date, STORES[i % STORES.length]!, BASKETS[i % BASKETS.length]!) });
  await call("POST", `/v1/receipts/${r.id}/confirm`, {});
}

// ── meals ──
const log = (date: string, hhmm: string, mealType: string, item: unknown, extra: Record<string, unknown> = {}) =>
  call<{ id: string }>("POST", "/v1/journal", { clientId: randomUUID(), mealType, eatenAt: at(date, hhmm), item, ...extra });

async function rate(id: string) {
  if (rand() < 0.3) return;
  const fullnessAfter = 2 + Math.floor(rand() * 3);
  await call("PUT", `/v1/journal/${id}/satiety`, { hungerBefore: 2 + Math.floor(rand() * 3), fullnessAfter, energyScore: Math.min(5, fullnessAfter + Math.floor(rand() * 2)) });
}

/** Home-cooked meal: the cook session deducts the pantry; the journal entry carries the real meal time. */
async function cookAndLog(date: string, hhmm: string, mealType: string, ja: string) {
  const r = recipe(ja);
  await call("POST", "/v1/cook-sessions", { recipeId: r.id, servings: 1, eatServings: 0, mealType, clientId: randomUUID() });
  const e = await log(date, hhmm, mealType, { kind: "manual", description: r.title.en, caloriesKcal: r.perServing.caloriesKcal, proteinG: r.perServing.proteinG, carbsG: r.perServing.carbsG, fatG: r.perServing.fatG }, { placeType: "home" });
  await rate(e.id);
}

async function fromPantry(date: string, hhmm: string, mealType: string, ingredientEn: string, grams: number) {
  const inv = (await call<{ items: any[] }>("GET", "/v1/inventory")).items.find((i) => i.name?.en === ingredientEn && i.status === "in_stock");
  if (!inv) return false;
  const e = await log(date, hhmm, mealType, { kind: "inventory", inventoryItemId: inv.id, grams: Math.min(grams, inv.quantityG) }, { placeType: "home" });
  await rate(e.id);
  return true;
}

async function konbini(date: string, hhmm: string, mealType: string, items: string[], place: "konbini" | "work" = "konbini") {
  for (const [i, en] of items.entries()) {
    const f = food(en);
    const e = await log(date, hhmm, mealType, { kind: "food_item", foodItemId: f.id }, { placeType: place === "konbini" ? "konbini" : "work", costAmount: f.typicalPrice });
    if (i === 0) await rate(e.id);
  }
}

const DINNERS = ["肉野菜炒め", "豚の生姜焼き", "鮭の塩焼き定食", "親子丼", "麻婆豆腐", "カレーライス"];
const LUNCHES = [["Salmon onigiri", "Salad chicken"], ["Makunouchi bento"], ["Cold soba", "Boiled egg"], ["Salmon onigiri", "Green salad", "Boiled egg"]];

let shopIndex = 0;
for (let n = -DAYS; n <= 0; n++) {
  const date = dayOffset(tokyoToday, n);
  if (shoppingDays.includes(date)) await shop(date, shopIndex++);
  const dow = weekday(date);
  const weekend = dow === 0 || dow === 6;
  const isToday = n === 0;

  // breakfast
  const b = rand();
  if (b < 0.4) await cookAndLog(date, "07:30", "breakfast", "納豆ごはん");
  else if (b < 0.75) {
    (await fromPantry(date, "07:20", "breakfast", "Plain yogurt", 100)) || (await konbini(date, "07:50", "breakfast", ["Salmon onigiri"]));
    await fromPantry(date, "07:21", "breakfast", "Banana", 100);
  } else if (!weekend) await konbini(date, "08:10", "breakfast", ["Salmon onigiri"]);

  // lunch
  if (isToday && nowTokyoHHMM < "12:40") continue;
  if (weekend) await cookAndLog(date, "12:30", "lunch", pick(["親子丼", "納豆ごはん", "カレーライス"]));
  else await konbini(date, "12:25", "lunch", pick(LUNCHES), rand() < 0.3 ? "work" : "konbini");
  if (isToday) continue;

  // snack
  if (rand() < 0.35) await fromPantry(date, "15:30", "snack", "Banana", 100);

  // dinner
  if (dow === 5) {
    const f = food("Grilled-fish set meal");
    const e = await log(date, "20:00", "dinner", { kind: "food_item", foodItemId: f.id }, { placeType: "restaurant", costAmount: 980 });
    await rate(e.id);
  } else if (rand() < 0.12) {
    await konbini(date, "21:30", "dinner", ["Makunouchi bento"]); // late night at work
  } else {
    await cookAndLog(date, "19:15", "dinner", pick(DINNERS));
    if (rand() < 0.4) await cookAndLog(date, "19:16", "dinner", "豆腐の味噌汁");
  }
}

// a little honest food waste: throw away anything past its date, except one
// item left visible so the "expired" state shows in the pantry
const inv = (await call<{ items: any[] }>("GET", "/v1/inventory")).items;
const expired = inv.filter((i) => i.daysToExpiry !== null && i.daysToExpiry < 0);
for (const i of expired.slice(1)) await call("POST", `/v1/inventory/${i.id}/events`, { type: "discard" });

const today = await call("GET", "/v1/today");
const status = await call("GET", `/v1/budgets/${tokyoToday.slice(0, 7)}/status`);
console.log(
  JSON.stringify(
    {
      account: { email: EMAIL, password: PASSWORD },
      days: DAYS + 1,
      pantryItems: (await call<{ items: any[] }>("GET", "/v1/inventory")).items.length,
      eatenToday: today.eaten,
      budget: { spent: status.spent, remaining: status.remaining, dailyAllowance: status.dailyAllowance },
      nextMeal: today.suggestions?.suggestions?.[0]?.title?.en,
    },
    null,
    2,
  ),
);
await close();
