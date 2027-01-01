import type { Plan } from "../lib/api";
import { dayLayers, leftWords, nextSlot, number, type DayFacts, type DayLayer } from "./day";
import type { Fact } from "./parts";

/** What the page of a day says, worked out from the answer of the server. The words are the website's. */

export const SLOTS = ["breakfast", "lunch", "dinner", "pre_sleep"] as const;
export type Slot = (typeof SLOTS)[number];

/** The meal that somebody most likely eats at this hour. */
export const slotAt = (hour: number): Slot => (hour < 10 ? "breakfast" : hour < 14 ? "lunch" : hour < 21 ? "dinner" : "pre_sleep");

const DAY_TYPES: Record<string, string> = {
  rest: "rest", easy_run: "easy run", hard_run: "hard run", long_run: "long run",
  gym: "gym", gym_and_run: "gym + run", race: "race", race_eve: "race eve",
};
export const dayType = (key: string) => DAY_TYPES[key] ?? key.replaceAll("_", " ");

const BANDS: Record<string, string> = { rest: "Rest", light: "Light", moderate: "Moderate", hard: "Hard", very_hard: "Very hard" };
const MODES: Record<string, string> = { standard: "Standard cut", aggressive: "Aggressive cut", reverse: "Reverse diet", maintenance: "Maintenance", bulk: "Lean bulk", injured: "Injured" };
export const bandWords = (band: string) => BANDS[band] ?? band;
export const modeWords = ({ tier, mode }: { tier: string; mode: string }) => `${tier} · ${MODES[mode] ?? mode}`;

const kcalBySlot = (meals: Plan["mealsBySlot"]) =>
  Object.fromEntries(Object.entries(meals).filter(([, list]) => list.length > 0).map(([slot, list]) => [slot, list.reduce((n, m) => n + (m.calories ?? 0), 0)]));

export interface DayWords {
  layers: DayLayer[];
  next: string | null;
  closed: boolean;
  /** "899 left" */
  title: string;
  over: boolean;
  /** "Dinner is next, about 640" */
  still: string;
  /** Of the calories of the day, in percent. */
  percent: number;
  /** Protein and fiber, then carbs, fat and what was eaten. */
  facts: Fact[];
}

export function dayWords(plan: Plan): DayWords {
  const closed = plan.dayStatus === "closed";
  const day: DayFacts = {
    slots: SLOTS,
    eaten: kcalBySlot(plan.mealsBySlot),
    planned: kcalBySlot(plan.plannedBySlot),
    budgets: Object.fromEntries(plan.slotBudgets.map((b) => [b.slot, b.calories])),
    skipped: plan.skippedSlots,
    closed,
  };
  const layers = dayLayers(day);
  const next = nextSlot(day);
  const layer = layers.find((l) => l.slot === next);
  const { eaten, targets } = plan;
  const left = targets.calories - eaten.calories;
  const share = (part: number, all: number) => (all > 0 ? Math.round((part / all) * 100) : 0);

  const fact = (name: string, value: number, target: number, unit: string, wide = false): Fact => ({
    name,
    value: `${number(value)}${wide ? ` of ${number(target)}` : ""}${unit}`,
    under: wide ? `${share(value, target)}%` : target > 0 ? `of ${number(target)}${unit}` : undefined,
    tone: target > 0 && value > target * 1.1 ? "hot" : undefined,
  });

  return {
    layers,
    next,
    closed,
    title: leftWords(left),
    over: Math.round(left) < 0,
    still: closed ? "This day is closed" : !layer ? "Every meal is done" : layer.kcal > 0 ? `${layer.name} is next, about ${number(layer.kcal)}` : `${layer.name} is next`,
    percent: share(eaten.calories, targets.calories),
    facts: [
      fact("Protein", eaten.protein, targets.protein, " g", true),
      fact("Fiber", eaten.fiber, targets.fiber, " g"),
      fact("Carbs", eaten.carbs, targets.carbs, " g"),
      fact("Fat", eaten.fat, targets.fat, " g"),
      fact("Eaten", eaten.calories, targets.calories, "", true),
    ],
  };
}

/** The sum behind the target of a day. What is zero is left out. */
export function targetSum({ bmr, stepCalories, runCalories, gymCalories, deficit }: Plan["tdee"]): { name: string; value: string }[] {
  const plus = ([["Steps", stepCalories], ["Run", runCalories], ["Gym", gymCalories]] as const).filter(([, kcal]) => kcal > 0);
  return [{ name: "BMR", value: number(bmr) }, ...plus.map(([name, kcal]) => ({ name, value: `+ ${number(kcal)}` })), { name: "Deficit", value: `− ${number(deficit)}` }];
}
