import { createContext, useContext, useMemo, type ReactNode } from "react";
import { formatMoney, formatNumber, isMessageKey, translate, type Locale, type MessageKey } from "@itadakimath/i18n";
import type { Name } from "@itadakimath/contracts";
import { ApiError } from "./api.js";

interface I18n {
  locale: Locale;
  t: (key: MessageKey, params?: Record<string, string | number>) => string;
  money: (n: number) => string;
  num: (n: number, digits?: number) => string;
  name: (n: Name | null | undefined, fallback?: string) => string;
  expiry: (days: number | null) => string;
  errorText: (e: unknown) => string;
}

const Ctx = createContext<I18n | null>(null);

export function I18nProvider({ locale, children }: { locale: Locale; children: ReactNode }) {
  const value = useMemo<I18n>(() => {
    const t: I18n["t"] = (key, params) => translate(locale, key, params);
    return {
      locale,
      t,
      money: (n) => formatMoney(locale, n),
      num: (n, d = 0) => formatNumber(locale, n, d),
      name: (n, fallback = "") => (n ? n[locale] || n.en : fallback),
      expiry: (days) =>
        days === null ? t("expiry.none") : days < 0 ? t("expiry.expired") : days === 0 ? t("expiry.today") : days === 1 ? t("expiry.tomorrow") : t("expiry.days", { n: days }),
      errorText: (e) => {
        if (e instanceof ApiError) {
          const key = `error.${e.code}`;
          return isMessageKey(key) ? t(key) : t("error.generic");
        }
        return t("error.generic");
      },
    };
  }, [locale]);
  document.documentElement.lang = locale;
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useI18n(): I18n {
  const v = useContext(Ctx);
  if (!v) throw new Error("useI18n outside I18nProvider");
  return v;
}
