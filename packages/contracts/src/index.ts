/**
 * API contracts shared by apps/api and apps/web (docs/API_SPEC.md).
 * Request bodies are Zod schemas; response shapes are TypeScript types.
 */
import { z } from "zod";

export const Locale = z.enum(["en", "ja"]);
export type Locale = z.infer<typeof Locale>;

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "expected YYYY-MM-DD");
const month = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "expected YYYY-MM");

// ── Auth ──
export const RegisterBody = z.object({
  email: z.email().max(254),
  password: z.string().min(10).max(200),
  displayName: z.string().trim().min(1).max(80).optional(),
  locale: Locale.default("en"),
  timezone: z.string().max(64).default("Asia/Tokyo"),
});
export const LoginBody = z.object({ email: z.email(), password: z.string().min(1).max(200) });
export const MeUpdateBody = z.object({
  locale: Locale.optional(),
  displayName: z.string().trim().min(1).max(80).optional(),
  timezone: z.string().max(64).optional(),
});

// ── Profile ──
export const SexForCalc = z.enum(["female", "male", "unspecified"]);
export const ActivityLevel = z.enum(["sedentary", "light", "moderate", "active", "very_active"]);
export const GoalType = z.enum(["lose", "maintain", "gain", "muscle", "wellness"]);
export const ProfileBody = z.object({
  birthDate: isoDate,
  sexForCalc: SexForCalc,
  heightCm: z.number().min(100).max(250),
  weightKg: z.number().min(30).max(300),
  activityLevel: ActivityLevel,
  goal: GoalType,
  householdSize: z.number().int().min(1).max(12).default(1),
});

// ── Inventory ──
export const StorageLocation = z.enum(["pantry", "fridge", "freezer", "other"]);
export const InventoryCreateBody = z.object({
  ingredientId: z.uuid().optional(),
  displayName: z.string().trim().min(1).max(120).optional(),
  quantityG: z.number().positive().max(100_000),
  storageLocation: StorageLocation.optional(),
  expiresOn: isoDate.optional(),
});
export const InventoryEventBody = z.discriminatedUnion("type", [
  z.object({ type: z.literal("consume"), quantityG: z.number().positive().max(100_000) }),
  z.object({ type: z.literal("adjust"), quantityG: z.number().min(0).max(100_000) }),
  z.object({ type: z.literal("discard") }),
]);

// ── Receipts ──
export const ReceiptParseBody = z.object({ text: z.string().min(5).max(20_000) });
export const ExpenseCategory = z.enum(["grocery", "eating_out", "convenience", "delivery", "other"]);
export const ReceiptLinePatchBody = z.object({
  ingredientId: z.uuid().nullable().optional(),
  addToInventory: z.boolean().optional(),
  stockGrams: z.number().positive().max(100_000).optional(),
  storageLocation: StorageLocation.optional(),
  category: z.enum(["food", "drink", "non_food"]).optional(),
});
export const ReceiptConfirmBody = z.object({ expenseCategory: ExpenseCategory.optional() });

// ── Journal ──
export const MealType = z.enum(["breakfast", "lunch", "dinner", "snack", "drink"]);
export const PlaceType = z.enum(["home", "konbini", "restaurant", "work", "other"]);
export const JournalItemInput = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("food_item"), foodItemId: z.uuid(), servings: z.number().positive().max(10).default(1) }),
  z.object({ kind: z.literal("inventory"), inventoryItemId: z.uuid(), grams: z.number().positive().max(5000) }),
  z.object({
    kind: z.literal("manual"),
    description: z.string().trim().min(1).max(200),
    caloriesKcal: z.number().min(0).max(5000),
    proteinG: z.number().min(0).max(500).default(0),
    carbsG: z.number().min(0).max(1000).default(0),
    fatG: z.number().min(0).max(500).default(0),
  }),
]);
export const JournalCreateBody = z.object({
  clientId: z.uuid(),
  mealType: MealType,
  eatenAt: z.iso.datetime({ offset: true }).optional(),
  placeType: PlaceType.optional(),
  costAmount: z.number().min(0).max(100_000).optional(),
  item: JournalItemInput,
});
export const SatietyBody = z.object({
  hungerBefore: z.number().int().min(1).max(5).optional(),
  fullnessAfter: z.number().int().min(1).max(5).optional(),
  energyScore: z.number().int().min(1).max(5).optional(),
});

// ── Cooking ──
export const CookBody = z.object({
  recipeId: z.uuid(),
  servings: z.number().positive().max(12).default(1),
  eatServings: z.number().min(0).max(12).default(1),
  mealType: MealType.default("dinner"),
  clientId: z.uuid(),
});

// ── Budget ──
export const BudgetBody = z.object({ totalAmount: z.number().positive().max(10_000_000) });
export const ExpenseCreateBody = z.object({
  category: ExpenseCategory,
  amount: z.number().positive().max(10_000_000),
  vendorName: z.string().trim().max(120).optional(),
  spentAt: z.iso.datetime({ offset: true }).optional(),
});
export const MonthParam = month;

// ── Responses ──
export interface Problem {
  type: string;
  title: string;
  status: number;
  code: string;
  detail?: string;
  params?: Record<string, unknown>;
  errors?: Array<{ path: string; message: string }>;
}

export interface Me {
  id: string;
  email: string;
  displayName: string | null;
  locale: Locale;
  timezone: string;
  marketCode: string;
  status: string;
  isAdmin: boolean;
  hasProfile: boolean;
}

export interface Macros {
  caloriesKcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  saltEquivG: number;
}

export interface Targets extends Macros {
  ageYears: number;
  bmi: number;
  bmiCategory: "underweight" | "normal" | "overweight";
  bmrKcal: number;
  tdeeKcal: number;
  fiberG: number;
}

export interface Name {
  en: string;
  ja: string;
}

export interface Ingredient {
  id: string;
  name: Name;
  category: string;
}

export interface InventoryItem {
  id: string;
  ingredientId: string | null;
  displayName: string;
  name: Name | null;
  quantityG: number;
  storageLocation: string;
  expiresOn: string | null;
  daysToExpiry: number | null;
  status: "in_stock" | "low" | "depleted" | "expired" | "discarded";
}

export interface ReceiptLine {
  id: string;
  position: number;
  rawText: string;
  parsedName: string;
  quantity: number;
  unitPrice: number | null;
  discount: number;
  lineTotal: number;
  category: "food" | "drink" | "non_food";
  ingredient: Ingredient | null;
  matchConfidence: number | null;
  stockGrams: number | null;
  storageLocation: string | null;
  addToInventory: boolean;
}

export interface Receipt {
  id: string;
  storeName: string | null;
  purchasedAt: string | null;
  currency: string;
  totalAmount: number | null;
  taxAmount: number | null;
  taxMode: string | null;
  linesTotal: number;
  warnings: string[];
  status: "needs_review" | "confirmed" | "discarded";
  createdAt: string;
  lines: ReceiptLine[];
}

export interface ReceiptConfirmResult {
  receipt: { id: string; status: "confirmed" };
  inventoryItemsCreated: number;
  aliasesLearned: number;
  expense: { id: string; amount: number; category: string };
}

export interface JournalEntry {
  id: string;
  eatenAt: string;
  mealType: string;
  placeType: string | null;
  costAmount: number | null;
  items: Array<Macros & { id: string; description: string; quantityG: number | null; confidence: number }>;
  totals: Macros;
  satiety: { hungerBefore: number | null; fullnessAfter: number | null; energyScore: number | null } | null;
}

export interface BudgetStatus {
  month: string;
  currency: string;
  totalAmount: number | null;
  spent: number;
  remaining: number | null;
  daysLeft: number;
  dailyAllowance: number | null;
  byCategory: Record<string, number>;
}

export interface Recipe {
  id: string;
  title: Name;
  cuisine: string | null;
  servings: number;
  cookMinutes: number | null;
  perServing: Macros;
  ingredients: Array<{ ingredientId: string; name: Name; grams: number; optional: boolean }>;
  steps: { en: string[]; ja: string[] };
}

export interface FoodItem {
  id: string;
  name: Name;
  category: string;
  servingSizeG: number | null;
  perServing: Macros;
  typicalPrice: number | null;
}

export type ReasonCode =
  | "uses_expiring"
  | "pantry_coverage"
  | "cost_to_buy"
  | "fits_calories"
  | "high_protein"
  | "over_budget"
  | "no_cooking";

export interface Suggestion {
  kind: "recipe" | "food_item";
  id: string;
  title: Name;
  score: number;
  costToBuy: number;
  perServing: Macros;
  pantryCoverage: number;
  usesExpiring: Array<{ name: Name; daysToExpiry: number }>;
  missing: Array<{ name: Name; grams: number }>;
  reasons: Array<{ code: ReasonCode; params?: Record<string, string | number> }>;
}

export interface SuggestionsResponse {
  slot: "breakfast" | "lunch" | "dinner" | "snack";
  mealCalories: number;
  perMealBudget: number | null;
  suggestions: Suggestion[];
}

export interface CookResult {
  cookSessionId: string;
  journalEntryId: string | null;
  consumed: Array<{ name: Name; grams: number }>;
  shortfalls: Array<{ name: Name; grams: number }>;
  perServing: Macros;
}

export interface Today {
  date: string;
  targets: Targets | null;
  eaten: Macros;
  entries: number;
  budget: BudgetStatus;
  expiringSoon: InventoryItem[];
  suggestions: SuggestionsResponse | null;
}
