import { describe, expect, it } from "vitest";
import { ageOn, bmi, bmiCategory, bmrMifflin, calculateTargets } from "./targets.js";

const on = new Date("2026-12-10T00:00:00Z");

describe("ageOn", () => {
  it("counts birthdays correctly", () => {
    expect(ageOn("1997-12-10", on)).toBe(29);
    expect(ageOn("1997-12-11", on)).toBe(28);
  });
  it("rejects invalid dates", () => {
    expect(() => ageOn("not-a-date", on)).toThrow(RangeError);
  });
});

describe("bmi", () => {
  it("computes and categorises", () => {
    expect(bmi(170, 65)).toBe(22.5);
    expect(bmiCategory(18.4)).toBe("underweight");
    expect(bmiCategory(24.9)).toBe("normal");
    expect(bmiCategory(25)).toBe("overweight");
  });
});

describe("bmrMifflin", () => {
  it("matches the published formula", () => {
    // 10*60 + 6.25*165 - 5*29 - 161 = 1325.25
    expect(bmrMifflin("female", 60, 165, 29)).toBe(1325);
    // 10*70 + 6.25*175 - 5*30 + 5 = 1648.75
    expect(bmrMifflin("male", 70, 175, 30)).toBe(1649);
    expect(bmrMifflin("unspecified", 70, 175, 30)).toBe(1566);
  });
});

describe("calculateTargets", () => {
  it("builds maintenance targets", () => {
    const t = calculateTargets(
      { birthDate: "1997-06-01", sexForCalc: "female", heightCm: 158, weightKg: 52, activityLevel: "light", goal: "maintain" },
      on,
    );
    expect(t.ageYears).toBe(29);
    // 10*52 + 6.25*158 - 5*29 - 161 = 1201.5
    expect(t.bmrKcal).toBe(1202);
    expect(t.tdeeKcal).toBe(1653);
    expect(t.caloriesKcal % 10).toBe(0);
    expect(t.proteinG).toBe(52);
    expect(t.saltEquivG).toBe(6.5);
    expect(t.carbsG).toBeGreaterThan(0);
  });

  it("never drops below BMR when losing weight", () => {
    const t = calculateTargets(
      { birthDate: "1990-01-01", sexForCalc: "male", heightCm: 170, weightKg: 80, activityLevel: "sedentary", goal: "lose" },
      on,
    );
    expect(t.caloriesKcal).toBeGreaterThanOrEqual(t.bmrKcal - 5);
    expect(t.caloriesKcal).toBeLessThan(t.tdeeKcal);
    expect(t.proteinG).toBe(112);
  });

  it("refuses minors", () => {
    expect(() =>
      calculateTargets({ birthDate: "2012-01-01", sexForCalc: "male", heightCm: 150, weightKg: 40, activityLevel: "light", goal: "maintain" }, on),
    ).toThrow(RangeError);
  });
});
