import { and, asc, eq, gt, inArray, sql } from "drizzle-orm";
import { schema as s, type Db, type Tx } from "@itadakimath/db";
import type { InventoryItem, Name } from "@itadakimath/contracts";
import { uuidv7 } from "uuidv7";
import type { Catalog } from "../lib/catalog.js";
import { addDays, daysBetween } from "../lib/time.js";
import { problem } from "../lib/problem.js";

type Row = typeof s.inventoryItems.$inferSelect;
const EPS = 0.0005;

export function defaultExpiry(catalog: Catalog, category: string, storage: string, from: string): string | null {
  const days = catalog.expiryDays.get(`${category}:${storage}`);
  return days === undefined ? null : addDays(from, days);
}

export function toApiItem(row: Row, catalog: Catalog, today: string): InventoryItem {
  const ing = row.ingredientId ? catalog.ingredients.get(row.ingredientId) : undefined;
  const daysToExpiry = row.expiresOn ? daysBetween(today, row.expiresOn) : null;
  const status = (row.status === "in_stock" || row.status === "low") && daysToExpiry !== null && daysToExpiry < 0 ? "expired" : row.status;
  return {
    id: row.id,
    ingredientId: row.ingredientId,
    displayName: row.displayName,
    name: ing?.name ?? null,
    quantityG: Math.round(row.quantity * 10) / 10,
    storageLocation: row.storageLocation,
    expiresOn: row.expiresOn,
    daysToExpiry,
    status: status as InventoryItem["status"],
  };
}

export async function listInventory(db: Db | Tx, userId: string, catalog: Catalog, today: string) {
  const rows = await db
    .select()
    .from(s.inventoryItems)
    .where(and(eq(s.inventoryItems.userId, userId), inArray(s.inventoryItems.status, ["in_stock", "low"])))
    .orderBy(sql`${s.inventoryItems.expiresOn} asc nulls last`, asc(s.inventoryItems.displayName));
  return rows.map((r) => toApiItem(r, catalog, today));
}

export async function addStock(
  tx: Tx,
  input: {
    userId: string;
    ingredientId: string | null;
    displayName: string;
    grams: number;
    storageLocation: string;
    expiresOn: string | null;
    sourceType: "receipt_line" | "manual" | "integration";
    sourceId?: string;
  },
): Promise<string> {
  const id = uuidv7();
  await tx.insert(s.inventoryItems).values({
    id,
    userId: input.userId,
    ingredientId: input.ingredientId,
    displayName: input.displayName,
    quantity: input.grams,
    unit: "g",
    storageLocation: input.storageLocation,
    expiresOn: input.expiresOn,
    status: "in_stock",
  });
  await tx.insert(s.inventoryEvents).values({
    id: uuidv7(),
    userId: input.userId,
    inventoryItemId: id,
    eventType: "purchased",
    quantityDelta: input.grams,
    unit: "g",
    sourceType: input.sourceType,
    sourceId: input.sourceId ?? null,
  });
  return id;
}

async function applyDelta(
  tx: Tx,
  item: Row,
  delta: number,
  eventType: "consumed" | "cooked" | "adjusted" | "discarded",
  source: { type: string; id?: string },
) {
  const next = Math.max(0, item.quantity + delta);
  const status = eventType === "discarded" ? "discarded" : next <= EPS ? "depleted" : item.status === "depleted" ? "in_stock" : item.status;
  await tx.update(s.inventoryItems).set({ quantity: next, status, updatedAt: new Date() }).where(eq(s.inventoryItems.id, item.id));
  await tx.insert(s.inventoryEvents).values({
    id: uuidv7(),
    userId: item.userId,
    inventoryItemId: item.id,
    eventType,
    quantityDelta: next - item.quantity,
    unit: "g",
    sourceType: source.type,
    sourceId: source.id ?? null,
  });
}

async function lockItem(tx: Tx, userId: string, itemId: string): Promise<Row> {
  const [item] = await tx
    .select()
    .from(s.inventoryItems)
    .where(and(eq(s.inventoryItems.id, itemId), eq(s.inventoryItems.userId, userId)))
    .for("update");
  if (!item) throw problem(404, "inventory.not_found", "Inventory item not found");
  return item;
}

export async function consumeItem(tx: Tx, userId: string, itemId: string, grams: number, source: { type: string; id?: string }) {
  const item = await lockItem(tx, userId, itemId);
  if (item.status === "discarded" || item.status === "depleted") throw problem(409, "inventory.not_in_stock", "Item is not in stock");
  const used = Math.min(grams, item.quantity);
  await applyDelta(tx, item, -used, "consumed", source);
  return { item, used };
}

export async function adjustItem(tx: Tx, userId: string, itemId: string, grams: number) {
  const item = await lockItem(tx, userId, itemId);
  await applyDelta(tx, item, grams - item.quantity, "adjusted", { type: "manual" });
}

export async function discardItem(tx: Tx, userId: string, itemId: string) {
  const item = await lockItem(tx, userId, itemId);
  if (item.status === "discarded") return;
  await applyDelta(tx, item, -item.quantity, "discarded", { type: "manual" });
}

/**
 * Consume grams of an ingredient across stock, first-expiring first. Falls back to equivalent
 * ingredients (e.g. raw rice for cooked rice) using the pack's conversion factor.
 */
export async function consumeIngredient(
  tx: Tx,
  catalog: Catalog,
  userId: string,
  ingredientId: string,
  grams: number,
  source: { type: string; id?: string },
): Promise<{ consumedG: number; shortfallG: number }> {
  let need = grams;
  const pools: Array<{ id: string; factor: number }> = [
    { id: ingredientId, factor: 1 },
    ...(catalog.equivalents.get(ingredientId) ?? []).map((e) => ({ id: e.sourceId, factor: e.factor })),
  ];
  for (const pool of pools) {
    if (need <= EPS) break;
    const rows = await tx
      .select()
      .from(s.inventoryItems)
      .where(
        and(
          eq(s.inventoryItems.userId, userId),
          eq(s.inventoryItems.ingredientId, pool.id),
          inArray(s.inventoryItems.status, ["in_stock", "low"]),
          gt(s.inventoryItems.quantity, 0),
        ),
      )
      .orderBy(sql`${s.inventoryItems.expiresOn} asc nulls last`, asc(s.inventoryItems.id))
      .for("update");
    for (const row of rows) {
      if (need <= EPS) break;
      const sourceGramsNeeded = need * pool.factor;
      const take = Math.min(row.quantity, sourceGramsNeeded);
      await applyDelta(tx, row, -take, "cooked", source);
      need -= take / pool.factor;
    }
  }
  const shortfallG = Math.max(0, Math.round(need * 10) / 10);
  return { consumedG: Math.round((grams - shortfallG) * 10) / 10, shortfallG };
}

export function nameOf(catalog: Catalog, ingredientId: string | null, fallback: string): Name {
  const ing = ingredientId ? catalog.ingredients.get(ingredientId) : undefined;
  return ing?.name ?? { en: fallback, ja: fallback };
}
