import { describe, it, expect } from "vitest";
import { computeStreak, largestWeightDropKg, type ClosedDay } from "../src/streak";

function day(date: string, deficitHit: boolean, slack = 0): ClosedDay {
  // tdee=2500, deficit=500 baseline; slack adjusts how much we miss/exceed by.
  return {
    date,
    tdee_used: 2500,
    deficit_used: 500,
    actual_calories: deficitHit ? 2500 - 500 - slack : 2500 - 300,
  };
}

describe("computeStreak", () => {
  it("returns 0/0 on empty input", () => {
    expect(computeStreak([])).toEqual({ streak: 0, longest: 0 });
  });

  it("current streak counts consecutive hits from most recent day", () => {
    const rows: ClosedDay[] = [
      day("2026-04-14", true),
      day("2026-04-13", true),
      day("2026-04-12", true),
      day("2026-04-11", false),
      day("2026-04-10", true),
    ];
    expect(computeStreak(rows)).toEqual({ streak: 3, longest: 3 });
  });

  it("current streak is 0 when most recent day is a miss", () => {
    const rows: ClosedDay[] = [
      day("2026-04-14", false),
      day("2026-04-13", true),
      day("2026-04-12", true),
    ];
    expect(computeStreak(rows)).toEqual({ streak: 0, longest: 2 });
  });

  it("a calendar gap breaks the current streak", () => {
    const rows: ClosedDay[] = [
      day("2026-04-14", true),
      day("2026-04-12", true), // skip 04-13
      day("2026-04-11", true),
    ];
    expect(computeStreak(rows)).toEqual({ streak: 1, longest: 2 });
  });

  it("allows up to 100 kcal slack below target deficit", () => {
    // Need deficit >= 500 - 100 = 400. actual_calories = 2500 - 400 = 2100 → hit.
    const rows: ClosedDay[] = [
      { date: "2026-04-14", tdee_used: 2500, deficit_used: 500, actual_calories: 2100 },
      { date: "2026-04-13", tdee_used: 2500, deficit_used: 500, actual_calories: 2101 }, // 399 deficit → miss
    ];
    expect(computeStreak(rows)).toEqual({ streak: 1, longest: 1 });
  });

  it("longest reflects the best historical run, not just current", () => {
    const rows: ClosedDay[] = [
      day("2026-04-14", true),
      day("2026-04-13", false),
      day("2026-04-12", true),
      day("2026-04-11", true),
      day("2026-04-10", true),
      day("2026-04-09", true),
      day("2026-04-08", false),
    ];
    expect(computeStreak(rows)).toEqual({ streak: 1, longest: 4 });
  });

  it("reads Date values by their UTC calendar date", () => {
    const rows: ClosedDay[] = [
      { date: new Date("2026-04-14T00:00:00Z"), tdee_used: 2500, deficit_used: 500, actual_calories: 2000 },
      { date: new Date("2026-04-13T00:00:00Z"), tdee_used: 2500, deficit_used: 500, actual_calories: 2000 },
    ];
    expect(computeStreak(rows)).toEqual({ streak: 2, longest: 2 });
  });
});

describe("largestWeightDropKg", () => {
  it("is 0 with no readings or one reading", () => {
    expect(largestWeightDropKg([])).toBe(0);
    expect(largestWeightDropKg([{ date: "2026-01-01", kg: 80 }])).toBe(0);
  });

  it("is 0 when the weight only went up, where highest minus lowest would say 5", () => {
    expect(largestWeightDropKg([
      { date: "2026-01-01", kg: 70 },
      { date: "2026-02-01", kg: 75 },
    ])).toBe(0);
  });

  it("measures from an earlier peak to a later low", () => {
    expect(largestWeightDropKg([
      { date: "2026-01-01", kg: 78 },
      { date: "2026-02-01", kg: 80.4 },
      { date: "2026-03-01", kg: 74.9 },
      { date: "2026-04-01", kg: 76 },
    ])).toBe(5.5);
  });

  it("orders readings by date, whatever order they arrive in", () => {
    expect(largestWeightDropKg([
      { date: "2026-03-01", kg: 74 },
      { date: "2026-01-01", kg: 79 },
    ])).toBe(5);
    expect(largestWeightDropKg([
      { date: "2026-01-01", kg: 74 },
      { date: "2026-03-01", kg: 79 },
    ])).toBe(0);
  });

  it("leaves out readings that are not a positive number", () => {
    expect(largestWeightDropKg([
      { date: "2026-01-01", kg: 80 },
      { date: "2026-01-02", kg: 0 },
      { date: "2026-01-03", kg: Number.NaN },
      { date: "2026-01-04", kg: 79 },
    ])).toBe(1);
  });

  it("keeps the largest of several drops", () => {
    expect(largestWeightDropKg([
      { date: "2026-01-01", kg: 80 },
      { date: "2026-01-10", kg: 78 },
      { date: "2026-02-01", kg: 82 },
      { date: "2026-03-01", kg: 77 },
    ])).toBe(5);
  });
});
