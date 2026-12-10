import { en, type MessageKey } from "./locales/en.js";
import { ja } from "./locales/ja.js";

export type { MessageKey };
export type Locale = "en" | "ja";

export const catalogs: Record<Locale, Record<MessageKey, string>> = { en, ja };

export function isMessageKey(key: string): key is MessageKey {
  return key in en;
}

/** `{name}` placeholders; missing keys fall back to English, then to the key itself. */
export function translate(locale: Locale, key: MessageKey, params: Record<string, string | number> = {}): string {
  const template = catalogs[locale][key] ?? en[key] ?? key;
  return template.replace(/\{(\w+)\}/g, (_, p: string) => (p in params ? String(params[p]) : `{${p}}`));
}

export function formatMoney(locale: Locale, amount: number, currency = "JPY"): string {
  return new Intl.NumberFormat(locale === "ja" ? "ja-JP" : "en-JP", { style: "currency", currency, maximumFractionDigits: 0 }).format(amount);
}

export function formatNumber(locale: Locale, n: number, digits = 0): string {
  return new Intl.NumberFormat(locale === "ja" ? "ja-JP" : "en-US", { maximumFractionDigits: digits }).format(n);
}
