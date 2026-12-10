/**
 * Unit normalisation to grams. Local units (合, 大さじ, 小さじ, カップ) come from market packs;
 * the generic ones live here.
 */
export interface UnitContext {
  /** grams per millilitre; defaults to 1 (water-like) */
  densityGPerMl?: number;
  /** grams per piece (e.g. one egg ≈ 50 g) */
  pieceWeightG?: number;
  /** extra conversions to grams supplied by a market pack, keyed by unit */
  extraToGrams?: Record<string, number>;
}

const ML_PER_UNIT: Record<string, number> = { ml: 1, l: 1000, tbsp: 15, tsp: 5, "大さじ": 15, "小さじ": 5, "カップ": 200 };
const G_PER_UNIT: Record<string, number> = { g: 1, kg: 1000, "合": 150 };

export function normaliseUnit(unit: string): string {
  const u = unit.trim().normalize("NFKC").toLowerCase();
  const aliases: Record<string, string> = {
    gram: "g", grams: "g", グラム: "g", kilogram: "kg", キロ: "kg",
    millilitre: "ml", milliliter: "ml", cc: "ml",
    litre: "l", liter: "l",
    tablespoon: "tbsp", teaspoon: "tsp",
    piece: "piece", pieces: "piece", pc: "piece", pcs: "piece", "個": "piece", "本": "piece", "枚": "piece", "玉": "piece", "点": "piece",
    go: "合",
  };
  return aliases[u] ?? u;
}

/** Returns grams, or null when the unit can't be converted with the given context. */
export function toGrams(quantity: number, unit: string, ctx: UnitContext = {}): number | null {
  if (!Number.isFinite(quantity) || quantity < 0) return null;
  const u = normaliseUnit(unit);
  const extra = ctx.extraToGrams?.[u];
  if (extra !== undefined) return quantity * extra;
  const g = G_PER_UNIT[u];
  if (g !== undefined) return quantity * g;
  const ml = ML_PER_UNIT[u];
  if (ml !== undefined) return quantity * ml * (ctx.densityGPerMl ?? 1);
  if (u === "piece" && ctx.pieceWeightG) return quantity * ctx.pieceWeightG;
  return null;
}
