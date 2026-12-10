import { describe, expect, it } from "vitest";
import { toGrams, normaliseUnit } from "./units.js";
import { scale, sum, rounded } from "./nutrition.js";

describe("toGrams", () => {
  it("converts metric and Japanese units", () => {
    expect(toGrams(2, "kg")).toBe(2000);
    expect(toGrams(1, "合")).toBe(150);
    expect(toGrams(2, "大さじ", { densityGPerMl: 1.2 })).toBeCloseTo(36);
    expect(toGrams(1, "ｶｯﾌﾟ")).toBe(200); // half-width katakana is NFKC-normalised
  });
  it("needs a piece weight for pieces", () => {
    expect(toGrams(2, "個")).toBeNull();
    expect(toGrams(2, "個", { pieceWeightG: 50 })).toBe(100);
  });
  it("normalises aliases", () => {
    expect(normaliseUnit("Grams")).toBe("g");
    expect(normaliseUnit("cc")).toBe("ml");
  });
});

describe("nutrition aggregation", () => {
  it("scales and sums", () => {
    const rice = { caloriesKcal: 156, proteinG: 2.5, carbsG: 37.1, fatG: 0.3, fiberG: 1.5, saltEquivG: 0 };
    const egg = { caloriesKcal: 142, proteinG: 12.2, carbsG: 0.4, fatG: 10.2, fiberG: 0, saltEquivG: 0.4 };
    const total = rounded(sum([scale(rice, 150), scale(egg, 50)]));
    expect(total.caloriesKcal).toBe(305);
    expect(total.proteinG).toBeCloseTo(9.85, 0);
  });
});
