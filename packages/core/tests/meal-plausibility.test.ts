import { describe, it, expect } from "vitest";
import {
  amountsWereStated, dayCeiling, enforcePlausibility, FALLBACK_DAY_KCAL, FALLBACK_SLOT_KCAL,
  MIN_OVERSHOOT_KCAL, MIN_SHARE_OF_SLOT, slotCeiling, type HistoryStats,
} from "../src/meal-plausibility";
import type { ResolvedItem } from "../src/meal-quantity";

/** The meals of an invented person. */
const STATS: HistoryStats = {
  slots: new Map([
    ["breakfast", { n: 40, mean: 500, sd: 200, max: 1200 }],
    ["lunch", { n: 40, mean: 650, sd: 150, max: 1000 }],
    ["dinner", { n: 40, mean: 700, sd: 200, max: 1250 }],
    ["pre_sleep", { n: 20, mean: 250, sd: 100, max: 600 }],
    ["during_workout", { n: 6, mean: 150, sd: 100, max: 300 }],
  ]),
  day: { n: 40, mean: 2000, sd: 500, max: 2800 },
};

const item = (o: Partial<ResolvedItem>): ResolvedItem => ({
  ingredient_id: "x", name: "x", grams: 100, calories: 100,
  protein: 5, carbs: 10, fat: 5, fiber: 1, source: "estimate", confidence: 0.5, note: null,
  stated: false, ...o,
});

describe("slotCeiling", () => {
  it("is mean plus three sigma, or the largest meal when that is more", () => {
    // 700 + 3*200 = 1300, above the largest dinner of 1250.
    expect(Math.round(slotCeiling(STATS, "dinner"))).toBe(1300);
    // 500 + 3*200 = 1100, and the largest breakfast is 1200, so the largest wins.
    expect(Math.round(slotCeiling(STATS, "breakfast"))).toBe(1200);
  });
  it("never sits below the record, so a record-breaking meal is not clamped for being one", () => {
    for (const [slot, s] of STATS.slots) if (s.n >= 12) expect(slotCeiling(STATS, slot)).toBeGreaterThanOrEqual(s.max);
  });
  it("falls back where there is too little history to have a spread", () => {
    // during_workout has 6 meals, under the minimum.
    expect(slotCeiling(STATS, "during_workout")).toBe(FALLBACK_SLOT_KCAL);
    expect(slotCeiling(STATS, "second_breakfast")).toBe(FALLBACK_SLOT_KCAL);
  });
});

describe("dayCeiling", () => {
  it("is two sigma at the day level, because a day of outliers is not a day anybody has", () => {
    // 2000 + 2*500 = 3000, above the largest day of 2800.
    expect(Math.round(dayCeiling(STATS))).toBe(3000);
  });
  it("falls back with no history", () => {
    expect(dayCeiling({ slots: new Map(), day: { n: 0, mean: 0, sd: 0, max: 0 } })).toBe(FALLBACK_DAY_KCAL);
  });
});

describe("amountsWereStated", () => {
  it("counts every way a person can give an amount", () => {
    for (const m of ["weighed", "counted", "portion_words", "total_split", "bites"] as const) {
      expect(amountsWereStated(m)).toBe(true);
    }
  });
  it("does not count a fit, which is the only thing this module may touch", () => {
    expect(amountsWereStated("budget_fit")).toBe(false);
    expect(amountsWereStated("mixed")).toBe(false);
  });
});

describe("enforcePlausibility", () => {
  it("leaves an ordinary meal exactly alone", () => {
    const items = [item({ calories: 420, grams: 200 })];
    const r = enforcePlausibility({ items, weighMethod: "budget_fit", slot: "breakfast", consumedToday: 0, stats: STATS });
    expect(r.note).toBeNull();
    expect(r.items).toBe(items);
    expect(r.after).toBe(420);
  });

  it("does NOT touch a weighed meal, however large", () => {
    // Somebody weighed a 2,000 kcal dinner. That is a real dinner and none of this module's business.
    const items = [item({ calories: 2000, grams: 700 })];
    const r = enforcePlausibility({ items, weighMethod: "weighed", slot: "dinner", consumedToday: 0, stats: STATS });
    expect(r.note).toBeNull();
    expect(r.items[0].calories).toBe(2000);
  });

  it("pulls a 4,000 kcal breakfast back to something this person has eaten", () => {
    const items = [
      item({ ingredient_id: "eggs", calories: 150, grams: 100 }),
      item({ ingredient_id: "bread", calories: 130, grams: 50 }),
      item({ ingredient_id: "yogurt", calories: 80, grams: 120 }),
      item({ ingredient_id: "nuts", calories: 640, grams: 100 }),
      item({ ingredient_id: "doughnuts", calories: 3000, grams: 800 }),
    ];
    const r = enforcePlausibility({ items, weighMethod: "mixed", slot: "breakfast", consumedToday: 0, stats: STATS });
    expect(r.before).toBe(4000);
    expect(r.after).toBeLessThanOrEqual(1200);
    expect(r.note).toContain("4000");
    expect(r.note).toContain("more than you ever eat");
    // The proportions the agent read off the plate are kept.
    expect(r.items[4].calories / r.after).toBeGreaterThan(0.6);
  });

  it("honours what the day already holds", () => {
    // 2,900 eaten already, so the day's own ceiling of 3,000 leaves a hundred. The day
    // therefore tightens the dinner ceiling of 1,300 a long way, but only as far as the floor,
    // because a day already near its limit is not a reason to erase the dinner.
    const items = [item({ calories: 1500, grams: 500 })];
    const r = enforcePlausibility({ items, weighMethod: "budget_fit", slot: "dinner", consumedToday: 2900, stats: STATS });
    const bySlot = slotCeiling(STATS, "dinner");
    expect(r.after).toBeLessThan(Math.round(bySlot));
    expect(r.after).toBeGreaterThanOrEqual(Math.floor(bySlot * MIN_SHARE_OF_SLOT) - 1);
    expect(r.note).toContain("day");
  });

  it("names the slot when the slot is what limits it", () => {
    const items = [item({ calories: 3000, grams: 900 })];
    const r = enforcePlausibility({ items, weighMethod: "budget_fit", slot: "pre_sleep", consumedToday: 0, stats: STATS });
    expect(r.note).toContain("pre sleep");
  });

  it("never scales an item to zero grams, which would silently drop a food", () => {
    const items = [item({ calories: 4000, grams: 4 }), item({ calories: 100, grams: 100 })];
    const r = enforcePlausibility({ items, weighMethod: "budget_fit", slot: "breakfast", consumedToday: 0, stats: STATS });
    for (const i of r.items) expect(i.grams).toBeGreaterThanOrEqual(1);
  });

  it("says nothing about a meal of nothing", () => {
    const r = enforcePlausibility({ items: [], weighMethod: "budget_fit", slot: "lunch", consumedToday: 0, stats: STATS });
    expect(r.note).toBeNull();
    expect(r.after).toBe(0);
  });
});

describe("a day that is already over its ceiling", () => {
  /**
   * Repairing a 4,000 kcal breakfast runs the capture again while that meal is still in the day, so
   * the day headroom is 3000 - 4000 = -1000. A ceiling of 0 would scale every item to one gram and
   * nought calories. Silently deleting food is worse than exaggerating it.
   *
   * The test above uses 2,900 eaten against a ceiling of 3,000 and never crosses the line, so this
   * one does.
   */
  it("never scales a meal to nothing, however far over the day already is", () => {
    const items = [item({ calories: 600, grams: 200 }), item({ calories: 400, grams: 150 })];
    const r = enforcePlausibility({
      items, weighMethod: "budget_fit", slot: "breakfast", consumedToday: 9999, stats: STATS,
    });
    expect(r.after).toBeGreaterThan(0);
    for (const i of r.items) expect(i.calories + i.grams).toBeGreaterThan(2);
  });

  it("stops at half the slot's own ceiling, and no lower", () => {
    const items = [item({ calories: 5000, grams: 1500 })];
    const r = enforcePlausibility({
      items, weighMethod: "budget_fit", slot: "breakfast", consumedToday: 9999, stats: STATS,
    });
    // breakfast ceiling is 1200, so the floor is 600.
    const floor = slotCeiling(STATS, "breakfast") * MIN_SHARE_OF_SLOT;
    expect(r.after).toBeGreaterThanOrEqual(Math.floor(floor) - 1);
  });

  it("is unaffected by the day when the day has room", () => {
    const items = [item({ calories: 5000, grams: 1500 })];
    const r = enforcePlausibility({
      items, weighMethod: "budget_fit", slot: "breakfast", consumedToday: 0, stats: STATS,
    });
    expect(r.after).toBeLessThanOrEqual(Math.round(slotCeiling(STATS, "breakfast")));
    expect(r.after).toBeGreaterThan(1000);
  });
});

describe("only the guesses are scaled", () => {
  /**
   * `weighMethod` is one value for the whole meal, and `mixed` means some amounts were given and some
   * were not, which is most meals. Scaling everything by one factor took a weighed 200 g of chicken
   * down to 81 g because a guess about nuts was wrong. An amount that was given is a fact. A fitted
   * amount is this program's opinion.
   */
  it("leaves a weighed amount exactly as it was given", () => {
    const items = [
      item({ ingredient_id: "chicken", grams: 200, calories: 330, stated: true }),
      item({ ingredient_id: "nuts", grams: 400, calories: 2548, stated: false }),
    ];
    const r = enforcePlausibility({ items, weighMethod: "mixed", slot: "breakfast", consumedToday: 0, stats: STATS });
    expect(r.items[0].grams).toBe(200);
    expect(r.items[0].calories).toBe(330);
    expect(r.items[1].grams).toBeLessThan(400);
    expect(r.after).toBeLessThanOrEqual(Math.round(slotCeiling(STATS, "breakfast")));
  });

  it("does nothing at all when the whole meal was stated, even far over the ceiling", () => {
    const items = [item({ grams: 900, calories: 3000, stated: true })];
    const r = enforcePlausibility({ items, weighMethod: "mixed", slot: "breakfast", consumedToday: 0, stats: STATS });
    expect(r.note).toBeNull();
    expect(r.items[0].calories).toBe(3000);
  });

  it("does nothing when what was given already fills the meal", () => {
    const items = [
      item({ grams: 700, calories: 1190, stated: true }),
      item({ grams: 20, calories: 30, stated: false }),
    ];
    const r = enforcePlausibility({ items, weighMethod: "mixed", slot: "breakfast", consumedToday: 0, stats: STATS });
    // 1220 is 20 over the 1200 ceiling, which is not worth touching or mentioning.
    expect(r.note).toBeNull();
    expect(r.items[0].calories).toBe(1190);
    expect(r.items[1].calories).toBe(30);
  });

  it("still repairs that breakfast when some of its amounts were given", () => {
    const items = [
      item({ ingredient_id: "eggs", grams: 100, calories: 150, stated: true }),
      item({ ingredient_id: "bread", grams: 50, calories: 130, stated: true }),
      item({ ingredient_id: "yogurt", grams: 120, calories: 80, stated: false }),
      item({ ingredient_id: "nuts", grams: 100, calories: 640, stated: false }),
      item({ ingredient_id: "doughnuts", grams: 800, calories: 3000, stated: false }),
    ];
    const r = enforcePlausibility({ items, weighMethod: "mixed", slot: "breakfast", consumedToday: 0, stats: STATS });
    expect(r.before).toBe(4000);
    expect(r.after).toBeLessThanOrEqual(1200);
    // The two that were given are untouched.
    expect(r.items[0].calories).toBe(150);
    expect(r.items[1].calories).toBe(130);
  });
});

describe("MIN_OVERSHOOT_KCAL", () => {
  it("stays quiet just over the ceiling, where a correction would be noise", () => {
    const items = [item({ grams: 400, calories: Math.round(slotCeiling(STATS, "breakfast")) + MIN_OVERSHOOT_KCAL - 20 })];
    const r = enforcePlausibility({ items, weighMethod: "budget_fit", slot: "breakfast", consumedToday: 0, stats: STATS });
    expect(r.note).toBeNull();
    expect(r.after).toBe(r.before);
  });

  it("speaks up once the overshoot is real", () => {
    const items = [item({ grams: 400, calories: Math.round(slotCeiling(STATS, "breakfast")) + MIN_OVERSHOOT_KCAL + 50 })];
    const r = enforcePlausibility({ items, weighMethod: "budget_fit", slot: "breakfast", consumedToday: 0, stats: STATS });
    expect(r.note).not.toBeNull();
    expect(r.after).toBeLessThan(r.before);
  });

  it("is a round, explainable number rather than a tuned one", () => {
    expect(MIN_OVERSHOOT_KCAL).toBe(120);
  });
});

describe("the note says whose amounts were guessed", () => {
  it("says some of the amounts when any of them was given", () => {
    const items = [
      item({ grams: 100, calories: 200, stated: true }),
      item({ grams: 800, calories: 3000, stated: false }),
    ];
    const r = enforcePlausibility({ items, weighMethod: "mixed", slot: "breakfast", consumedToday: 0, stats: STATS });
    expect(r.note).toContain("some of the amounts");
  });
  it("says the amounts when none of them was given", () => {
    const items = [item({ grams: 800, calories: 3000, stated: false })];
    const r = enforcePlausibility({ items, weighMethod: "budget_fit", slot: "breakfast", consumedToday: 0, stats: STATS });
    expect(r.note).toContain("guess the amounts");
    expect(r.note).not.toContain("some of the amounts");
  });
});
