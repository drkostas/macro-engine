import { describe, it, expect } from "vitest";
import { KCAL_PER_KG, energyDensity, reconcile, type DayIn } from "../src/energy-reconcile";
import { computeDeficitFromGoal } from "../src/deficit";

const iso = (i: number) => new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10);
/** `count` logged days from day `from`, each 600 kcal under the burn. */
const logged = (count: number, from = 0, over: Partial<DayIn> = {}): DayIn[] =>
  Array.from({ length: count }, (_, i) => ({ date: iso(from + i), observed: true, loggedKcal: 1900, loggedShare: 1, burn: 2500, ...over }));
/** Weigh-ins every `step` days for someone who loses one kilogram for every `density` kcal. */
const scale = (count: number, density: number, step = 1, from = 0) =>
  Array.from({ length: Math.floor((count - 1) / step) + 1 }, (_, i) => ({ date: iso(from + i * step), weightKg: 80 - (i * step * 600) / density }));

describe("energyDensity", () => {
  it("measures the person's own number from 28 logged days in a row", () => {
    const e = energyDensity(scale(28, 6500), logged(28));
    expect(e).toEqual({ kcalPerKg: 6500, source: "measured", from: iso(0), to: iso(27), days: 28, loggedRun: 28 });
  });

  it("keeps the usual number at 27 days, and says how many there are", () => {
    expect(energyDensity(scale(27, 6500), logged(27))).toEqual({ kcalPerKg: KCAL_PER_KG, source: "standard", from: null, to: null, days: 0, loggedRun: 27 });
  });

  it("does not count a day that was filled, estimated or left out", () => {
    const w = scale(40, 6500);
    for (const over of [{ observed: false }, { observed: false, estimatedKcal: 1900 }, { loggedKcal: 0 }, { burn: 0 }]) {
      const days = logged(40).map((d, i) => (i === 20 ? { ...d, ...over } : d));
      expect(energyDensity(w, days)).toMatchObject({ source: "standard", loggedRun: 19 });
    }
    expect(energyDensity(w, logged(40).filter((_, i) => i !== 20))).toMatchObject({ source: "standard", loggedRun: 19 });
  });

  it("reads the weight between weigh-ins a week apart, and not between ones further apart", () => {
    expect(energyDensity(scale(29, 6500, 7), logged(29))).toMatchObject({ kcalPerKg: 6500, source: "measured", days: 29 });
    expect(energyDensity(scale(33, 6500, 8), logged(33)).source).toBe("standard");
  });

  it("uses the newest run, and an older one when the newest did not move the scale", () => {
    const gap = 5;
    const days = [...logged(30), ...logged(30, 30 + gap)];
    const second = (density: number) => scale(30, density, 1, 30 + gap);
    expect(energyDensity([...scale(30, 6500), ...second(8000)], days)).toMatchObject({ kcalPerKg: 8000, from: iso(35) });
    const flat = second(8000).map((x) => ({ ...x, weightKg: 77 }));
    expect(energyDensity([...scale(30, 6500), ...flat], days)).toMatchObject({ kcalPerKg: 6500, from: iso(0), loggedRun: 30 });
  });

  it("answers the usual number with nothing to read", () => {
    expect(energyDensity([], [])).toMatchObject({ kcalPerKg: KCAL_PER_KG, source: "standard", loggedRun: 0 });
    expect(energyDensity([], logged(30)).source).toBe("standard");
  });
});

describe("the calculations with a person's own number", () => {
  it("spreads the weight change with it, and with 7,700 when it is left out", () => {
    const w = [{ date: iso(0), weightKg: 80 }, { date: iso(2), weightKg: 79 }];
    const days = logged(2).map((d) => ({ ...d, observed: false, loggedKcal: 0, loggedShare: 0 }));
    const total = (opts?: { kcalPerKg?: number }) => reconcile(w, days, opts).reduce((s, d) => s + d.deficit, 0);
    expect(total()).toBeCloseTo(-7700, 6);
    expect(total({ kcalPerKg: 6500 })).toBeCloseTo(-6500, 6);
  });

  it("asks for a smaller deficit when a kilogram holds less", () => {
    const goal = { weightKg: 80, currentBfPct: 20, targetBfPct: 15, targetDate: "2026-04-11", today: "2026-01-01" };
    const usual = computeDeficitFromGoal(goal).required_deficit;
    expect(computeDeficitFromGoal({ ...goal, kcalPerKg: 7700 }).required_deficit).toBe(usual);
    expect(computeDeficitFromGoal({ ...goal, kcalPerKg: 3850 }).required_deficit / usual).toBeCloseTo(0.5, 2);
  });
});
