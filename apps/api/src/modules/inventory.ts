import { Hono } from "hono";
import { InventoryCreateBody, InventoryEventBody } from "@itadakimath/contracts";
import type { AppEnv } from "../context.js";
import { requireUser } from "../lib/auth.js";
import { getCatalog } from "../lib/catalog.js";
import { problem } from "../lib/problem.js";
import { localDate } from "../lib/time.js";
import { validate } from "../lib/validate.js";
import { addStock, adjustItem, consumeItem, defaultExpiry, discardItem, listInventory } from "./inventory.service.js";

export const inventory = new Hono<AppEnv>()
  .use(requireUser)
  .get("/inventory", async (c) => {
    const db = c.get("db");
    const user = c.get("user");
    const catalog = await getCatalog(db);
    return c.json({ items: await listInventory(db, user.id, catalog, localDate(user.timezone)) });
  })
  .post("/inventory", validate("json", InventoryCreateBody), async (c) => {
    const body = c.req.valid("json");
    const db = c.get("db");
    const user = c.get("user");
    const catalog = await getCatalog(db);
    const ing = body.ingredientId ? catalog.ingredients.get(body.ingredientId) : undefined;
    if (body.ingredientId && !ing) throw problem(422, "inventory.unknown_ingredient", "Unknown ingredient");
    if (!ing && !body.displayName) throw problem(400, "inventory.name_required", "displayName or ingredientId is required");
    const today = localDate(user.timezone);
    const storage = body.storageLocation ?? ing?.defaultStorage ?? "pantry";
    const id = await db.transaction((tx) =>
      addStock(tx, {
        userId: user.id,
        ingredientId: ing?.id ?? null,
        displayName: body.displayName ?? (user.locale === "ja" ? ing!.name.ja : ing!.name.en),
        grams: body.quantityG,
        storageLocation: storage,
        expiresOn: body.expiresOn ?? (ing ? defaultExpiry(catalog, ing.category, storage, today) : null),
        sourceType: "manual",
      }),
    );
    const items = await listInventory(db, user.id, catalog, today);
    return c.json(items.find((i) => i.id === id), 201);
  })
  .post("/inventory/:id/events", validate("json", InventoryEventBody), async (c) => {
    const body = c.req.valid("json");
    const db = c.get("db");
    const user = c.get("user");
    const id = c.req.param("id");
    await db.transaction(async (tx) => {
      if (body.type === "consume") await consumeItem(tx, user.id, id, body.quantityG, { type: "manual" });
      else if (body.type === "adjust") await adjustItem(tx, user.id, id, body.quantityG);
      else await discardItem(tx, user.id, id);
    });
    return c.body(null, 204);
  });
