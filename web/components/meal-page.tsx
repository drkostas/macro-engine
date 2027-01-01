"use client";

import { useCallback, useState } from "react";
import type { MacroTargets } from "@/lib/macro-engine";
import type { Ingredient } from "@/lib/portion-solver";
import { autoCategorizeFood } from "@/lib/auto-categorize";
import { number, SLOT_LABELS } from "@/lib/look/day";
import { foodShape } from "@/lib/look/sandwich";
import { Sandwich, type PictureLayer } from "./look/sandwich";
import { MealComposer, type MealComposerProps } from "./meal-composer";
import { foodKey, foodName, LoggedMeals, PlannedMeals, useMealEdit, type MealIngredient, type MealItem } from "./meal-foods";
import type { PresetMeal } from "./ingredient-picker";

type Totals = Parameters<NonNullable<MealComposerProps["onTotalsPreview"]>>[0];

/** The kind of a food that was logged, from its ingredient or else from its macros. */
function category(food: MealIngredient, ingredients: Ingredient[]): string {
  const known = ingredients.find((i) => i.id === food.ingredient_id || i.name === food.name);
  if (known) return known.category;
  const scale = 100 / Math.max(1, food.grams ?? 100);
  return autoCategorizeFood({
    calories: (food.calories ?? 0) * scale,
    protein: (food.protein ?? 0) * scale,
    carbs: (food.carbs ?? 0) * scale,
    fat: (food.fat ?? 0) * scale,
    fiber: (food.fiber ?? 0) * scale,
  });
}

/**
 * The page of one meal. Its foods are the layers, the food that is being changed is yellow, and the
 * picture follows every gram.
 */
export function MealPage({
  slot,
  budget,
  left,
  meals,
  planned,
  date,
  back,
  isFuture,
  hidden,
  ingredients,
  presets,
  recentIds,
  onBack,
  onLogged,
  onDone,
  onDelete,
  onTotalsPreview,
  onRebalanced,
}: {
  slot: string;
  budget: MacroTargets;
  /** Calories that the day has left without what is being put together. */
  left: number;
  meals: MealItem[];
  planned: MealItem[];
  date: string;
  /** The name of the page that the arrow goes back to. */
  back: string;
  isFuture: boolean;
  /** The page stays while somebody looks at the day, so that a half-made meal is not lost. */
  hidden: boolean;
  ingredients: Ingredient[];
  presets: PresetMeal[];
  recentIds: string[];
  onBack: () => void;
  onLogged: () => void;
  /** The meal was logged or given up, so the page is not needed any more. */
  onDone: () => void;
  onDelete: (id: number) => void;
  onTotalsPreview: (totals: Totals) => void;
  onRebalanced: MealComposerProps["onRebalanced"];
}) {
  const name = SLOT_LABELS[slot] ?? slot;
  const edit = useMealEdit(ingredients, onLogged);
  const [draft, setDraft] = useState<PictureLayer[]>([]);
  const [picked, setPicked] = useState<string | null>(null);

  const logged = meals.flatMap((meal) =>
    edit.foods(meal).map((food, i): PictureLayer & { mealId: number } => {
      const id = `${meal.id}:${foodKey(food, i)}`;
      const grams = Math.round(food.grams ?? 0);
      return {
        id,
        mealId: meal.id,
        name: foodName(food),
        value: grams > 0 ? `${grams} g` : "",
        kcal: food.calories ?? 0,
        shape: foodShape(category(food, ingredients)),
        state: edit.mealId === meal.id && picked === id ? "next" : "eaten",
      };
    }),
  );
  const bare = meals
    .filter((meal) => edit.foods(meal).length === 0)
    .map((meal): PictureLayer => ({ id: `${meal.id}:`, name: meal.food_name, value: "", kcal: meal.calories, shape: "slab", state: "eaten" }));
  const layers = [...logged, ...bare, ...draft];

  const sum = (list: PictureLayer[]) => list.reduce((n, l) => n + l.kcal, 0);
  const composing = sum(draft);
  const before = meals.reduce((n, m) => n + (m.calories ?? 0), 0);
  const all = sum(layers);
  const after = Math.round(left - composing - (sum(logged) + sum(bare) - before));

  const open = (id: string) => {
    setPicked(id);
    const meal = meals.find((m) => id.startsWith(`${m.id}:`));
    if (meal && edit.mealId !== meal.id && edit.foods(meal).length > 0) edit.start(meal);
  };

  const showFoods = useCallback((foods: PictureLayer[]) => setDraft(foods), []);

  return (
    <div hidden={hidden} data-testid={`meal-page-${slot}`}>
      <div className="edge grid gap-x-10 pb-9 md:grid-cols-[minmax(0,400px)_minmax(0,1fr)] md:pb-12">
        <div className="pt-1 md:pt-6">
          <button type="button" onClick={onBack} className="-ml-1 flex min-h-[44px] items-center gap-2.5 text-[18px] font-[600]">
            <svg width="12" height="18" viewBox="0 0 12 18" aria-hidden="true">
              <path d="M10 2L2 9l8 7" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            {back}
          </button>
          <h1 className="title mt-3">{name}</h1>
          <p className="mt-2 tnum">
            {all > 0
              ? after >= 0
                ? `${number(all)} kilocalories, ${number(after)} left after it`
                : `${number(all)} kilocalories, ${number(-after)} over after it`
              : `about ${number(budget.calories)} kilocalories are left for it`}
          </p>
        </div>
        <div className="pt-8">
          <Sandwich
            name={`The foods of ${name}`}
            goal={Math.max(all, 1)}
            onOpen={open}
            empty="Choose foods below"
            layers={layers.map((l) => (l.id === picked && l.state !== "later" && draft.includes(l) ? { ...l, state: "next" } : l))}
          />
        </div>
      </div>

      <div className="floor edge pb-8 pt-9">
        {(meals.length > 0 || planned.length > 0) && (
          <section aria-label={`Already in ${name}`} className="mb-9 max-w-[760px]">
            <LoggedMeals date={date} slot={slot} meals={meals} edit={edit} onLogged={onLogged} onDelete={onDelete} />
            <PlannedMeals meals={planned} onLogged={onLogged} onDelete={onDelete} />
          </section>
        )}
        <MealComposer
          slot={slot}
          slotLabel={name}
          budget={budget}
          date={date}
          isFuture={isFuture}
          ingredients={ingredients}
          presets={presets}
          recentIds={recentIds}
          picked={picked}
          onPick={setPicked}
          onFoods={showFoods}
          onMealLogged={() => {
            onDone();
            onLogged();
          }}
          onCancel={onDone}
          onTotalsPreview={onTotalsPreview}
          onRebalanced={onRebalanced}
        />
      </div>
    </div>
  );
}
