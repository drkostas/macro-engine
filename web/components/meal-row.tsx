"use client";

import type { MacroTargets } from "@/lib/macro-engine";
import type { Ingredient } from "@/lib/portion-solver";
import { number, SLOT_LABELS, type State } from "@/lib/look/day";
import { LoggedMeals, PlannedMeals, RecentMeals, useMealEdit, type MealItem } from "./meal-foods";

/** One meal of the day on the floor under the sandwich. Logging opens the page of the meal. */
export function MealRow({
  slot,
  state,
  budget,
  meals,
  planned,
  skipped,
  draft,
  date,
  ingredients,
  recent,
  onOpen,
  onLogged,
  onDelete,
  onSkip,
}: {
  slot: string;
  state: State | null;
  budget: MacroTargets;
  meals: MealItem[];
  planned: MealItem[];
  skipped: boolean;
  /** Calories of a meal that is being put together for this slot. */
  draft: number;
  date: string;
  ingredients: Ingredient[];
  recent: Array<Record<string, unknown>>;
  onOpen: () => void;
  onLogged: () => void;
  onDelete: (id: number) => void;
  onSkip: () => void;
}) {
  const edit = useMealEdit(ingredients, onLogged);
  const name = SLOT_LABELS[slot] ?? slot;
  const logged = meals.length > 0;

  if (skipped) {
    return (
      <div data-testid={`meal-${slot}`} className="flex flex-wrap items-center justify-between gap-4 py-5 text-soft">
        <h3 className="text-[22px] leading-tight">{name}</h3>
        <p className="flex items-center gap-5">
          Skipped
          <button type="button" onClick={onSkip} className="link text-on">
            Undo
          </button>
        </p>
      </div>
    );
  }

  const sum = (key: "calories" | "protein") => meals.reduce((n, m) => n + (m[key] ?? 0), 0);

  return (
    <div data-testid={`meal-${slot}`} className="grid gap-x-10 gap-y-3 py-6 md:grid-cols-[200px_minmax(0,1fr)_230px]">
      <div>
        <h3 className="flex items-center gap-2.5 text-[22px] leading-tight">
          <span
            aria-hidden="true"
            className={`h-4 w-4 flex-none rounded-[4px] ${state === "eaten" ? "bg-green" : state === "next" ? "bg-hot" : "border-2 border-soft"}`}
          />
          {name}
        </h3>
        <p className="mt-1 text-soft tnum">
          {logged ? `${number(sum("calories"))} kcal, ${Math.round(sum("protein"))} g protein` : `about ${number(budget.calories)} kcal`}
        </p>
        {draft > 0 && <p className="text-hot tnum">{number(draft)} kcal not logged yet</p>}
      </div>

      <div className="min-w-0">
        <LoggedMeals date={date} slot={slot} meals={meals} edit={edit} onLogged={onLogged} onDelete={onDelete} />
        <PlannedMeals meals={planned} onLogged={onLogged} onDelete={onDelete} />
        {!logged && budget.calories > 0 && (
          <p className="mb-2 text-soft tnum">
            {budget.protein} g protein, {budget.carbs} g carbs, {budget.fat} g fat
            {(budget.fiber ?? 0) > 0 && <>, {budget.fiber} g fiber</>}
          </p>
        )}
        {!logged && <RecentMeals date={date} slot={slot} meals={recent} onLogged={onLogged} />}
      </div>

      <div className="flex items-start gap-5 md:justify-end">
        <button type="button" onClick={onOpen} className={logged ? "ghost" : `btn ${state === "next" ? "hot" : ""}`}>
          {logged ? "+ Add more" : `Log ${name}`}
        </button>
        {!logged && (
          <button type="button" onClick={onSkip} className="link min-h-[46px]">
            Skip
          </button>
        )}
      </div>
    </div>
  );
}
