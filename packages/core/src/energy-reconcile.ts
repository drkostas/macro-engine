/** Energy reconciliation between weigh-ins (soma#891). The rule: a day is observed only when a
 *  person closed it or every slot was logged; everything else is extrapolated. Between two
 *  weigh-ins the weight change fixes the interval's total energy balance; observed days contribute
 *  what was logged; one intake rate A closes the interval: an unlogged day eats A, a partly logged
 *  day eats its logged kcal plus A times the share of the day it did not log. Days before the
 *  first or after the last weigh-in borrow the nearest interval's A.
 *
 *  A day of the interval that is missing from the list (no burn is known for it) is an unlogged day
 *  too. It burns the average of the interval's listed days and eats A, so the weight change is spread
 *  over the whole interval and never put on the few days that are listed.
 *
 *  An interval gives an A only when it has an unlogged day to solve it from. One in which every day
 *  was logged, or none is listed, says nothing about an unlogged day, and nobody borrows from it.
 *  With no A at all (fewer than two weigh-ins, or only such intervals) an unlogged day is unknown.
 *
 *  A day the person did not log can carry their own estimate of what they ate (`estimatedKcal`).
 *  It takes the place of A for that day and counts as known in the interval's balance, so the
 *  weight change is spread over the other unlogged days. Its source is "estimated": it is never an
 *  observed day, because nothing was logged. */
import { personalKcalPerKg, type DayPoint } from "./body-comp";

export const KCAL_PER_KG = 7700; // the constant body-comp already uses

const dayNumber = (iso: string) => Math.round(Date.parse(`${iso}T00:00:00Z`) / 86_400_000);

export interface DayIn {
  date: string;
  /** hand-closed or fully logged: ate is what was logged, nothing is filled */
  observed: boolean;
  loggedKcal: number;
  /** share of the day's budget covered by logged or skipped slots, 0..1 */
  loggedShare: number;
  burn: number;
  /** the person's own estimate of the whole day's intake, for a day that is not observed */
  estimatedKcal?: number | null;
}

export type DaySource = "observed" | "estimated" | "partial" | "extrapolated" | "unknown";

/** True when a day's intake is an estimate rather than what was logged: typed, part-filled or spread. */
export function isEstimate(source: DaySource): boolean {
  return source === "estimated" || source === "partial" || source === "extrapolated";
}

function estimated(d: DayIn): number | null {
  return !d.observed && typeof d.estimatedKcal === "number" && Number.isFinite(d.estimatedKcal) && d.estimatedKcal >= 0 ? d.estimatedKcal : null;
}

export interface DayOut {
  date: string;
  ate: number;
  burn: number;
  /** ate minus burn: negative is a deficit */
  deficit: number;
  source: DaySource;
  intervalStart: string | null;
  intervalEnd: string | null;
}

/** `opts.kcalPerKg` is the energy in a kilogram of weight change, KCAL_PER_KG when left out. A person's
 *  own number comes from energyDensity below. */
export function reconcile(weighIns: { date: string; weightKg: number }[], days: DayIn[], opts: { kcalPerKg?: number } = {}): DayOut[] {
  const kcalPerKg = opts.kcalPerKg ?? KCAL_PER_KG;
  const w = [...weighIns].filter((x) => x.weightKg > 0).sort((a, b) => a.date.localeCompare(b.date));
  // Without a rate nothing can be extrapolated, but an observed day is still
  // observed: its intake was logged, no scale needed.
  const withoutRate = (d: DayIn): DayOut => {
    const e = estimated(d);
    const ate = e ?? d.loggedKcal;
    const source: DaySource = d.observed ? "observed" : e !== null ? "estimated" : "unknown";
    return { date: d.date, ate, burn: d.burn, deficit: ate - d.burn, source, intervalStart: null, intervalEnd: null };
  };

  const out = new Map<string, DayOut>();
  const rates: { start: string; end: string; A: number }[] = [];
  for (let i = 0; i + 1 < w.length; i++) {
    const start = w[i].date, end = w[i + 1].date;
    const inRange = days.filter((d) => d.date >= start && d.date < end);
    if (inRange.length === 0) continue;
    const implied = (w[i + 1].weightKg - w[i].weightKg) * kcalPerKg;
    let known = 0, unknownShare = 0, partialFixed = 0;
    for (const d of inRange) {
      const e = estimated(d);
      if (d.observed) known += d.loggedKcal - d.burn;
      else if (e !== null) known += e - d.burn;
      else { unknownShare += Math.max(0, 1 - d.loggedShare); partialFixed += d.loggedKcal - d.burn; }
    }
    const missing = Math.max(0, dayNumber(end) - dayNumber(start) - new Set(inRange.map((d) => d.date)).size);
    const averageBurn = inRange.reduce((sum, d) => sum + d.burn, 0) / inRange.length;
    const unlogged = unknownShare + missing;
    const A = unlogged > 0 ? (implied - known - partialFixed + missing * averageBurn) / unlogged : 0;
    if (unlogged > 0) rates.push({ start, end, A });
    for (const d of inRange) out.set(d.date, fill(d, A, start, end));
  }
  for (const d of days) {
    if (out.has(d.date)) continue;
    const r = rates.length > 0 && d.date < rates[0].start ? rates[0] : rates[rates.length - 1];
    out.set(d.date, r ? fill(d, r.A, r.start, r.end) : withoutRate(d));
  }
  return days.map((d) => out.get(d.date)!);
}

function fill(d: DayIn, A: number, start: string, end: string): DayOut {
  if (d.observed) {
    return { date: d.date, ate: d.loggedKcal, burn: d.burn, deficit: d.loggedKcal - d.burn, source: "observed", intervalStart: start, intervalEnd: end };
  }
  const e = estimated(d);
  if (e !== null) return { date: d.date, ate: e, burn: d.burn, deficit: e - d.burn, source: "estimated", intervalStart: start, intervalEnd: end };
  const ate = d.loggedKcal + A * Math.max(0, 1 - d.loggedShare);
  return { date: d.date, ate, burn: d.burn, deficit: ate - d.burn, source: d.loggedShare > 0 ? "partial" : "extrapolated", intervalStart: start, intervalEnd: end };
}

/** Days in a row of logged food before a person's own number is measured. */
export const OWN_DENSITY_MIN_DAYS = 28;
/** The longest wait between two weigh-ins that still says what the weight was in between. */
export const OWN_DENSITY_MAX_WEIGH_IN_GAP_DAYS = 7;

export interface EnergyDensity {
  kcalPerKg: number;
  /** measured from the person's own days, or the usual figure (KCAL_PER_KG) */
  source: "measured" | "standard";
  /** the logged days it was measured on, null for the usual figure */
  from: string | null;
  to: string | null;
  days: number;
  /** logged days in a row up to the last day given, to show how far a measurement is */
  loggedRun: number;
}

/**
 * The energy in a kilogram of this person's weight change, measured with personalKcalPerKg on the
 * newest run of at least OWN_DENSITY_MIN_DAYS logged days in a row, and KCAL_PER_KG until there is one.
 *
 * Only observed days with food and a burn count. A filled day must never count, because its intake was
 * itself solved from the scale with this number. The weight of a day without a weigh-in is read on the
 * line between the two around it, when they are at most OWN_DENSITY_MAX_WEIGH_IN_GAP_DAYS apart. A run
 * in which the weight did not move enough to measure falls back to the run before it.
 *
 * Pass finished days only: a day still being eaten has a deficit that is not real yet.
 */
export function energyDensity(weighIns: { date: string; weightKg: number }[], days: DayIn[]): EnergyDensity {
  const w = weighIns.filter((x) => x.weightKg > 0).map((x) => ({ n: dayNumber(x.date), kg: x.weightKg })).sort((a, b) => a.n - b.n);
  const weightOn = (n: number): number | null => {
    const after = w.findIndex((x) => x.n >= n);
    if (after === -1) return null;
    if (w[after].n === n) return w[after].kg;
    if (after === 0) return null;
    const a = w[after - 1], b = w[after];
    if (b.n - a.n > OWN_DENSITY_MAX_WEIGH_IN_GAP_DAYS) return null;
    return a.kg + ((b.kg - a.kg) * (n - a.n)) / (b.n - a.n);
  };

  const sorted = [...days].sort((a, b) => a.date.localeCompare(b.date));
  const logged = (d: DayIn) => d.observed && d.loggedKcal > 0 && d.burn > 0;
  const runs: (DayPoint & { date: string })[][] = [];
  let loggedRun = 0;
  let previous: number | null = null;
  for (const d of sorted) {
    const n = dayNumber(d.date);
    loggedRun = logged(d) ? (previous === n - 1 ? loggedRun : 0) + 1 : 0;
    previous = n;
    const weightKg = logged(d) ? weightOn(n) : null;
    if (weightKg === null) continue;
    const run = runs[runs.length - 1];
    const point = { date: d.date, day: n, weightKg, intakeKcal: d.loggedKcal, tdeeKcal: d.burn };
    if (run && run[run.length - 1].day === n - 1) run.push(point);
    else runs.push([point]);
  }

  for (const run of runs.reverse()) {
    const own = personalKcalPerKg(run, { minDays: OWN_DENSITY_MIN_DAYS });
    if (own !== null) {
      return { kcalPerKg: Math.round(own), source: "measured", from: run[0].date, to: run[run.length - 1].date, days: run.length, loggedRun };
    }
  }
  return { kcalPerKg: KCAL_PER_KG, source: "standard", from: null, to: null, days: 0, loggedRun };
}
