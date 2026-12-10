import type { Nutrients } from "@itadakimath/nutrition-core";

export type StorageLocation = "pantry" | "fridge" | "freezer" | "other";
export type ExpenseCategory = "grocery" | "eating_out" | "convenience" | "delivery" | "other";

export interface PackIngredient {
  /** stable id, e.g. "jp.ing.cabbage" */
  ref: string;
  canonicalName: string;
  category: string;
  names: { en: string; ja: string };
  /** extra aliases (any script); NFKC + kana folding is applied when matching */
  aliases: string[];
  per100g: Nutrients;
  /** typical weight of one purchase unit (pack, piece, bunch) in grams */
  unitWeightG: number;
  /** fallback price per 100 g when the user has no receipt history */
  typicalPricePer100g: number;
  defaultStorage: StorageLocation;
  densityGPerMl?: number;
}

export interface PackFoodItem {
  ref: string;
  name: { en: string; ja: string };
  category: "konbini" | "restaurant" | "packaged";
  servingSizeG: number;
  serving: Nutrients;
  typicalPrice: number;
}

export interface PackRecipe {
  ref: string;
  title: { en: string; ja: string };
  cuisine: string;
  servings: number;
  minutes: number;
  ingredients: Array<{ ref: string; grams: number; optional?: boolean }>;
  steps: { en: string[]; ja: string[] };
}

export interface ExpiryDefault {
  category: string;
  storage: StorageLocation;
  shelfLifeDays: number;
}

export interface MarketPack {
  manifest: {
    code: string;
    name: { en: string; ja: string };
    currency: string;
    defaultLocale: string;
    version: string;
    dataNotes: string;
    dataLicenses: Array<{ source: string; license: string; url?: string }>;
  };
  ingredients: PackIngredient[];
  foodItems: PackFoodItem[];
  recipes: PackRecipe[];
  expiryDefaults: ExpiryDefault[];
  /** local units to grams that are generic for the market (not per ingredient) */
  unitsToGrams: Record<string, number>;
  /** stock of `source` can stand in for `target`: 1 g of target needs `factor` g of source (e.g. cooked rice from raw rice) */
  equivalents: Array<{ target: string; source: string; factor: number }>;
}
