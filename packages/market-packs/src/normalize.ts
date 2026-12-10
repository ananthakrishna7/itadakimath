/**
 * Normalisation for cross-script food matching (docs/MULTILINGUAL_STRATEGY.md):
 * NFKC (half-width katakana → full-width, full-width ASCII → ASCII), katakana → hiragana,
 * lowercase, and whitespace/punctuation removal.
 */
export function foldKana(s: string): string {
  return s.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));
}

export function normalizeFoodText(s: string): string {
  return foldKana(s.normalize("NFKC").toLowerCase()).replace(/[\s　・･\-_.,()（）「」【】\[\]]/g, "");
}
