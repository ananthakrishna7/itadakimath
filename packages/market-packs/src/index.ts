import { pack as jp } from "./jp/data.js";
import type { MarketPack } from "./types.js";

export * from "./types.js";
export * from "./normalize.js";
export * from "./match.js";
export { parseJapaneseReceipt } from "./jp/receipt.js";
export type { ParsedReceipt, ParsedReceiptLine } from "./jp/receipt.js";

export const packs: Record<string, MarketPack> = { JP: jp };

export function getPack(code: string): MarketPack {
  const p = packs[code];
  if (!p) throw new Error(`unknown market pack: ${code}`);
  return p;
}
