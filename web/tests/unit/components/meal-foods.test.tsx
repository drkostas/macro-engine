import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { LoggedMeals, useMealEdit, type MealItem } from "@/components/meal-foods";
import type { Ingredient } from "@/lib/portion-solver";

const oats = {
  id: "oats", name: "Oats", category: "carbs", is_raw: true, raw_to_cooked_ratio: null,
  calories_per_100g: 379, protein_per_100g: 13.17, carbs_per_100g: 67.73, fat_per_100g: 6.52, fiber_per_100g: 10.11,
} as unknown as Ingredient;
const meal = {
  id: 7, food_name: "Oats 80g", grams: null, calories: 303, protein: 10.5, carbs: 54.2, fat: 5.2,
  items: [{ ingredient_id: "oats", name: "Oats", grams: 80, calories: 303, protein: 10.5, carbs: 54.2, fat: 5.2, fiber: 8.1 }],
} as MealItem;

function Row({ saved }: { saved: () => void }) {
  const edit = useMealEdit([oats], saved);
  return <LoggedMeals date="2026-04-14" slot="breakfast" meals={[meal]} edit={edit} onLogged={saved} onDelete={() => {}} />;
}

afterEach(() => vi.unstubAllGlobals());

it("stores a changed meal with whole calories and one digit for the macros", async () => {
  const fetched = vi.fn((_url: string, _init: RequestInit) => Promise.resolve(new Response("{}")));
  vi.stubGlobal("fetch", fetched);
  const saved = vi.fn();
  render(<Row saved={saved} />);
  const row = within(screen.getByTestId("logged-meal"));
  fireEvent.click(row.getByRole("button", { name: "Edit" }));
  fireEvent.click(row.getByRole("button", { name: "More Oats" }));
  fireEvent.click(row.getByRole("button", { name: "Save" }));
  await waitFor(() => expect(saved).toHaveBeenCalled());

  const [item] = JSON.parse(String(fetched.mock.calls[0][1].body)).items;
  expect(item).toMatchObject({ grams: 90, calories: 341, protein: 11.9, carbs: 61, fat: 5.9, fiber: 9.1 });
});
