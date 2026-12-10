import { and, asc, desc, eq, isNotNull } from "drizzle-orm";
import { Hono } from "hono";
import { ReceiptConfirmBody, ReceiptLinePatchBody, ReceiptParseBody, type Receipt, type ReceiptConfirmResult } from "@itadakimath/contracts";
import { schema as s, type Db, type Tx } from "@itadakimath/db";
import { getPack, isNonFood, matchIngredient, normalizeFoodText, parseJapaneseReceipt } from "@itadakimath/market-packs";
import { uuidv7 } from "uuidv7";
import type { AppEnv } from "../context.js";
import { requireUser } from "../lib/auth.js";
import { getCatalog, type Catalog } from "../lib/catalog.js";
import { problem } from "../lib/problem.js";
import { localDate } from "../lib/time.js";
import { validate } from "../lib/validate.js";
import { addStock, defaultExpiry } from "./inventory.service.js";

const CONVENIENCE_STORE = /(コンビニ|ローソン|ファミリーマート|ファミマ|セブン|ミニストップ|デイリーヤマザキ|konbini)/i;

/** "たまご 10個入" → 10 pieces; otherwise the receipt quantity. */
function piecesInName(name: string): number | null {
  const m = name.normalize("NFKC").match(/(\d+)\s*(?:個|枚|本|切|尾)入?/);
  return m ? Number(m[1]) : null;
}
function gramsInName(name: string): number | null {
  const m = name.normalize("NFKC").match(/(\d+(?:\.\d+)?)\s*(kg|g)\b/i);
  if (!m) return null;
  return Number(m[1]) * (m[2]!.toLowerCase() === "kg" ? 1000 : 1);
}

async function personalAliases(db: Db | Tx, userId: string, catalog: Catalog) {
  const rows = await db
    .select({ alias: s.ingredientAliases.alias, ingredientId: s.ingredientAliases.ingredientId })
    .from(s.ingredientAliases)
    .where(and(eq(s.ingredientAliases.userId, userId), isNotNull(s.ingredientAliases.userId)));
  return rows.flatMap((r) => {
    const ref = catalog.ingredients.get(r.ingredientId)?.packRef;
    return ref ? [{ alias: r.alias, ingredientRef: ref }] : [];
  });
}

async function loadReceipt(db: Db | Tx, userId: string, id: string, catalog: Catalog): Promise<Receipt> {
  const [r] = await db.select().from(s.receipts).where(and(eq(s.receipts.id, id), eq(s.receipts.userId, userId)));
  if (!r) throw problem(404, "receipt.not_found", "Receipt not found");
  const lines = await db.select().from(s.receiptLines).where(eq(s.receiptLines.receiptId, id)).orderBy(asc(s.receiptLines.position));
  return {
    id: r.id,
    storeName: r.storeName,
    purchasedAt: r.purchasedAt,
    currency: r.currency,
    totalAmount: r.totalAmount,
    taxAmount: r.taxAmount,
    taxMode: r.taxMode,
    linesTotal: lines.reduce((a, l) => a + l.lineTotal - l.discount, 0),
    warnings: r.warnings,
    status: r.status as Receipt["status"],
    createdAt: r.createdAt.toISOString(),
    lines: lines.map((l) => {
      const ing = l.ingredientId ? catalog.ingredients.get(l.ingredientId) : undefined;
      return {
        id: l.id,
        position: l.position,
        rawText: l.rawText,
        parsedName: l.parsedName,
        quantity: l.quantity,
        unitPrice: l.unitPrice,
        discount: l.discount,
        lineTotal: l.lineTotal,
        category: l.category as "food",
        ingredient: ing ? { id: ing.id, name: ing.name, category: ing.category } : null,
        matchConfidence: l.matchConfidence,
        stockGrams: l.stockGrams,
        storageLocation: l.storageLocation,
        addToInventory: l.addToInventory,
      };
    }),
  };
}

export const receipts = new Hono<AppEnv>()
  .use(requireUser)
  .get("/receipts", async (c) => {
    const db = c.get("db");
    const rows = await db.select().from(s.receipts).where(eq(s.receipts.userId, c.get("user").id)).orderBy(desc(s.receipts.createdAt)).limit(50);
    return c.json({ items: rows.map((r) => ({ id: r.id, storeName: r.storeName, purchasedAt: r.purchasedAt, totalAmount: r.totalAmount, status: r.status, createdAt: r.createdAt })) });
  })
  .get("/receipts/:id", async (c) => {
    const db = c.get("db");
    return c.json(await loadReceipt(db, c.get("user").id, c.req.param("id"), await getCatalog(db)));
  })
  .post("/receipts/parse", validate("json", ReceiptParseBody), async (c) => {
    const { text } = c.req.valid("json");
    const db = c.get("db");
    const user = c.get("user");
    const catalog = await getCatalog(db);
    const pack = getPack(user.marketCode);
    const parsed = parseJapaneseReceipt(text);
    if (parsed.lines.length === 0) throw problem(422, "receipt.no_items", "No items found on the receipt");
    const personal = await personalAliases(db, user.id, catalog);

    const id = uuidv7();
    await db.transaction(async (tx) => {
      await tx.insert(s.receipts).values({
        id,
        userId: user.id,
        marketCode: user.marketCode,
        storeName: parsed.storeName,
        purchasedAt: parsed.purchasedAt,
        currency: parsed.currency,
        totalAmount: parsed.total,
        taxAmount: parsed.tax,
        taxMode: parsed.taxMode,
        rawText: text,
        warnings: parsed.warnings,
        status: "needs_review",
      });
      await tx.insert(s.receiptLines).values(
        parsed.lines.map((l) => {
          const nonFood = isNonFood(l.name);
          const m = nonFood ? null : matchIngredient(l.name, pack, personal);
          const ing = m ? catalog.byPackRef.get(m.ingredient.ref) : undefined;
          const pieces = piecesInName(l.name);
          const grams = gramsInName(l.name) ?? (ing?.unitWeightG ? ing.unitWeightG * (pieces ?? 1) * l.quantity : null);
          return {
            id: uuidv7(),
            receiptId: id,
            position: l.position,
            rawText: l.rawText,
            parsedName: l.name,
            quantity: l.quantity,
            unitPrice: l.unitPrice,
            discount: l.discount,
            lineTotal: l.lineTotal,
            category: nonFood ? "non_food" : "food",
            ingredientId: ing?.id ?? null,
            matchConfidence: m?.confidence ?? null,
            stockGrams: grams,
            storageLocation: ing?.defaultStorage ?? null,
            addToInventory: !nonFood && !!ing,
          };
        }),
      );
    });
    return c.json(await loadReceipt(db, user.id, id, catalog), 201);
  })
  .patch("/receipts/:id/lines/:lineId", validate("json", ReceiptLinePatchBody), async (c) => {
    const body = c.req.valid("json");
    const db = c.get("db");
    const user = c.get("user");
    const catalog = await getCatalog(db);
    const receipt = await loadReceipt(db, user.id, c.req.param("id"), catalog);
    if (receipt.status !== "needs_review") throw problem(409, "receipt.not_editable", "Receipt is already confirmed or discarded");
    const line = receipt.lines.find((l) => l.id === c.req.param("lineId"));
    if (!line) throw problem(404, "receipt.line_not_found", "Line not found");

    const patch: Partial<typeof s.receiptLines.$inferInsert> = {};
    if (body.ingredientId !== undefined) {
      const ing = body.ingredientId ? catalog.ingredients.get(body.ingredientId) : undefined;
      if (body.ingredientId && !ing) throw problem(422, "receipt.unknown_ingredient", "Unknown ingredient");
      patch.ingredientId = ing?.id ?? null;
      patch.matchConfidence = ing ? 1 : null;
      if (ing && body.stockGrams === undefined) patch.stockGrams = (ing.unitWeightG ?? 100) * (piecesInName(line.parsedName) ?? 1) * line.quantity;
      if (ing && body.storageLocation === undefined) patch.storageLocation = ing.defaultStorage;
      if (body.addToInventory === undefined) patch.addToInventory = !!ing;
    }
    if (body.addToInventory !== undefined) patch.addToInventory = body.addToInventory;
    if (body.stockGrams !== undefined) patch.stockGrams = body.stockGrams;
    if (body.storageLocation !== undefined) patch.storageLocation = body.storageLocation;
    if (body.category !== undefined) {
      patch.category = body.category;
      if (body.category === "non_food") patch.addToInventory = false;
    }
    await db.update(s.receiptLines).set(patch).where(eq(s.receiptLines.id, line.id));
    return c.json(await loadReceipt(db, user.id, receipt.id, catalog));
  })
  .post("/receipts/:id/confirm", validate("json", ReceiptConfirmBody), async (c) => {
    const body = c.req.valid("json");
    const db = c.get("db");
    const user = c.get("user");
    const catalog = await getCatalog(db);
    const pack = getPack(user.marketCode);
    const today = localDate(user.timezone);

    const result = await db.transaction(async (tx) => {
      const [r] = await tx.select().from(s.receipts).where(and(eq(s.receipts.id, c.req.param("id")), eq(s.receipts.userId, user.id))).for("update");
      if (!r) throw problem(404, "receipt.not_found", "Receipt not found");
      if (r.status !== "needs_review") throw problem(409, "receipt.already_processed", "Receipt is already confirmed or discarded");
      const lines = await tx.select().from(s.receiptLines).where(eq(s.receiptLines.receiptId, r.id)).orderBy(asc(s.receiptLines.position));
      const purchased = r.purchasedAt ?? today;
      const personal = await personalAliases(tx, user.id, catalog);

      let created = 0;
      let learned = 0;
      for (const l of lines) {
        if (!l.addToInventory || l.category === "non_food" || !l.ingredientId) continue;
        const ing = catalog.ingredients.get(l.ingredientId)!;
        const storage = l.storageLocation ?? ing.defaultStorage;
        const itemId = await addStock(tx, {
          userId: user.id,
          ingredientId: ing.id,
          displayName: l.parsedName,
          grams: l.stockGrams ?? ing.unitWeightG ?? 100,
          storageLocation: storage,
          expiresOn: defaultExpiry(catalog, ing.category, storage, purchased),
          sourceType: "receipt_line",
          sourceId: l.id,
        });
        await tx.update(s.receiptLines).set({ inventoryItemId: itemId }).where(eq(s.receiptLines.id, l.id));
        created++;

        // Learn a personal alias when the user's choice differs from what matching would pick.
        const auto = matchIngredient(l.parsedName, pack, personal);
        if (auto?.ingredient.ref !== ing.packRef) {
          const norm = normalizeFoodText(l.parsedName);
          const inserted = await tx
            .insert(s.ingredientAliases)
            .values({ id: uuidv7(), ingredientId: ing.id, locale: user.locale, alias: l.parsedName, aliasNormalized: norm, userId: user.id, source: "user" })
            .onConflictDoNothing()
            .returning({ id: s.ingredientAliases.id });
          learned += inserted.length;
        }
      }

      const amount = r.totalAmount ?? lines.reduce((a, l) => a + l.lineTotal - l.discount, 0);
      const category = body.expenseCategory ?? (CONVENIENCE_STORE.test(r.storeName ?? "") ? "convenience" : "grocery");
      const expenseId = uuidv7();
      await tx.insert(s.expenses).values({
        id: expenseId,
        userId: user.id,
        category,
        vendorName: r.storeName,
        amount,
        currency: r.currency,
        spentAt: new Date(`${purchased}T12:00:00Z`),
        receiptId: r.id,
        source: "receipt",
      });
      await tx.update(s.receipts).set({ status: "confirmed" }).where(eq(s.receipts.id, r.id));
      const res: ReceiptConfirmResult = {
        receipt: { id: r.id, status: "confirmed" },
        inventoryItemsCreated: created,
        aliasesLearned: learned,
        expense: { id: expenseId, amount, category },
      };
      return res;
    });
    return c.json(result);
  })
  .post("/receipts/:id/discard", async (c) => {
    const db = c.get("db");
    const [r] = await db
      .update(s.receipts)
      .set({ status: "discarded" })
      .where(and(eq(s.receipts.id, c.req.param("id")), eq(s.receipts.userId, c.get("user").id), eq(s.receipts.status, "needs_review")))
      .returning({ id: s.receipts.id });
    if (!r) throw problem(409, "receipt.not_editable", "Receipt not found or already processed");
    return c.body(null, 204);
  });
