/**
 * M5 Phase A — Adaptive Systems TypeScript mirror.
 * Source of truth: src/macro_engine/adaptive.py
 * Research basis: SOMA-NUTRITION-SCIENCE-V2.md §4
 */

import type { Tier } from "./safety-rails";
import type { DayPoint } from "./body-comp";
import type { WeighIn } from "./weigh-in";
import { byDate, residualSumOfSquares, slopeKgPerDay, spanDays } from "./weight-trend";

// ============================================================================
// M5.1 Adaptive TDEE
// ============================================================================

const KCAL_PER_KG_BW = 7700;
const ADAPTIVE_TDEE_MIN_DAYS = 7;
const ADAPTIVE_TDEE_WINDOW_DAYS = 14;
const DRIFT_THRESHOLD_PCT = 10;

export interface AdaptiveTdeeResult {
  effectiveTdee: number;
  reportedTdee: number;
  discrepancyPct: number;
  driftFlag: boolean;
}

export function computeAdaptiveTdee(
  days: DayPoint[],
  opts: { windowDays?: number; minDays?: number } = {},
): AdaptiveTdeeResult | null {
  const windowDays = opts.windowDays ?? ADAPTIVE_TDEE_WINDOW_DAYS;
  const minDays = opts.minDays ?? ADAPTIVE_TDEE_MIN_DAYS;
  if (days.length < minDays) return null;

  const window = days.slice(-windowDays);
  const n = window.length;
  const avgIntake = window.reduce((s, d) => s + d.intakeKcal, 0) / n;
  const weightDelta = window[0].weightKg - window[n - 1].weightKg;
  const daysSpan = Math.max(1, n - 1);
  const effectiveTdee = avgIntake + (weightDelta * KCAL_PER_KG_BW) / daysSpan;

  const reported = window.reduce((s, d) => s + d.tdeeKcal, 0) / n;
  if (reported <= 0) return null;

  const discrepancyPct = (Math.abs(effectiveTdee - reported) / reported) * 100;

  let driftFlag = false;
  if (n >= 7) {
    const recent = window.slice(-7);
    let drift = 0;
    for (const d of recent) {
      if (d.tdeeKcal <= 0) continue;
      const dayDisc = (Math.abs(effectiveTdee - d.tdeeKcal) / d.tdeeKcal) * 100;
      if (dayDisc > DRIFT_THRESHOLD_PCT) drift++;
    }
    driftFlag = drift >= 5;
  }

  return { effectiveTdee, reportedTdee: reported, discrepancyPct, driftFlag };
}

// ============================================================================
// M5.2 Refeed Pressure Score
// ============================================================================

const TIER_BONUS: Record<Tier, number> = { T1: 0, T2: 0, T3: 5, T4: 10, T5: 10 };

export function computeRefeedPressureScore(opts: {
  deficitDays: number;
  weightStallDays: number;
  hrv7dTrendPct: number;
  readinessAvg: number;
  bfTier: Tier;
  weightLossVelocityPctPerWk: number;
}): number {
  let score = 0;
  score += Math.min(25, (opts.deficitDays / 56) * 25);
  score += Math.min(20, (opts.weightStallDays / 14) * 20);
  if (opts.hrv7dTrendPct <= -5) {
    score += Math.min(15, (Math.abs(opts.hrv7dTrendPct) / 15) * 15);
  }
  if (opts.readinessAvg < 60) {
    score += Math.min(10, ((60 - opts.readinessAvg) / 30) * 10);
  }
  score += TIER_BONUS[opts.bfTier];
  if (opts.weightLossVelocityPctPerWk > 1.0) {
    score += Math.min(
      20,
      ((opts.weightLossVelocityPctPerWk - 1.0) / 1.0) * 20,
    );
  }
  return Math.max(0, Math.min(100, Math.round(score)));
}

// ============================================================================
// M5.3 Diet Break
// ============================================================================

export type DietBreakLevel = "none" | "suggested" | "strong" | "mandatory";

export function recommendDietBreak(deficitDurationDays: number): DietBreakLevel {
  if (deficitDurationDays < 56) return "none";
  if (deficitDurationDays < 84) return "suggested";
  if (deficitDurationDays < 112) return "strong";
  return "mandatory";
}

// ============================================================================
// M5.4 Plateau Detection
// ============================================================================

/** Calendar days of weigh-ins needed before any plateau is judged. */
export const PLATEAU_MIN_DAYS = 21;
/** Weigh-ins needed in that history, about two a week over three weeks. */
export const PLATEAU_MIN_WEIGH_INS = 6;
/** Weekly change, in kg, within which weight counts as not moving. */
export const PLATEAU_SLOPE_THRESHOLD_KG_PER_WK = 0.185;
/** The shortest stall that counts as a plateau at all. */
export const PLATEAU_MIN_STALL_DAYS = 7;
/** A stall shorter than this is typed as water. */
export const PLATEAU_WATER_DAYS = 14;

export type PlateauType = "adaptation" | "intake_creep" | "water" | "recomp";

export interface PlateauResult {
  isPlateau: boolean;
  /** Weekly change in kg over all the weigh-ins given (negative is a loss). */
  emaSlopeKgPerWk: number;
  type: PlateauType | null;
  /** Calendar days of the recent stall, 0 when weight is still moving. */
  daysStalled: number;
}

/**
 * The scale's own resolution, in kg. Weigh-ins that a line fits more closely than this are
 * treated as fitting it to this much, so two exact lines are never preferred to one for no reason.
 */
export const PLATEAU_SCALE_NOISE_KG = 0.05;

/**
 * Calendar days of the recent stall, ending at the last weigh-in, or 0 when weight is still
 * moving.
 *
 * The weigh-ins are fitted by one straight line and by two (a break, with at least three
 * weigh-ins on each side). Two lines are taken only when they explain the weigh-ins clearly
 * better, judged by BIC (the second line costs three more parameters). The stall is the part
 * after the break, or all of it with one line, when that part's slope is within the plateau
 * threshold. Only a stall of PLATEAU_MIN_STALL_DAYS or more makes a plateau.
 */
export function stalledDays(weighIns: readonly WeighIn[]): number {
  const w = byDate(weighIns);
  const n = w.length;
  if (n < 3) return 0;
  const floor = n * PLATEAU_SCALE_NOISE_KG ** 2;
  const bic = (sse: number, params: number) => n * Math.log(Math.max(sse, floor) / n) + params * Math.log(n);

  let recent = w;
  let bestK = -1;
  let bestSse = Infinity;
  for (let k = 3; k <= n - 3; k++) {
    const sse = residualSumOfSquares(w.slice(0, k)) + residualSumOfSquares(w.slice(k));
    if (sse < bestSse - 1e-12) {
      bestSse = sse;
      bestK = k;
    }
  }
  if (bestK > 0 && bic(bestSse, 5) < bic(residualSumOfSquares(w), 2)) recent = w.slice(bestK);

  const slope = slopeKgPerDay(recent);
  if (slope === null || Math.abs(slope * 7) > PLATEAU_SLOPE_THRESHOLD_KG_PER_WK) return 0;
  return spanDays(recent);
}

/**
 * Whether weight has stopped moving, and the likely reason.
 *
 * It needs PLATEAU_MIN_DAYS of weigh-ins, at least PLATEAU_MIN_WEIGH_INS of them. A plateau is a
 * recent stall of PLATEAU_MIN_STALL_DAYS or more. It is typed as adaptation when hunger is up,
 * otherwise as water under PLATEAU_WATER_DAYS (a short stall during steady loss is usually water
 * held back), and as intake creep from there. Improving strength reads as recomposition, and an
 * unstable TDEE estimate means no plateau can be judged.
 */
export function detectPlateau(
  weighIns: readonly WeighIn[],
  opts: {
    hungerElevated?: boolean;
    strengthImproving?: boolean;
    tdeeStable: boolean;
  },
): PlateauResult {
  const slope = slopeKgPerDay(weighIns);
  if (
    slope === null ||
    weighIns.length < PLATEAU_MIN_WEIGH_INS ||
    spanDays(weighIns) < PLATEAU_MIN_DAYS
  ) {
    return { isPlateau: false, emaSlopeKgPerWk: 0, type: null, daysStalled: 0 };
  }

  const slopePerWk = slope * 7;
  const daysStalled = stalledDays(weighIns);

  if (opts.strengthImproving) {
    return {
      isPlateau: false, emaSlopeKgPerWk: slopePerWk,
      type: "recomp", daysStalled,
    };
  }

  if (!opts.tdeeStable || daysStalled < PLATEAU_MIN_STALL_DAYS) {
    return {
      isPlateau: false, emaSlopeKgPerWk: slopePerWk,
      type: null, daysStalled,
    };
  }

  let type: PlateauType;
  if (opts.hungerElevated) type = "adaptation";
  else if (daysStalled < PLATEAU_WATER_DAYS) type = "water";
  else type = "intake_creep";

  return { isPlateau: true, emaSlopeKgPerWk: slopePerWk, type, daysStalled };
}
