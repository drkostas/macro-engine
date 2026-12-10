/**
 * Weight trends over dated weigh-ins.
 *
 * A weigh-in is rarely taken every day, so a trend is fitted against calendar days, never against
 * a weigh-in's position in a list. Five weigh-ins across a month read as five consecutive days
 * would make the trend about six times too steep.
 */
import { daysBetween } from "./coverage";
import type { WeighIn } from "./weigh-in";

/** The weigh-ins in date order (a copy, so the caller's array is left as it was). */
export function byDate(weighIns: readonly WeighIn[]): WeighIn[] {
  return [...weighIns].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}

/** Calendar days from the first weigh-in to the last, or 0 for fewer than two. */
export function spanDays(weighIns: readonly WeighIn[]): number {
  if (weighIns.length < 2) return 0;
  const sorted = byDate(weighIns);
  return daysBetween(sorted[0].date, sorted[sorted.length - 1].date);
}

/**
 * Least-squares slope of weight against calendar days, in kg per day.
 *
 * `null` when there are fewer than two weigh-ins or they all fall on one date, since no line can
 * be fitted then. Two weigh-ins on the same date both count, as two readings of that day.
 */
export function slopeKgPerDay(weighIns: readonly WeighIn[]): number | null {
  if (weighIns.length < 2) return null;
  const sorted = byDate(weighIns);
  const first = sorted[0].date;
  const xs = sorted.map((w) => daysBetween(first, w.date));
  const ys = sorted.map((w) => w.weightKg);
  const n = xs.length;
  const xMean = xs.reduce((a, b) => a + b, 0) / n;
  const yMean = ys.reduce((a, b) => a + b, 0) / n;
  let num = 0;
  let den = 0;
  for (let i = 0; i < n; i++) {
    num += (xs[i] - xMean) * (ys[i] - yMean);
    den += (xs[i] - xMean) ** 2;
  }
  return den > 0 ? num / den : null;
}

/** The weigh-ins on the `days` calendar days ending at `endDate`, both ends included. */
export function lastDays(weighIns: readonly WeighIn[], days: number, endDate: string): WeighIn[] {
  return byDate(weighIns).filter((w) => {
    const back = daysBetween(w.date, endDate);
    return back >= 0 && back < days;
  });
}

/**
 * Sum of squared distances, in kg², from each weigh-in to the least-squares line through them all
 * (0 for fewer than three weigh-ins, which any line fits exactly).
 */
export function residualSumOfSquares(weighIns: readonly WeighIn[]): number {
  if (weighIns.length < 3) return 0;
  const sorted = byDate(weighIns);
  const slope = slopeKgPerDay(sorted);
  const first = sorted[0].date;
  const xs = sorted.map((w) => daysBetween(first, w.date));
  const ys = sorted.map((w) => w.weightKg);
  const n = xs.length;
  const xMean = xs.reduce((a, b) => a + b, 0) / n;
  const yMean = ys.reduce((a, b) => a + b, 0) / n;
  const b = slope ?? 0;
  let sse = 0;
  for (let i = 0; i < n; i++) sse += (ys[i] - (yMean + b * (xs[i] - xMean))) ** 2;
  return sse;
}
