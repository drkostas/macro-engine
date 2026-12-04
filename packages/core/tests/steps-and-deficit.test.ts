import { describe, it, expect } from "vitest";
import { computeStepCalories, computeDeficitFromGoal, deficitColor, MAX_DEFICIT } from "../src";

describe("computeStepCalories", () => {
  it("counts the steps that were taken on a day without a run", () => {
    // 1500 steps at 80 kg: 1500 * 0.000423 * 80 = 50.76. The floor must not add steps.
    expect(computeStepCalories(1500, 80)).toBeCloseTo(50.76, 2);
    expect(computeStepCalories(0, 80)).toBe(0);
  });

  it("keeps at least 3000 steps when a run's steps are taken out", () => {
    // 4000 steps with a 3 km run (3900 steps) would leave 100: the floor keeps 3000.
    expect(computeStepCalories(4000, 80, 3900)).toBeCloseTo(101.52, 2);
  });

  it("subtracts the run's steps above the floor", () => {
    expect(computeStepCalories(10_000, 80, 5000)).toBeCloseTo(169.2, 2);
  });

  it("scales with body weight", () => {
    expect(computeStepCalories(10_000, 100) / computeStepCalories(10_000, 60)).toBeCloseTo(100 / 60, 2);
  });
});

describe("computeDeficitFromGoal", () => {
  const goal = { weightKg: 80, currentBfPct: 25, targetBfPct: 15, today: "2026-01-01" };

  it("gives the deficit the goal needs, uncapped, beside the capped target", () => {
    // fat-free 60 kg, target weight 70.588 kg, 9.41 kg of fat in 40 days: 1812 kcal a day.
    const out = computeDeficitFromGoal({ ...goal, targetDate: "2026-02-10" });
    expect(out.required_deficit).toBe(1812);
    expect(out.daily_deficit).toBe(MAX_DEFICIT);
    expect(out.safety).toBe("red");
  });

  it("gives the same number twice when the cap does not bite", () => {
    const out = computeDeficitFromGoal({ ...goal, targetDate: "2026-12-31" });
    expect(out.required_deficit).toBe(out.daily_deficit);
    expect(out.required_deficit).toBe(199);
  });

  it("needs no deficit when the goal is already reached", () => {
    const out = computeDeficitFromGoal({ ...goal, currentBfPct: 14, targetDate: "2026-12-31" });
    expect(out).toMatchObject({ daily_deficit: 0, required_deficit: 0 });
  });
});

describe("deficitColor", () => {
  // `actual` is the deficit reached (burned minus eaten), the goal a daily deficit of 800.
  it("is success when the goal was reached", () => {
    expect(deficitColor(800, 800)).toBe("text-success");
    expect(deficitColor(950, 800)).toBe("text-success");
  });

  it("is warning for any deficit short of the goal, however far short", () => {
    expect(deficitColor(720, 800)).toBe("text-warning");
    expect(deficitColor(200, 800)).toBe("text-warning");
  });

  it("is danger only when more was eaten than burned", () => {
    expect(deficitColor(-150, 800)).toBe("text-danger");
  });

  it("is muted with no goal, or when eaten and burned were even", () => {
    expect(deficitColor(300, 0)).toBe("text-text-muted");
    expect(deficitColor(0, 800)).toBe("text-text-muted");
  });
});
