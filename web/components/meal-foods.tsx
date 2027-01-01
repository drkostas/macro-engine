"use client";

import { useState } from "react";
import { computeItemMacros, type Ingredient } from "@/lib/portion-solver";
import { number } from "@/lib/look/day";
import { Round } from "./look/parts";

export interface MealIngredient {
  name?: string;
  ingredient_id?: string;
  grams?: number;
  calories?: number;
  protein?: number;
  carbs?: number;
  fat?: number;
  fiber?: number;
}

export interface MealItem {
  id: number;
  food_name: string;
  grams: number | null;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  items?: MealIngredient[];
}

const humanize = (id: string) => id.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

export const foodName = (food: MealIngredient) => food.name || humanize(food.ingredient_id || "");
export const foodKey = (food: MealIngredient, at = 0) => food.ingredient_id || food.name || String(at);

/** meal.items is a jsonb array, but a few old rows hold it as a string. */
export const foodsOf = (meal: MealItem): MealIngredient[] => (Array.isArray(meal.items) ? meal.items : []);

/** A meal is stored with one digit behind the point. */
const tenth = (n: number) => Math.round(n * 10) / 10;

const json = { "Content-Type": "application/json" };

export type MealEdit = ReturnType<typeof useMealEdit>;

/** The grams of a logged meal while somebody changes them. Nothing is saved before `save`. */
export function useMealEdit(ingredients: Ingredient[], onSaved: () => void) {
  const [mealId, setMealId] = useState<number | null>(null);
  const [draft, setDraft] = useState<Record<string, number>>({});

  const start = (meal: MealItem) => {
    setMealId(meal.id);
    setDraft(Object.fromEntries(foodsOf(meal).map((f, i) => [foodKey(f, i), Math.round(f.grams ?? 0)])));
  };
  const cancel = () => {
    setMealId(null);
    setDraft({});
  };
  const set = (key: string, grams: number) => setDraft((d) => ({ ...d, [key]: Math.max(0, grams) }));

  /** The foods of a meal with the grams of the draft, and the numbers that follow from them. */
  const foods = (meal: MealItem): MealIngredient[] =>
    meal.id !== mealId
      ? foodsOf(meal)
      : foodsOf(meal).map((food, i) => {
          const grams = draft[foodKey(food, i)] ?? Math.round(food.grams ?? 0);
          const known = ingredients.find((ing) => ing.id === food.ingredient_id);
          if (known && grams > 0) {
            const m = computeItemMacros(known, grams);
            return { ...food, grams, calories: Math.round(m.calories), protein: tenth(m.protein), carbs: tenth(m.carbs), fat: tenth(m.fat), fiber: tenth(m.fiber) };
          }
          // Not one of the ingredients, so the numbers follow the grams.
          const ratio = grams / Math.max(1, food.grams ?? grams);
          const scaled = (n?: number) => tenth((n ?? 0) * ratio);
          return {
            ...food,
            grams,
            calories: Math.round((food.calories ?? 0) * ratio),
            protein: scaled(food.protein),
            carbs: scaled(food.carbs),
            fat: scaled(food.fat),
            fiber: scaled(food.fiber),
          };
        });

  const save = async (meal: MealItem) => {
    const items = foods(meal).filter((f) => (f.grams ?? 0) > 0);
    try {
      await fetch("/api/nutrition/log-meal", { method: "PATCH", headers: json, body: JSON.stringify({ id: meal.id, items }) });
      cancel();
      onSaved();
    } catch {
      /* the draft stays, so nothing is lost */
    }
  };

  return { mealId, start, cancel, set, save, foods };
}

/** The four macros of a food in one line. */
export function Macros({ food }: { food: Pick<MealIngredient, "calories" | "protein" | "carbs" | "fat" | "fiber"> }) {
  return (
    <span className="tnum">
      {number(food.calories ?? 0)} kcal, {Math.round(food.protein ?? 0)}P {Math.round(food.carbs ?? 0)}C {Math.round(food.fat ?? 0)}F
      {(food.fiber ?? 0) > 0 && <> {Math.round(food.fiber!)}Fi</>}
    </span>
  );
}

/** The meals that were logged in one slot, with their foods and what can be done with them. */
export function LoggedMeals({
  date,
  slot,
  meals,
  edit,
  onLogged,
  onDelete,
  onRelog,
}: {
  date: string;
  slot: string;
  meals: MealItem[];
  edit: MealEdit;
  onLogged: () => void;
  onDelete?: (id: number) => void;
  onRelog?: (meal: MealItem) => void;
}) {
  const again = async (meal: MealItem) => {
    if (onRelog) return onRelog(meal);
    try {
      await fetch("/api/nutrition/log-meal", {
        method: "POST",
        headers: json,
        body: JSON.stringify({ date, meal_slot: slot, source: "relog", items: foodsOf(meal) }),
      });
      onLogged();
    } catch {
      /* ignore */
    }
  };

  return meals.map((meal) => {
    const editing = edit.mealId === meal.id;
    const foods = edit.foods(meal);
    return (
      <div key={meal.id} data-testid="logged-meal" className="mb-4 last:mb-0">
        {foods.length === 0 ? (
          <p className="flex justify-between gap-4 py-1.5">
            <span className="min-w-0 break-words">{meal.food_name}</span>
            <span className="flex-none text-soft tnum">{number(meal.calories)} kcal</span>
          </p>
        ) : (
          <ul>
            {foods.map((food, i) => {
              const key = foodKey(food, i);
              const grams = Math.round(food.grams ?? 0);
              return (
                <li key={key + i} className="flex flex-wrap items-center justify-between gap-x-5 gap-y-1 py-1.5">
                  <span className="min-w-0 flex-1 basis-[170px] break-words">
                    {foodName(food)}
                    {!editing && grams > 0 && <span className="whitespace-nowrap text-soft tnum"> {grams} g</span>}
                  </span>
                  {editing ? (
                    <span className="flex items-center gap-2">
                      <Round sign="less" quiet aria-label={`Less ${foodName(food)}`} onClick={() => edit.set(key, grams - 10)} />
                      <input
                        type="number"
                        aria-label={`Grams of ${foodName(food)}`}
                        value={grams}
                        onChange={(e) => edit.set(key, Number(e.target.value) || 0)}
                        className="field !w-20 text-center tnum"
                      />
                      <span className="text-soft">g</span>
                      <Round sign="more" quiet aria-label={`More ${foodName(food)}`} onClick={() => edit.set(key, grams + 10)} />
                    </span>
                  ) : (
                    <span className="text-[16px] text-soft">
                      <Macros food={food} />
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        )}
        <div className="flex flex-wrap items-center gap-x-6">
          {editing ? (
            <>
              <button type="button" onClick={() => edit.save(meal)} className="btn small my-1">
                Save
              </button>
              <button type="button" onClick={edit.cancel} className="link">
                Cancel
              </button>
            </>
          ) : (
            <>
              {foodsOf(meal).length > 0 && (
                <>
                  <button type="button" onClick={() => edit.start(meal)} className="link">
                    Edit
                  </button>
                  <button type="button" onClick={() => again(meal)} className="link">
                    Eat again
                  </button>
                </>
              )}
              {onDelete && (
                <button type="button" onClick={() => onDelete(meal.id)} className="link">
                  Remove
                </button>
              )}
            </>
          )}
        </div>
      </div>
    );
  });
}

/** Meals that are planned and not eaten yet. They do not count. */
export function PlannedMeals({ meals, onLogged, onDelete }: { meals: MealItem[]; onLogged: () => void; onDelete?: (id: number) => void }) {
  const eaten = async (id: number) => {
    await fetch("/api/nutrition/log-meal", { method: "PATCH", headers: json, body: JSON.stringify({ id, planned: false }) });
    onLogged();
  };
  return meals.map((meal) => (
    <div key={`planned-${meal.id}`} data-testid="planned-meal" className="mb-4 text-soft last:mb-0">
      <p className="flex justify-between gap-4">
        <span className="font-[650]">Planned</span>
        <span className="tnum">{number(meal.calories)} kcal</span>
      </p>
      <ul>
        {foodsOf(meal).map((food, i) => (
          <li key={i} className="flex justify-between gap-4 py-1">
            <span className="min-w-0 break-words">{foodName(food)}</span>
            <span className="flex-none tnum">{Math.round(food.grams ?? 0)} g</span>
          </li>
        ))}
      </ul>
      <div className="mt-1.5 flex flex-wrap items-center gap-x-6 text-on">
        <button type="button" onClick={() => eaten(meal.id)} className="ghost small">
          Mark as eaten
        </button>
        {onDelete && (
          <button type="button" onClick={() => onDelete(meal.id)} className="link">
            Remove
          </button>
        )}
      </div>
    </div>
  ));
}

/** Up to three meals that were eaten in this slot lately. One touch logs the same again. */
export function RecentMeals({ date, slot, meals, onLogged }: { date: string; slot: string; meals: Array<Record<string, unknown>>; onLogged: () => void }) {
  if (meals.length === 0) return null;
  const log = async (items: unknown) => {
    try {
      await fetch("/api/nutrition/log-meal", {
        method: "POST",
        headers: json,
        body: JSON.stringify({ date, meal_slot: slot, source: "recent", items }),
      });
      onLogged();
    } catch {
      /* ignore */
    }
  };
  return (
    <div data-testid="recent-meals">
      <p className="text-[15px] text-soft">Recent, one touch logs it again</p>
      <ul>
        {meals.slice(0, 3).map((meal, i) => {
          const items = (meal.items as MealIngredient[]) ?? [];
          const names = items.map((food) => humanize(String(food.name || food.ingredient_id || ""))).filter(Boolean);
          return (
            <li key={i}>
              <button type="button" data-testid="recent-meal" onClick={() => log(items)} className="flex min-h-[44px] w-full items-center justify-between gap-4 text-left">
                <span className="min-w-0 break-words underline underline-offset-4">
                  {names.slice(0, 2).join(", ")}
                  {names.length > 2 && ` +${names.length - 2}`}
                </span>
                <span className="flex-none text-soft tnum">{number(Number(meal.calories))} kcal</span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
