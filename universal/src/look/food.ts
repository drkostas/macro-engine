import type { FoodResult } from "../lib/api";
import type { PictureLayer } from "./sandwich-picture";
import { foodShape } from "./sandwich";

type Macros = Pick<FoodResult, "calories" | "protein" | "carbs" | "fat"> & { fiber: number | null };

/**
 * The kind of a food, from what 100 g of it have. It is autoCategorizeFood of macro-engine-core
 * (packages/core/src/auto-categorize.ts), which the app does not install, and the two belong together.
 */
export function foodKind({ calories, protein, carbs, fat, fiber }: Macros): string {
  const [p, c, f] = [protein * 4, carbs * 4, fat * 9];
  const most = Math.max(p, c, f);
  if (protein > 15 && p === most) return "protein";
  if (carbs > 40 && c === most) return "carbs";
  if (fat > 30 && f === most) return "fat";
  if (protein >= 8 && protein <= 15 && fat > 15) return "dairy";
  if ((fiber ?? 0) > 3 && calories < 50) return "vegetable";
  return "other";
}

const tenth = (n: number) => Math.round(n * 10) / 10;

/** What a portion has. */
export const portion = (food: Macros, grams: number) => ({
  calories: Math.round((food.calories * grams) / 100),
  protein: tenth((food.protein * grams) / 100),
  carbs: tenth((food.carbs * grams) / 100),
  fat: tenth((food.fat * grams) / 100),
});

/** The chosen food as the one layer between the bread. */
export const foodLayer = (food: FoodResult, grams: number): PictureLayer => ({
  id: String(food.id),
  name: food.name,
  value: `${grams} g`,
  kcal: portion(food, grams).calories,
  shape: foodShape(foodKind(food)),
  state: "next",
});
