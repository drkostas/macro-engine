import { describe, it, expect } from "vitest";
import {
  KCAL_PER_STEP_PER_KG,
  PLATEAU_SLOPE_THRESHOLD_KG_PER_WK,
  checkRateCap,
  computeActualTarget,
  computeStepCalories,
  computeWeeklyRatePct,
  detectPlateau,
  neatSteps,
  pyRound,
  slopeKgPerDay,
  spanDays,
  stalledDays,
  type WeighIn,
} from "../src";

/** The date `n` days after 1 Jan 2026. */
const day = (n: number): string => new Date(Date.UTC(2026, 0, 1 + n)).toISOString().slice(0, 10);

/** Weigh-ins on the given day numbers, starting at `start` kg and changing `perDay` kg a day. */
const series = (days: number[], start: number, perDay: number): WeighIn[] =>
  days.map((d) => ({ date: day(d), weightKg: start + perDay * d }));

const range = (from: number, to: number, step = 1): number[] => {
  const out: number[] = [];
  for (let d = from; d <= to; d += step) out.push(d);
  return out;
};

describe("slopeKgPerDay", () => {
  it("fits against calendar days, not positions in the list", () => {
    // Five weigh-ins across 28 days, losing 0.05 kg a day.
    const w = series([0, 7, 14, 21, 28], 80, -0.05);
    expect(slopeKgPerDay(w)).toBeCloseTo(-0.05, 6);
  });

  it("does not depend on the order the weigh-ins come in", () => {
    const w = series([0, 3, 10, 20], 80, -0.1);
    expect(slopeKgPerDay([...w].reverse())).toBeCloseTo(-0.1, 6);
  });

  it("has no slope for one weigh-in, or for weigh-ins all on one date", () => {
    expect(slopeKgPerDay([{ date: day(0), weightKg: 80 }])).toBeNull();
    expect(slopeKgPerDay([{ date: day(0), weightKg: 80 }, { date: day(0), weightKg: 79 }])).toBeNull();
  });

  it("measures the span in calendar days", () => {
    expect(spanDays(series([3, 0, 17], 80, 0))).toBe(17);
    expect(spanDays(series([5], 80, 0))).toBe(0);
  });
});

describe("computeWeeklyRatePct", () => {
  it("gives the weekly change for weigh-ins days apart", () => {
    // 0.05 kg a day is 0.35 kg a week, 0.4375% of 80 kg.
    const w = series([0, 7, 14, 21, 28], 80, -0.05);
    expect(computeWeeklyRatePct(w, 80)).toBeCloseTo(-0.4375, 4);
  });

  it("refuses weigh-ins that give no line", () => {
    expect(() => computeWeeklyRatePct([{ date: day(0), weightKg: 80 }])).toThrow();
  });
});

describe("checkRateCap", () => {
  // Tier T2 in the standard mode: soft cap 0.75%, hard cap 1.0% a week.
  it("is suppressed in the first 14 days of a cut", () => {
    const w = series(range(0, 13), 80, -0.2);
    const r = checkRateCap(w, "T2", "standard", 78, 10);
    expect(r.status).toBe("suppressed");
    expect(r.rate14DayPct).toBeNull();
  });

  it("is unknown when the last week holds one weigh-in", () => {
    // Weigh-ins on days 0, 10 and 20: the last 7 days end at day 20 and hold only that one.
    const w = series([0, 10, 20], 80, -0.2);
    const r = checkRateCap(w, "T2", "standard", 76, 40);
    expect(r.status).toBe("unknown");
    expect(r.rate7DayPct).toBeNull();
  });

  it("is unknown when the last week's weigh-ins are only a day apart", () => {
    // Days 19 and 20 span one day, under half the 7-day window, however steep the change.
    const w = series([0, 10, 19, 20], 80, -0.2);
    expect(checkRateCap(w, "T2", "standard", 76, 40).status).toBe("unknown");
  });

  it("is red when both windows lose more than the hard cap", () => {
    // 0.15 kg a day at 78 kg is 1.35% a week, over the 1.0% hard cap.
    const w = series(range(0, 28, 2), 80, -0.15);
    const r = checkRateCap(w, "T2", "standard", 78, 40);
    expect(r.rate7DayPct).toBeCloseTo(-1.346, 2);
    expect(r.status).toBe("red");
  });

  it("is yellow between the soft and hard caps, and green under the soft cap", () => {
    // 0.1 kg a day at 78 kg is 0.90% a week (yellow); 0.07 kg is 0.63% (green).
    expect(checkRateCap(series(range(0, 28, 2), 80, -0.1), "T2", "standard", 78, 40).status).toBe("yellow");
    expect(checkRateCap(series(range(0, 28, 2), 80, -0.07), "T2", "standard", 78, 40).status).toBe("green");
  });
});

describe("detectPlateau", () => {
  const stable = { tdeeStable: true };

  it("judges nothing before 21 days of weigh-ins", () => {
    expect(detectPlateau(series(range(0, 15), 80, 0), stable).isPlateau).toBe(false);
  });

  it("judges nothing from fewer than six weigh-ins, however long the history", () => {
    expect(detectPlateau(series([0, 10, 20, 30, 40], 80, 0), stable).isPlateau).toBe(false);
  });

  it("is no plateau while weight comes off", () => {
    const r = detectPlateau(series(range(0, 29), 80, -0.1), stable);
    expect(r.isPlateau).toBe(false);
    expect(r.daysStalled).toBe(0);
  });

  it("types a long stall as intake creep, and with hunger as adaptation", () => {
    const flat = series(range(0, 24), 80, 0);
    const r = detectPlateau(flat, stable);
    expect(r.isPlateau).toBe(true);
    expect(r.type).toBe("intake_creep");
    expect(r.daysStalled).toBe(24);
    expect(detectPlateau(flat, { tdeeStable: true, hungerElevated: true }).type).toBe("adaptation");
  });

  it("types a short stall after steady loss as water", () => {
    // Three weeks losing 0.1 kg a day, then ten days at the same weight.
    const losing = series(range(0, 21), 80, -0.1);
    const held = range(22, 31).map((d) => ({ date: day(d), weightKg: 77.9 }));
    const r = detectPlateau([...losing, ...held], stable);
    expect(r.isPlateau).toBe(true);
    expect(r.type).toBe("water");
    expect(r.daysStalled).toBeGreaterThanOrEqual(7);
    expect(r.daysStalled).toBeLessThan(14);
  });

  it("finds a stall in weigh-ins taken every few days", () => {
    const sparse = series(range(0, 28, 4), 80, 0);
    const r = detectPlateau(sparse, stable);
    expect(r.isPlateau).toBe(true);
    expect(r.daysStalled).toBe(28);
  });

  it("puts the line at the threshold: just under it is a plateau, just over it is not", () => {
    const perDayUnder = -(PLATEAU_SLOPE_THRESHOLD_KG_PER_WK - 0.01) / 7;
    const perDayOver = -(PLATEAU_SLOPE_THRESHOLD_KG_PER_WK + 0.01) / 7;
    expect(detectPlateau(series(range(0, 24), 80, perDayUnder), stable).isPlateau).toBe(true);
    expect(detectPlateau(series(range(0, 24), 80, perDayOver), stable).isPlateau).toBe(false);
  });

  it("reads improving strength as recomposition, and an unstable TDEE as no plateau", () => {
    const flat = series(range(0, 24), 80, 0);
    const recomp = detectPlateau(flat, { tdeeStable: true, strengthImproving: true });
    expect(recomp.type).toBe("recomp");
    expect(recomp.isPlateau).toBe(false);
    expect(detectPlateau(flat, { tdeeStable: false }).isPlateau).toBe(false);
  });
});

describe("stalledDays", () => {
  it("measures the stall from where the loss stopped", () => {
    // Losing 0.1 kg a day to 78.0 kg on day 20, then 78.0 kg to day 26: six days, not a plateau.
    const losing = series(range(0, 20), 80, -0.1);
    const held = range(21, 26).map((d) => ({ date: day(d), weightKg: 78 }));
    const w = [...losing, ...held];
    expect(stalledDays(w)).toBe(6);
    expect(detectPlateau(w, { tdeeStable: true }).isPlateau).toBe(false);
  });

  it("keeps one line for a long noisy plateau rather than splitting it", () => {
    // 30 days within a few hundred grams of 80 kg, no trend.
    const noise = [0.3, -0.2, 0.1, -0.4, 0.2, 0, -0.1, 0.4, -0.3, 0.1];
    const w = range(0, 29).map((d) => ({ date: day(d), weightKg: 80 + noise[d % noise.length] }));
    expect(stalledDays(w)).toBe(29);
  });
});

describe("computeActualTarget", () => {
  const base = { bmr: 1700, weightKg: 75, actualRunCal: 600, actualGymCal: 0, deficitUsed: 500 };

  it("counts every step as walking when no run steps are given, as before", () => {
    const r = computeActualTarget({ ...base, actualSteps: 14_000 });
    const steps = pyRound(14_000 * KCAL_PER_STEP_PER_KG * 75);
    expect(r.tdee).toBe(pyRound(1700 + steps + 600));
    expect(r.target).toBe(r.tdee - 500);
  });

  it("takes a run's steps out of the walking steps by the in-day rule", () => {
    const r = computeActualTarget({ ...base, actualSteps: 14_000, runSteps: 8_000 });
    // 6000 walking steps at 75 kg: 190.35 kcal, against 444.15 with the run counted twice.
    expect(r.tdee).toBe(pyRound(1700 + pyRound(6_000 * KCAL_PER_STEP_PER_KG * 75) + 600));
    expect(r.tdee).toBe(pyRound(1700 + computeStepCalories(14_000, 75, 8_000) + 600));
  });

  it("keeps 3000 walking steps when the run's estimate takes out more than were taken", () => {
    expect(neatSteps(9_000, 8_000)).toBe(3_000);
    expect(neatSteps(9_000)).toBe(9_000);
    const r = computeActualTarget({ ...base, actualSteps: 9_000, runSteps: 8_000 });
    expect(r.tdee).toBe(pyRound(1700 + pyRound(3_000 * KCAL_PER_STEP_PER_KG * 75) + 600));
  });
});
