/**
 * Deterministic nutrition math. AI never computes these (docs/AI_ARCHITECTURE.md §1).
 */
export type SexForCalc = "female" | "male" | "unspecified";
export type ActivityLevel = "sedentary" | "light" | "moderate" | "active" | "very_active";
export type GoalType = "lose" | "maintain" | "gain" | "muscle" | "wellness";

export const ACTIVITY_FACTORS: Record<ActivityLevel, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  active: 1.725,
  very_active: 1.9,
};

export interface ProfileInput {
  birthDate: string; // YYYY-MM-DD
  sexForCalc: SexForCalc;
  heightCm: number;
  weightKg: number;
  activityLevel: ActivityLevel;
  goal: GoalType;
}

export interface NutritionTargets {
  ageYears: number;
  bmi: number;
  bmiCategory: "underweight" | "normal" | "overweight";
  bmrKcal: number;
  tdeeKcal: number;
  caloriesKcal: number;
  proteinG: number;
  fatG: number;
  carbsG: number;
  fiberG: number;
  saltEquivG: number;
  method: "mifflin_st_jeor";
}

const round = (n: number, digits = 0) => {
  const f = 10 ** digits;
  return Math.round(n * f) / f;
};

export function ageOn(birthDate: string, on: Date = new Date()): number {
  const b = new Date(`${birthDate}T00:00:00Z`);
  if (Number.isNaN(b.getTime())) throw new RangeError(`invalid birthDate: ${birthDate}`);
  let age = on.getUTCFullYear() - b.getUTCFullYear();
  const beforeBirthday =
    on.getUTCMonth() < b.getUTCMonth() ||
    (on.getUTCMonth() === b.getUTCMonth() && on.getUTCDate() < b.getUTCDate());
  if (beforeBirthday) age -= 1;
  return age;
}

export function bmi(heightCm: number, weightKg: number): number {
  if (heightCm <= 0 || weightKg <= 0) throw new RangeError("height and weight must be positive");
  const m = heightCm / 100;
  return round(weightKg / (m * m), 1);
}

/** BMI bands used in Japan (JASSO): obesity starts at 25. */
export function bmiCategory(value: number): NutritionTargets["bmiCategory"] {
  if (value < 18.5) return "underweight";
  if (value < 25) return "normal";
  return "overweight";
}

/** Mifflin-St Jeor. "unspecified" uses the midpoint of the sex constants. */
export function bmrMifflin(sex: SexForCalc, weightKg: number, heightCm: number, ageYears: number): number {
  const base = 10 * weightKg + 6.25 * heightCm - 5 * ageYears;
  const sexConstant = sex === "male" ? 5 : sex === "female" ? -161 : -78;
  return round(base + sexConstant);
}

const PROTEIN_G_PER_KG: Record<GoalType, number> = {
  lose: 1.4,
  maintain: 1.0,
  gain: 1.2,
  muscle: 1.6,
  wellness: 1.0,
};

/** Salt-equivalent targets from Japan's Dietary Reference Intakes (2025): < 7.5 g men, < 6.5 g women. */
const SALT_TARGET_G: Record<SexForCalc, number> = { male: 7.5, female: 6.5, unspecified: 7.0 };

export function calculateTargets(input: ProfileInput, on: Date = new Date()): NutritionTargets {
  const ageYears = ageOn(input.birthDate, on);
  if (ageYears < 18) throw new RangeError("targets are only calculated for adults (18+)");
  const bmiValue = bmi(input.heightCm, input.weightKg);
  const bmrKcal = bmrMifflin(input.sexForCalc, input.weightKg, input.heightCm, ageYears);
  const tdeeKcal = round(bmrKcal * ACTIVITY_FACTORS[input.activityLevel]);

  let caloriesKcal: number;
  switch (input.goal) {
    case "lose":
      // 500 kcal deficit, capped at 20% of TDEE, never below BMR.
      caloriesKcal = Math.max(bmrKcal, tdeeKcal - Math.min(500, tdeeKcal * 0.2));
      break;
    case "gain":
      caloriesKcal = tdeeKcal + 300;
      break;
    case "muscle":
      caloriesKcal = tdeeKcal + 200;
      break;
    default:
      caloriesKcal = tdeeKcal;
  }
  caloriesKcal = round(caloriesKcal / 10) * 10;

  const proteinG = round(input.weightKg * PROTEIN_G_PER_KG[input.goal]);
  const fatG = round((caloriesKcal * 0.25) / 9);
  const carbsG = Math.max(0, round((caloriesKcal - proteinG * 4 - fatG * 9) / 4));
  const fiberG = round((caloriesKcal / 1000) * 14);

  return {
    ageYears,
    bmi: bmiValue,
    bmiCategory: bmiCategory(bmiValue),
    bmrKcal,
    tdeeKcal,
    caloriesKcal,
    proteinG,
    fatG,
    carbsG,
    fiberG,
    saltEquivG: SALT_TARGET_G[input.sexForCalc],
    method: "mifflin_st_jeor",
  };
}
