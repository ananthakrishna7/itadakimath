import { describe, expect, it } from "vitest";

import { createMealPlanPreview } from "./samplePlanner.js";

describe("createMealPlanPreview", () => {
  it("builds a practical plan from the user's goal and pantry", async () => {
    const plan = await createMealPlanPreview({
      goal: "steady energy for long study days",
      dietaryStyle: "vegetarian",
      pantryItems: ["oats", "chickpeas"],
      budget: 60
    });

    expect(plan.title).toBe("vegetarian pilot plan");
    expect(plan.summary).toContain("steady energy for long study days");
    expect(plan.summary).toContain("oats, chickpeas");
    expect(plan.summary).toContain("$60");
    expect(plan.meals).toHaveLength(4);
    expect(plan.macroBalance).toEqual({
      protein: "steady",
      fiber: "high",
      energy: "steady"
    });
  });

  it("falls back to the current pantry label when no pantry items are provided", async () => {
    const plan = await createMealPlanPreview({
      goal: "light dinners",
      dietaryStyle: "balanced",
      pantryItems: []
    });

    expect(plan.summary).toContain("current pantry");
  });
});
