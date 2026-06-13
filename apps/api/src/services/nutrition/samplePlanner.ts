export type MealPlanRequest = {
  goal: string;
  dietaryStyle: string;
  pantryItems: string[];
  budget?: number;
};

export type MealPlanPreview = {
  title: string;
  summary: string;
  meals: Array<{
    slot: "breakfast" | "lunch" | "dinner" | "snack";
    name: string;
    why: string;
  }>;
  groceryFocus: string[];
  macroBalance: {
    protein: "low" | "steady" | "high";
    fiber: "low" | "steady" | "high";
    energy: "light" | "steady" | "dense";
  };
};

export async function createMealPlanPreview(request: MealPlanRequest): Promise<MealPlanPreview> {
  const pantry = request.pantryItems.length > 0 ? request.pantryItems.join(", ") : "current pantry";
  const budgetText = request.budget ? ` while staying near $${request.budget}` : "";

  return {
    title: `${request.dietaryStyle} pilot plan`,
    summary: `A practical first-pass plan for ${request.goal}${budgetText}, using ${pantry} before buying extras.`,
    meals: [
      {
        slot: "breakfast",
        name: "Berry yogurt crunch bowl",
        why: "Quick protein, fruit, and texture for a low-friction morning."
      },
      {
        slot: "lunch",
        name: "Sesame chickpea rice box",
        why: "Batch-friendly, budget-aware, and easy to tune with pantry vegetables."
      },
      {
        slot: "dinner",
        name: "Citrus herb sheet-pan plate",
        why: "One-pan prep keeps cleanup low while balancing protein, fiber, and brightness."
      },
      {
        slot: "snack",
        name: "Apple, nut butter, and cocoa dust",
        why: "Dessert energy without losing the nutrition plot."
      }
    ],
    groceryFocus: ["Greek yogurt", "berries", "chickpeas", "leafy greens", "citrus"],
    macroBalance: {
      protein: "steady",
      fiber: "high",
      energy: "steady"
    }
  };
}
