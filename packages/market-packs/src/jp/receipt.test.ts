import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { parseJapaneseReceipt } from "./receipt.js";
import { matchIngredient, isNonFood } from "../match.js";
import { pack } from "./data.js";

const fixture = (name: string) => readFileSync(fileURLToPath(new URL(`./fixtures/${name}`, import.meta.url)), "utf8");

describe("parseJapaneseReceipt", () => {
  it("parses a tax-exclusive supermarket receipt", () => {
    const r = parseJapaneseReceipt(fixture("supermarket-exclusive.txt"));
    expect(r.storeName).toBe("スーパーみどり 中央店");
    expect(r.purchasedAt).toBe("2026-12-09");
    expect(r.lines.map((l) => l.name)).toEqual(["キャベツ", "国産鶏むね肉", "木綿豆腐", "もやし", "たまご 10個入", "レジ袋"]);
    const chicken = r.lines[1]!;
    expect(chicken.quantity).toBe(2);
    expect(chicken.unitPrice).toBe(298);
    expect(chicken.lineTotal).toBe(596);
    expect(r.lines[3]!.discount).toBe(10);
    expect(r.subtotal).toBe(1174);
    expect(r.tax).toBe(93);
    expect(r.total).toBe(1267);
    expect(r.linesTotal).toBe(1174);
    expect(r.taxMode).toBe("exclusive");
    expect(r.warnings).toEqual([]);
  });

  it("parses a tax-inclusive konbini receipt", () => {
    const r = parseJapaneseReceipt(fixture("konbini-inclusive.txt"));
    expect(r.lines).toHaveLength(3);
    expect(r.total).toBe(558);
    expect(r.taxMode).toBe("inclusive");
    expect(r.warnings).toEqual([]);
  });

  it("flags totals that don't add up", () => {
    const r = parseJapaneseReceipt("店\nキャベツ ¥198\n合計 ¥500\n");
    expect(r.warnings).toContain("totals_mismatch");
  });

  it("handles inline quantity and full-width yen", () => {
    const r = parseJapaneseReceipt("納豆 3点 ￥264\n合計 ￥264");
    expect(r.lines[0]).toMatchObject({ name: "納豆", quantity: 3, unitPrice: 88, lineTotal: 264 });
  });
});

describe("receipt edge cases", () => {
  it("joins an item name with the quantity line printed below it", () => {
    const r = parseJapaneseReceipt("店\nキャベツ ¥198\n豚こま切れ\n2個 x 単298 596\n合計 ¥794");
    expect(r.lines.map((l) => [l.name, l.quantity, l.unitPrice, l.lineTotal])).toEqual([
      ["キャベツ", 1, 198, 198],
      ["豚こま切れ", 2, 298, 596],
    ]);
    expect(r.warnings).toEqual([]);
  });

  it("does not treat point redemptions or payment lines as discounts", () => {
    const r = parseJapaneseReceipt("店\nキャベツ ¥198\nポイント利用 -¥100\n合計 ¥198\nポイント利用 -¥50\n現金 ¥200");
    expect(r.lines).toHaveLength(1);
    expect(r.lines[0]!.discount).toBe(0);
    expect(r.total).toBe(198);
  });
});

describe("matchIngredient", () => {
  it("matches half-width katakana and kanji names", () => {
    expect(matchIngredient("ｷｬﾍﾞﾂ", pack)?.ingredient.ref).toBe("jp.ing.cabbage");
    expect(matchIngredient("国産鶏むね肉", pack)?.ingredient.ref).toBe("jp.ing.chicken_breast");
    expect(matchIngredient("たまご 10個入", pack)?.ingredient.ref).toBe("jp.ing.egg");
    expect(matchIngredient("ナス", pack)?.ingredient.ref).toBe("jp.ing.eggplant");
    expect(matchIngredient("brinjal", pack)?.ingredient.ref).toBe("jp.ing.eggplant");
  });
  it("prefers personal aliases", () => {
    const m = matchIngredient("ﾄﾘﾑﾈ", pack, [{ alias: "トリムネ", ingredientRef: "jp.ing.chicken_breast" }]);
    expect(m?.ingredient.ref).toBe("jp.ing.chicken_breast");
    expect(m?.confidence).toBeGreaterThan(0.95);
  });
  it("detects non-food lines and unknown items", () => {
    expect(isNonFood("レジ袋")).toBe(true);
    expect(matchIngredient("文房具セット", pack)).toBeNull();
  });
});
