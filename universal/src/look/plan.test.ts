import { describe, expect, it } from "vitest";
import { plan } from "../../scripts/pictures-data";
import type { Plan } from "../lib/api";
import { PHONE, sandwich } from "./sandwich";
import { dayType, dayWords, modeWords, slotAt, targetSum } from "./plan";

const MEALS = { breakfast: 500, lunch: 700, dinner: 640, pre_sleep: 200 };
const all = Object.values(MEALS).reduce((a, b) => a + b, 0);

/** A day with these meals eaten, of a goal of 2,200. What is left is shared by the open ones. */
function day(eaten: Record<string, number>, more: Partial<Plan> = {}): Plan {
  const calories = Object.values(eaten).reduce((a, b) => a + b, 0);
  return {
    ...plan,
    targets: { calories: 2200, protein: 150, carbs: 240, fat: 70, fiber: 30 },
    eaten: { calories, protein: calories / 20, carbs: calories / 10, fat: calories / 35, fiber: calories / 90 },
    slotBudgets: Object.entries(MEALS).map(([slot, kcal]) => ({ slot, calories: eaten[slot] ?? kcal, protein: 30, carbs: 50, fat: 15, fiber: 6 })),
    mealsBySlot: Object.fromEntries(Object.entries(eaten).map(([slot, kcal], i) => [slot, [{ id: i, calories: kcal, protein: kcal / 20, food_name: "Example" }]])),
    ...more,
  };
}
const short = (p: Plan) => dayWords(p).layers.map((l) => `${l.slot} ${l.kcal} ${l.state}`);

describe("the words of a day", () => {
  it("when nothing was eaten", () => {
    const words = dayWords(day({}));
    expect([words.title, words.still, words.percent, words.over]).toEqual(["2,200 left", "Breakfast is next, about 500", 0, false]);
    expect(short(day({}))).toEqual(["breakfast 500 next", "lunch 700 later", "dinner 640 later", "pre_sleep 200 later"]);
  });

  it("when one meal was eaten", () => {
    const words = dayWords(day({ breakfast: 480 }));
    expect([words.title, words.still]).toEqual(["1,720 left", "Lunch is next, about 700"]);
    expect(words.layers[0].state).toBe("eaten");
  });

  it("when everything was eaten", () => {
    const words = dayWords(day(MEALS));
    expect([words.title, words.still, words.next]).toEqual([`${2200 - all} left`, "Every meal is done", null]);
    expect(words.layers.every((l) => l.state === "eaten")).toBe(true);
  });

  it("when more than the goal was eaten", () => {
    const words = dayWords(day({ breakfast: 900, lunch: 1100, dinner: 800 }));
    expect([words.title, words.over, words.percent]).toEqual(["600 over", true, 127]);
    expect(words.facts.find((f) => f.name === "Eaten")).toEqual({ name: "Eaten", value: "2,800 of 2,200", under: "127%", tone: "hot" });
  });

  it("when a meal is skipped, planned or closed", () => {
    expect(short(day({ breakfast: 500 }, { skippedSlots: ["lunch"] }))).toEqual(["breakfast 500 eaten", "dinner 640 next", "pre_sleep 200 later"]);
    expect(short(day({}, { plannedBySlot: { breakfast: [{ id: 9, calories: 430, protein: 20, food_name: "Example" }] } }))[0]).toBe("breakfast 430 next");
    const closed = dayWords(day({ lunch: 700 }, { dayStatus: "closed" }));
    expect([closed.still, closed.next, closed.layers.length]).toEqual(["This day is closed", null, 1]);
  });

  it("names the five numbers with what they should be", () => {
    expect(dayWords(plan).facts.map((f) => `${f.name} ${f.value} ${f.under}`)).toEqual([
      "Protein 107 of 165 g 65%", "Fiber 16 g of 32 g", "Carbs 118 g of 214 g", "Fat 41 g of 68 g", "Eaten 1,284 of 2,140 60%",
    ]);
  });

  it("has nothing to divide by without a goal", () => {
    const words = dayWords(day({}, { targets: { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 } }));
    expect([words.title, words.percent]).toEqual(["0 left", 0]);
    expect(JSON.stringify(words)).not.toMatch(/NaN|Infinity|null,"percent"/);
  });
});

it("draws the same height at the goal and over it", () => {
  const height = (p: Plan) => sandwich(dayWords(p).layers, p.targets.calories, PHONE).height;
  expect(height(day({ breakfast: 1000, lunch: 1400, dinner: 1280, pre_sleep: 400 }))).toBeCloseTo(height(day({ breakfast: 550, lunch: 750, dinner: 680, pre_sleep: 220 })), 0);
});

it("adds up the target and leaves out what is zero", () => {
  expect(targetSum(plan.tdee).map((s) => `${s.name} ${s.value}`)).toEqual(["BMR 1,720", "Steps + 420", "Gym + 450", "Deficit − 450"]);
});

it("knows the meal of an hour and the words of a day, and keeps a word that it does not know", () => {
  expect([6, 9, 10, 14, 20, 21, 23].map(slotAt)).toEqual(["breakfast", "breakfast", "lunch", "dinner", "dinner", "pre_sleep", "pre_sleep"]);
  expect([dayType("gym_and_run"), dayType("long_hike"), modeWords({ tier: "T2", mode: "bulk" })]).toEqual(["gym + run", "long hike", "T2 · Lean bulk"]);
});
