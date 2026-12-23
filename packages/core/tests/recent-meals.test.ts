import { describe, expect, it } from "vitest";
import { mealKey, recentMeals, recentMealsBySlot, type LoggedMeal } from "../src/recent-meals";

const chickenRice = (grams: number) => [
  { ingredient_id: "chicken_breast", grams, calories: grams * 1.65, protein: grams * 0.31 },
  { ingredient_id: "rice_white", grams: 150, calories: 195, protein: 4 },
];

const meal = (over: Partial<LoggedMeal>): LoggedMeal => ({
  id: 1,
  date: "2026-12-10",
  meal_slot: "lunch",
  items: chickenRice(200),
  calories: 525,
  protein: 66,
  carbs: 42,
  fat: 8,
  fiber: 1,
  logged_at: "2026-12-10T12:30:00Z",
  ...over,
});

describe("mealKey", () => {
  it("is the sorted set of foods, whatever their grams or order", () => {
    expect(mealKey(chickenRice(200))).toBe("chicken_breast|rice_white");
    expect(mealKey([...chickenRice(180)].reverse())).toBe("chicken_breast|rice_white");
  });

  it("knows a quick-add item by its name, since its id is made from the time", () => {
    const a = mealKey([{ ingredient_id: "custom_1765400000000", name: "Restaurant  Burger", grams: 0 }]);
    const b = mealKey([{ ingredient_id: "custom_1765499999999", name: "restaurant burger", grams: 0 }]);
    expect(a).toBe("name:restaurant burger");
    expect(b).toBe(a);
  });

  it("reads the list a preset copy keeps under items", () => {
    expect(mealKey({ items: [{ ingredient_id: "oats", grams: 80 }], calories: 300 })).toBe("oats");
  });

  it("is null for a meal with nothing in it", () => {
    expect(mealKey([])).toBeNull();
    expect(mealKey(null)).toBeNull();
    expect(mealKey([{}])).toBeNull();
  });
});

describe("recentMeals", () => {
  const rows: LoggedMeal[] = [
    meal({ id: 1, date: "2026-12-01", items: chickenRice(200), logged_at: "2026-12-01T12:00:00Z" }),
    meal({ id: 2, date: "2026-12-05", items: chickenRice(220), calories: 558, logged_at: "2026-12-05T12:00:00Z" }),
    meal({ id: 3, date: "2026-12-09", items: [{ ingredient_id: "tuna", grams: 120 }], calories: 140, logged_at: "2026-12-09T13:00:00Z" }),
    meal({ id: 4, date: "2026-12-10", meal_slot: "breakfast", items: [{ ingredient_id: "oats", grams: 80 }], calories: 300 }),
  ];

  it("ranks the most eaten first, and offers the latest time it was eaten", () => {
    const out = recentMeals(rows, { today: "2026-12-11", slot: "lunch" });
    expect(out.map((m) => m.key)).toEqual(["chicken_breast|rice_white", "tuna"]);
    expect(out[0]).toMatchObject({ count: 2, lastId: 2, lastDate: "2026-12-05", calories: 558 });
    expect(out[0].items[0]).toMatchObject({ ingredient_id: "chicken_breast", grams: 220 });
  });

  it("breaks a tie in count by the most recent day", () => {
    const out = recentMeals(rows.slice(2), { today: "2026-12-11" });
    expect(out.map((m) => m.key)).toEqual(["oats", "tuna"]);
  });

  it("counts only the window that ends on the person's own day, not the server's", () => {
    // 2026-12-01 is 14 days before 2026-12-15, so it still counts; a day later it does not.
    expect(recentMeals(rows, { today: "2026-12-15", slot: "lunch" })[0].count).toBe(2);
    expect(recentMeals(rows, { today: "2026-12-16", slot: "lunch" })[0].count).toBe(1);
  });

  it("leaves out a plan: a later date, or a row marked planned", () => {
    const withPlans = [
      ...rows,
      meal({ id: 9, date: "2026-12-12", items: [{ ingredient_id: "salmon", grams: 150 }] }),
      meal({ id: 10, date: "2026-12-11", planned: true, items: [{ ingredient_id: "salmon", grams: 150 }] }),
    ];
    expect(recentMeals(withPlans, { today: "2026-12-11", slot: "lunch" }).some((m) => m.key === "salmon")).toBe(false);
  });

  it("reads a database Date as its own calendar day", () => {
    const d = new Date(2026, 11, 11); // local midnight, as a driver hands a DATE over
    const out = recentMeals([meal({ date: d })], { today: "2026-12-11" });
    expect(out[0].lastDate).toBe("2026-12-11");
  });

  it("takes numbers sent as text and keeps a preset's multiplier", () => {
    const out = recentMeals([meal({ calories: "410.6", preset_meal_id: "greek_bowl", portion_multiplier: "1.5" })], { today: "2026-12-11" });
    expect(out[0]).toMatchObject({ calories: 411, presetMealId: "greek_bowl", portionMultiplier: 1.5 });
  });

  it("knows a meal logged from a preset by its preset, even with no items of its own", () => {
    const out = recentMeals(
      [
        meal({ id: 5, preset_meal_id: "greek_bowl", items: [], calories: 600 }),
        meal({ id: 6, preset_meal_id: "greek_bowl", items: [{ ingredient_id: "feta", grams: 30 }], portion_multiplier: 1.25, date: "2026-12-09" }),
      ],
      { today: "2026-12-11" },
    );
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({ key: "preset:greek_bowl", count: 2, lastId: 5, items: [] });
  });

  it("stops at the limit", () => {
    expect(recentMeals(rows, { today: "2026-12-11", limit: 1 })).toHaveLength(1);
  });
});

describe("recentMealsBySlot", () => {
  it("ranks each slot on its own", () => {
    const out = recentMealsBySlot(
      [
        meal({ id: 1, meal_slot: "lunch" }),
        meal({ id: 2, meal_slot: "dinner" }),
        meal({ id: 3, meal_slot: "dinner", date: "2026-12-09" }),
        meal({ id: 4, meal_slot: "breakfast", items: [{ ingredient_id: "oats", grams: 80 }] }),
      ],
      { today: "2026-12-11" },
    );
    expect(Object.keys(out).sort()).toEqual(["breakfast", "dinner", "lunch"]);
    expect(out.dinner[0]).toMatchObject({ count: 2, lastId: 2, slot: "dinner" });
    expect(out.lunch[0].count).toBe(1);
  });
});
