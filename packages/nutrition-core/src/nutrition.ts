export interface Nutrients {
  caloriesKcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG: number;
  saltEquivG: number;
}

export const ZERO: Nutrients = { caloriesKcal: 0, proteinG: 0, carbsG: 0, fatG: 0, fiberG: 0, saltEquivG: 0 };

const KEYS = Object.keys(ZERO) as Array<keyof Nutrients>;

export function scale(per100g: Nutrients, grams: number): Nutrients {
  const f = grams / 100;
  return Object.fromEntries(KEYS.map((k) => [k, per100g[k] * f])) as unknown as Nutrients;
}

export function add(a: Nutrients, b: Nutrients): Nutrients {
  return Object.fromEntries(KEYS.map((k) => [k, a[k] + b[k]])) as unknown as Nutrients;
}

export function sum(items: Nutrients[]): Nutrients {
  return items.reduce(add, ZERO);
}

export function rounded(n: Nutrients): Nutrients {
  return {
    caloriesKcal: Math.round(n.caloriesKcal),
    proteinG: Math.round(n.proteinG * 10) / 10,
    carbsG: Math.round(n.carbsG * 10) / 10,
    fatG: Math.round(n.fatG * 10) / 10,
    fiberG: Math.round(n.fiberG * 10) / 10,
    saltEquivG: Math.round(n.saltEquivG * 10) / 10,
  };
}
