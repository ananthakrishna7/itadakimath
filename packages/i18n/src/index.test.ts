import { describe, expect, it } from "vitest";
import { en } from "./locales/en.js";
import { ja } from "./locales/ja.js";
import { formatMoney, translate } from "./index.js";

describe("i18n", () => {
  it("has every English key in Japanese, with the same placeholders", () => {
    for (const key of Object.keys(en) as Array<keyof typeof en>) {
      expect(ja[key], key).toBeTruthy();
      const ph = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
      expect(ph(ja[key]), key).toEqual(ph(en[key]));
    }
  });
  it("interpolates and formats yen", () => {
    expect(translate("en", "today.leftMonth", { amount: formatMoney("en", 38733) })).toBe("¥38,733 left this month");
    expect(translate("ja", "expiry.days", { n: 3 })).toBe("あと3日");
  });
});
