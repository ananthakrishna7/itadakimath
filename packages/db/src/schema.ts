/**
 * Drizzle schema — the P0 prototype subset of docs/DATABASE_SCHEMA.md.
 * Names match the documented tables; omitted tables arrive with their features.
 */
import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  date,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  type AnyPgColumn,
} from "drizzle-orm/pg-core";

const id = () => uuid("id").primaryKey();
const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
const userRef = () =>
  uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" });
const money = (name: string) => numeric(name, { precision: 12, scale: 2, mode: "number" });
const nutr = (name: string) => numeric(name, { precision: 8, scale: 2, mode: "number" });
const qty = (name: string) => numeric(name, { precision: 12, scale: 3, mode: "number" });

// ── Identity & access ──────────────────────────────────────────────────────────
export const markets = pgTable("markets", {
  code: text("code").primaryKey(),
  name: jsonb("name").$type<Record<string, string>>().notNull(),
  currency: text("currency").notNull(),
  defaultLocale: text("default_locale").notNull(),
  packVersion: text("pack_version").notNull(),
  enabled: boolean("enabled").notNull().default(true),
});

export const users = pgTable(
  "users",
  {
    id: id(),
    email: text("email").notNull(),
    displayName: text("display_name"),
    locale: text("locale").notNull().default("en"),
    timezone: text("timezone").notNull().default("Asia/Tokyo"),
    marketCode: text("market_code")
      .notNull()
      .references(() => markets.code),
    status: text("status").notNull().default("onboarding"),
    isAdmin: boolean("is_admin").notNull().default(false),
    createdAt: createdAt(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("users_email_lower").on(sql`lower(${t.email})`),
    check("users_status", sql`${t.status} in ('onboarding','active','pending_deletion','deleted')`),
  ],
);

export const authIdentities = pgTable(
  "auth_identities",
  {
    id: id(),
    userId: userRef(),
    provider: text("provider").notNull(),
    providerSubject: text("provider_subject").notNull(),
    passwordHash: text("password_hash"),
  },
  (t) => [uniqueIndex("auth_identities_provider_subject").on(t.provider, t.providerSubject)],
);

export const sessions = pgTable(
  "sessions",
  {
    id: id(),
    userId: userRef(),
    tokenHash: text("token_hash").notNull().unique(),
    deviceLabel: text("device_label"),
    createdAt: createdAt(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
  },
  (t) => [index("sessions_user").on(t.userId)],
);

// ── Profile ─────────────────────────────────────────────────────────────────────
export const userProfiles = pgTable("user_profiles", {
  userId: uuid("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  birthDate: date("birth_date").notNull(),
  sexForCalc: text("sex_for_calc").notNull(),
  heightCm: numeric("height_cm", { precision: 5, scale: 1, mode: "number" }).notNull(),
  weightKg: numeric("weight_kg", { precision: 5, scale: 1, mode: "number" }).notNull(),
  activityLevel: text("activity_level").notNull(),
  householdSize: integer("household_size").notNull().default(1),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const healthGoals = pgTable(
  "health_goals",
  {
    id: id(),
    userId: userRef(),
    goalType: text("goal_type").notNull(),
    active: boolean("active").notNull().default(true),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("health_goals_one_active").on(t.userId).where(sql`${t.active}`)],
);

export const nutritionTargets = pgTable(
  "nutrition_targets",
  {
    id: id(),
    userId: userRef(),
    effectiveFrom: date("effective_from").notNull(),
    caloriesKcal: nutr("calories_kcal").notNull(),
    proteinG: nutr("protein_g").notNull(),
    carbsG: nutr("carbs_g").notNull(),
    fatG: nutr("fat_g").notNull(),
    fiberG: nutr("fiber_g").notNull(),
    saltEquivG: nutr("salt_equiv_g").notNull(),
    method: text("method").notNull(),
    inputs: jsonb("inputs").notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("nutrition_targets_user").on(t.userId, t.effectiveFrom)],
);

// ── Reference food data (from market packs) ─────────────────────────────────────
export const nutritionSources = pgTable("nutrition_sources", {
  id: id(),
  code: text("code").notNull().unique(),
  marketCode: text("market_code").references(() => markets.code),
  version: text("version"),
  license: text("license"),
});

export const ingredients = pgTable("ingredients", {
  id: id(),
  /** stable pack identifier, e.g. "jp.ing.cabbage" (lets pack upgrades update rows in place) */
  packRef: text("pack_ref").unique(),
  canonicalName: text("canonical_name").notNull().unique(),
  category: text("category").notNull(),
  defaultUnit: text("default_unit").notNull().default("g"),
  densityGPerMl: numeric("density_g_per_ml", { precision: 6, scale: 3, mode: "number" }),
});

export const ingredientAliases = pgTable(
  "ingredient_aliases",
  {
    id: id(),
    ingredientId: uuid("ingredient_id")
      .notNull()
      .references(() => ingredients.id, { onDelete: "cascade" }),
    locale: text("locale").notNull(),
    alias: text("alias").notNull(),
    aliasNormalized: text("alias_normalized").notNull(),
    /** the display name for this locale */
    isPrimary: boolean("is_primary").notNull().default(false),
    userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }),
    source: text("source").notNull(),
  },
  (t) => [
    index("ingredient_aliases_normalized").on(t.aliasNormalized),
    uniqueIndex("ingredient_aliases_personal").on(t.userId, t.aliasNormalized).where(sql`${t.userId} is not null`),
  ],
);

export const unitConversions = pgTable("unit_conversions", {
  id: id(),
  ingredientId: uuid("ingredient_id").references(() => ingredients.id, { onDelete: "cascade" }),
  fromUnit: text("from_unit").notNull(),
  toUnit: text("to_unit").notNull(),
  factor: numeric("factor", { precision: 10, scale: 4, mode: "number" }).notNull(),
  marketCode: text("market_code").references(() => markets.code),
});

export const foodItems = pgTable("food_items", {
  id: id(),
  packRef: text("pack_ref").unique(),
  marketCode: text("market_code")
    .notNull()
    .references(() => markets.code),
  name: jsonb("name").$type<Record<string, string>>().notNull(),
  gtin: text("gtin").unique(),
  servingSizeG: numeric("serving_size_g", { precision: 7, scale: 1, mode: "number" }),
  category: text("category").notNull(),
  sourceId: uuid("source_id")
    .notNull()
    .references(() => nutritionSources.id),
  active: boolean("active").notNull().default(true),
});

export const nutritionFacts = pgTable(
  "nutrition_facts",
  {
    id: id(),
    subjectType: text("subject_type").notNull(),
    subjectId: uuid("subject_id").notNull(),
    basis: text("basis").notNull(),
    caloriesKcal: nutr("calories_kcal").notNull(),
    proteinG: nutr("protein_g").notNull(),
    carbsG: nutr("carbs_g").notNull(),
    fatG: nutr("fat_g").notNull(),
    fiberG: nutr("fiber_g").notNull(),
    saltEquivG: nutr("salt_equiv_g").notNull(),
    sourceId: uuid("source_id")
      .notNull()
      .references(() => nutritionSources.id),
    confidence: numeric("confidence", { precision: 3, scale: 2, mode: "number" }).notNull().default(1),
  },
  (t) => [uniqueIndex("nutrition_facts_subject").on(t.subjectType, t.subjectId, t.basis, t.sourceId)],
);

export const recipes = pgTable("recipes", {
  id: id(),
  packRef: text("pack_ref").unique(),
  ownerUserId: uuid("owner_user_id").references(() => users.id, { onDelete: "cascade" }),
  title: jsonb("title").$type<Record<string, string>>().notNull(),
  locale: text("locale").notNull(),
  cuisine: text("cuisine"),
  sourceType: text("source_type").notNull(),
  servings: numeric("servings", { precision: 5, scale: 2, mode: "number" }).notNull().default(1),
  cookMinutes: integer("cook_minutes"),
  steps: jsonb("steps").$type<Record<string, string[]>>().notNull().default({}),
  visibility: text("visibility").notNull().default("private"),
  createdAt: createdAt(),
});

export const recipeIngredients = pgTable("recipe_ingredients", {
  id: id(),
  recipeId: uuid("recipe_id")
    .notNull()
    .references(() => recipes.id, { onDelete: "cascade" }),
  ingredientId: uuid("ingredient_id").references(() => ingredients.id),
  rawText: text("raw_text").notNull(),
  quantityG: qty("quantity_g"),
  optional: boolean("optional").notNull().default(false),
  position: integer("position").notNull(),
});

export const expiryDefaults = pgTable(
  "expiry_defaults",
  {
    id: id(),
    marketCode: text("market_code")
      .notNull()
      .references(() => markets.code),
    category: text("category").notNull(),
    storageLocation: text("storage_location").notNull(),
    shelfLifeDays: integer("shelf_life_days").notNull(),
  },
  (t) => [uniqueIndex("expiry_defaults_key").on(t.marketCode, t.category, t.storageLocation)],
);

// ── Inventory, receipts, budget ─────────────────────────────────────────────────
export const inventoryItems = pgTable(
  "inventory_items",
  {
    id: id(),
    userId: userRef(),
    ingredientId: uuid("ingredient_id").references(() => ingredients.id),
    foodItemId: uuid("food_item_id").references(() => foodItems.id),
    displayName: text("display_name").notNull(),
    quantity: qty("quantity").notNull().default(0),
    unit: text("unit").notNull().default("g"),
    storageLocation: text("storage_location").notNull(),
    expiresOn: date("expires_on"),
    status: text("status").notNull().default("in_stock"),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("inventory_by_user").on(t.userId, t.status),
    index("inventory_expiring").on(t.userId, t.expiresOn),
    check("inventory_status", sql`${t.status} in ('in_stock','low','depleted','expired','discarded')`),
  ],
);

export const inventoryEvents = pgTable(
  "inventory_events",
  {
    id: id(),
    userId: userRef(),
    inventoryItemId: uuid("inventory_item_id")
      .notNull()
      .references(() => inventoryItems.id, { onDelete: "cascade" }),
    eventType: text("event_type").notNull(),
    quantityDelta: qty("quantity_delta").notNull(),
    unit: text("unit").notNull(),
    occurredAt: timestamp("occurred_at", { withTimezone: true }).notNull().defaultNow(),
    sourceType: text("source_type").notNull(),
    sourceId: uuid("source_id"),
    createdAt: createdAt(),
  },
  (t) => [index("inventory_events_item").on(t.inventoryItemId, t.occurredAt)],
);

export const receipts = pgTable(
  "receipts",
  {
    id: id(),
    userId: userRef(),
    marketCode: text("market_code")
      .notNull()
      .references(() => markets.code),
    storeName: text("store_name"),
    purchasedAt: date("purchased_at"),
    currency: text("currency").notNull(),
    totalAmount: money("total_amount"),
    taxAmount: money("tax_amount"),
    taxMode: text("tax_mode"),
    rawText: text("raw_text"),
    warnings: jsonb("warnings").$type<string[]>().notNull().default([]),
    status: text("status").notNull().default("needs_review"),
    createdAt: createdAt(),
  },
  (t) => [index("receipts_by_user").on(t.userId, t.createdAt)],
);

export const receiptLines = pgTable("receipt_lines", {
  id: id(),
  receiptId: uuid("receipt_id")
    .notNull()
    .references(() => receipts.id, { onDelete: "cascade" }),
  position: integer("position").notNull(),
  rawText: text("raw_text").notNull(),
  parsedName: text("parsed_name").notNull(),
  quantity: qty("quantity").notNull().default(1),
  unitPrice: money("unit_price"),
  discount: money("discount").notNull().default(0),
  lineTotal: money("line_total").notNull(),
  category: text("category").notNull().default("food"),
  ingredientId: uuid("ingredient_id").references(() => ingredients.id),
  matchConfidence: numeric("match_confidence", { precision: 3, scale: 2, mode: "number" }),
  /** grams added to the pantry on confirm (quantity × unit weight unless edited) */
  stockGrams: qty("stock_grams"),
  storageLocation: text("storage_location"),
  addToInventory: boolean("add_to_inventory").notNull().default(true),
  inventoryItemId: uuid("inventory_item_id").references(() => inventoryItems.id, { onDelete: "set null" }),
});

export const expenses = pgTable(
  "expenses",
  {
    id: id(),
    userId: userRef(),
    category: text("category").notNull(),
    vendorName: text("vendor_name"),
    amount: money("amount").notNull(),
    currency: text("currency").notNull(),
    spentAt: timestamp("spent_at", { withTimezone: true }).notNull(),
    receiptId: uuid("receipt_id")
      .unique()
      .references(() => receipts.id, { onDelete: "set null" }),
    // deleting a logged meal removes the spend it created
    journalEntryId: uuid("journal_entry_id").references((): AnyPgColumn => journalEntries.id, { onDelete: "cascade" }),
    source: text("source").notNull(),
  },
  (t) => [index("expenses_by_month").on(t.userId, t.spentAt)],
);

export const budgets = pgTable(
  "budgets",
  {
    id: id(),
    userId: userRef(),
    month: date("month").notNull(),
    currency: text("currency").notNull(),
    totalAmount: money("total_amount").notNull(),
  },
  (t) => [uniqueIndex("budgets_user_month").on(t.userId, t.month)],
);

// ── Journal ────────────────────────────────────────────────────────────────────
export const journalEntries = pgTable(
  "journal_entries",
  {
    id: id(),
    userId: userRef(),
    clientId: uuid("client_id").notNull(),
    eatenAt: timestamp("eaten_at", { withTimezone: true }).notNull(),
    mealType: text("meal_type").notNull(),
    inputType: text("input_type").notNull(),
    rawText: text("raw_text"),
    placeType: text("place_type"),
    costAmount: money("cost_amount"),
    status: text("status").notNull().default("confirmed"),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("journal_client").on(t.userId, t.clientId), index("journal_by_day").on(t.userId, t.eatenAt)],
);

export const journalItems = pgTable("journal_items", {
  id: id(),
  journalEntryId: uuid("journal_entry_id")
    .notNull()
    .references(() => journalEntries.id, { onDelete: "cascade" }),
  recipeId: uuid("recipe_id").references(() => recipes.id, { onDelete: "set null" }),
  foodItemId: uuid("food_item_id").references(() => foodItems.id),
  inventoryItemId: uuid("inventory_item_id").references(() => inventoryItems.id, { onDelete: "set null" }),
  description: text("description").notNull(),
  quantityG: qty("quantity_g"),
  caloriesKcal: nutr("calories_kcal").notNull(),
  proteinG: nutr("protein_g").notNull(),
  carbsG: nutr("carbs_g").notNull(),
  fatG: nutr("fat_g").notNull(),
  saltEquivG: nutr("salt_equiv_g").notNull().default(0),
  confidence: numeric("confidence", { precision: 3, scale: 2, mode: "number" }).notNull().default(1),
});

export const satietyLogs = pgTable("satiety_logs", {
  id: id(),
  userId: userRef(),
  journalEntryId: uuid("journal_entry_id")
    .notNull()
    .unique()
    .references(() => journalEntries.id, { onDelete: "cascade" }),
  hungerBefore: integer("hunger_before"),
  fullnessAfter: integer("fullness_after"),
  energyScore: integer("energy_score"),
});

export const cookSessions = pgTable(
  "cook_sessions",
  {
  id: id(),
  userId: userRef(),
  /** idempotency key from the client; retries return the original session */
  clientId: uuid("client_id").notNull().defaultRandom(),
  recipeId: uuid("recipe_id")
    .notNull()
    .references(() => recipes.id),
  servingsCooked: numeric("servings_cooked", { precision: 5, scale: 2, mode: "number" }).notNull(),
  leftoverServings: numeric("leftover_servings", { precision: 5, scale: 2, mode: "number" }).notNull().default(0),
  cookedAt: timestamp("cooked_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("cook_sessions_client").on(t.userId, t.clientId)],
);

export const recipeFavorites = pgTable(
  "recipe_favorites",
  {
    userId: userRef(),
    recipeId: uuid("recipe_id")
      .notNull()
      .references(() => recipes.id, { onDelete: "cascade" }),
    createdAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.recipeId] })],
);
