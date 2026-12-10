import { normalizeFoodText } from "./normalize.js";
import type { MarketPack, PackIngredient } from "./types.js";

const NON_FOOD = /(レジ袋|袋|ティッシュ|トイレット|洗剤|シャンプー|電池|ラップ|スポンジ|ゴミ袋|マスク)/;

export interface IngredientMatch {
  ingredient: PackIngredient;
  confidence: number;
}

export interface AliasIndexEntry {
  normalized: string;
  ingredientRef: string;
}

export function buildAliasIndex(pack: MarketPack, personal: Array<{ alias: string; ingredientRef: string }> = []): AliasIndexEntry[] {
  const entries: AliasIndexEntry[] = [];
  for (const p of personal) entries.push({ normalized: normalizeFoodText(p.alias), ingredientRef: p.ingredientRef });
  for (const i of pack.ingredients) {
    for (const a of [i.names.ja, i.names.en, i.canonicalName, ...i.aliases]) {
      entries.push({ normalized: normalizeFoodText(a), ingredientRef: i.ref });
    }
  }
  // personal aliases first, then longest alias first
  return entries.filter((e) => e.normalized.length > 0);
}

export function isNonFood(name: string): boolean {
  return NON_FOOD.test(name.normalize("NFKC"));
}

/** Personal aliases (exact) win; then the longest pack alias contained in the text. */
export function matchIngredient(
  text: string,
  pack: MarketPack,
  personal: Array<{ alias: string; ingredientRef: string }> = [],
): IngredientMatch | null {
  const q = normalizeFoodText(text);
  if (!q) return null;
  const byRef = new Map(pack.ingredients.map((i) => [i.ref, i]));

  for (const p of personal) {
    if (normalizeFoodText(p.alias) === q) {
      const ingredient = byRef.get(p.ingredientRef);
      if (ingredient) return { ingredient, confidence: 0.99 };
    }
  }

  let best: { ref: string; len: number; exact: boolean } | null = null;
  for (const e of buildAliasIndex(pack)) {
    if (e.normalized.length < 2 && e.normalized !== q) continue;
    const exact = e.normalized === q;
    if (exact || q.includes(e.normalized)) {
      if (!best || exact || (!best.exact && e.normalized.length > best.len)) {
        best = { ref: e.ingredientRef, len: e.normalized.length, exact };
        if (exact) break;
      }
    }
  }
  if (!best) return null;
  const ingredient = byRef.get(best.ref)!;
  const confidence = best.exact ? 0.95 : Math.max(0.5, Math.min(0.85, 0.5 + best.len / q.length / 2));
  return { ingredient, confidence: Math.round(confidence * 100) / 100 };
}
