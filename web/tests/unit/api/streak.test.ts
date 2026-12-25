import { describe, it, expect } from "vitest";
import { computeStreak, loggedDays, weighIns, type ClosedDay } from "@/lib/streak";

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

  it("ends at a week without a closed day", () => {
    const rows: ClosedDay[] = [day("2026-04-20", true), day("2026-04-19", true), day("2026-04-08", true), day("2026-04-07", true), day("2026-04-06", true)];
    expect(computeStreak(rows)).toEqual({ streak: 2, longest: 3 });
  });
});

/** Answers with `rows` and keeps the text of the question. */
function database(rows: unknown[]) {
  const asked: string[] = [];
  const sql = (async (strings: TemplateStringsArray) => {
    asked.push(strings.join("?").replace(/\s+/g, " "));
    return rows;
  }) as unknown as Parameters<typeof loggedDays>[0];
  return { sql, asked };
}

describe("loggedDays", () => {
  it("leaves out a day that was closed with nothing logged", async () => {
    const { sql, asked } = database([]);
    await loggedDays(sql);
    expect(asked[0]).toContain("status = 'closed'");
    expect(asked[0]).toContain("actual_calories > 0");
  });
});

describe("weighIns", () => {
  it("gives dated kilograms and drops a typing mistake", async () => {
    const { sql } = database([
      { date: "2026-04-01", weight_grams: 80_200 },
      { date: "2026-04-03", weight_grams: 8_010 },
      { date: "2026-04-05", weight_grams: "79900" },
      { date: "2026-04-08", weight_grams: 80_000 },
    ]);
    expect(await weighIns(sql, "2026-04-01", "2026-04-30")).toEqual([
      { date: "2026-04-01", weightKg: 80.2 },
      { date: "2026-04-05", weightKg: 79.9 },
      { date: "2026-04-08", weightKg: 80 },
    ]);
  });
});
