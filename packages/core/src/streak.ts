/**
 * The deficit streak and the weight lost, the two numbers the milestones are judged on.
 *
 * Both take only what the caller passes. A caller that trusts only some days (closed by a person,
 * or with every meal logged) passes those, and a day it leaves out is a calendar gap, which ends a
 * run. Nothing here reads a database.
 */

export interface ClosedDay {
  /** ISO date string "YYYY-MM-DD" or a Date instance (both are normalized). */
  date: string | Date;
  tdee_used: number;
  actual_calories: number;
  deficit_used: number;
}

/** A day hits when its deficit reached the planned deficit, less this much (the close-day band). */
export const STREAK_SLACK_KCAL = 100;

const ONE_DAY_MS = 24 * 60 * 60 * 1000;

function dayMs(d: string | Date): number {
  if (d instanceof Date) {
    // A DATE column arrives as midnight UTC, so the UTC parts are the calendar date.
    return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
  }
  return new Date(`${d}T00:00:00Z`).getTime();
}

function hit(r: ClosedDay): boolean {
  return r.tdee_used - r.actual_calories >= r.deficit_used - STREAK_SLACK_KCAL;
}

/**
 * Given closed days sorted newest first, returns:
 * - streak: consecutive hits starting from the most recent closed day
 * - longest: the longest run of consecutive hits in the whole history
 *
 * A day hits when (tdee_used - actual_calories) >= deficit_used - 100. A calendar gap breaks a run,
 * so a day that is not passed never counts as a hit.
 */
export function computeStreak(rows: ClosedDay[]): { streak: number; longest: number } {
  if (rows.length === 0) return { streak: 0, longest: 0 };

  let streak = 0;
  if (hit(rows[0])) {
    streak = 1;
    for (let i = 1; i < rows.length; i++) {
      if (dayMs(rows[i - 1].date) - dayMs(rows[i].date) !== ONE_DAY_MS) break;
      if (!hit(rows[i])) break;
      streak += 1;
    }
  }

  let longest = 0;
  let run = 0;
  for (let i = 0; i < rows.length; i++) {
    if (!hit(rows[i])) { run = 0; continue; }
    if (i === 0) run = 1;
    else run = dayMs(rows[i - 1].date) - dayMs(rows[i].date) === ONE_DAY_MS ? run + 1 : 1;
    if (run > longest) longest = run;
  }

  return { streak, longest: Math.max(longest, streak) };
}

export interface WeightReading {
  /** ISO date string "YYYY-MM-DD" or a Date instance. */
  date: string | Date;
  kg: number;
}

/**
 * The most weight lost: the largest drop from a reading to any LATER reading, in kg rounded to
 * 0.1, or 0 when the weight never went down. The highest reading minus the lowest one, taken in
 * any order, would report a gain from 70 kg to 75 kg as 5 kg lost. Readings that are not finite
 * numbers above zero are left out.
 */
export function largestWeightDropKg(readings: WeightReading[]): number {
  const ordered = readings
    .filter((r) => Number.isFinite(r.kg) && r.kg > 0)
    .map((r) => ({ t: dayMs(r.date), kg: r.kg }))
    .sort((a, b) => a.t - b.t);
  let peak = -Infinity;
  let drop = 0;
  for (const r of ordered) {
    if (r.kg > peak) peak = r.kg;
    else if (peak - r.kg > drop) drop = peak - r.kg;
  }
  return Math.round(drop * 10) / 10;
}
