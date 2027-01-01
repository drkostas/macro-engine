import { describe, expect, it } from "vitest";
import type { FoodResult } from "../lib/api";
import { foodKind, foodLayer, portion } from "./food";

const food = (calories: number, protein: number, carbs: number, fat: number, fiber = 0): FoodResult => ({ id: 1, name: "Example", brand: null, calories, protein, carbs, fat, fiber, serving_description: "100 g" });

describe("a chosen food", () => {
  it("is a layer of its own kind", () => {
    const kinds = [food(165, 31, 0, 3.6), food(365, 7, 80, 0.7), food(884, 0, 0, 100), food(264, 14, 4, 21), food(35, 2, 4, 0.4, 3.3), food(89, 1, 23, 0.3)];
    expect(kinds.map(foodKind)).toEqual(["protein", "carbs", "fat", "dairy", "vegetable", "other"]);
    expect(kinds.map((f) => foodLayer(f, 100).shape)).toEqual(["meat", "waves", "tomato", "cheese", "lettuce", "slab"]);
  });

  it("has the numbers of its portion", () => {
    expect(portion(food(165, 31, 0, 3.6), 150)).toEqual({ calories: 248, protein: 46.5, carbs: 0, fat: 5.4 });
    expect(foodLayer(food(165, 31, 0, 3.6), 150)).toMatchObject({ value: "150 g", kcal: 248, state: "next" });
  });
});
