/**
 * M8 Phase A — Hydration TypeScript mirror.
 * Source of truth: src/macro_engine/hydration.py
 * Research basis: SOMA-NUTRITION-SCIENCE-V2.md §11
 */

// ============================================================================
// M8.1 Water target
// ============================================================================

const WATER_BEVERAGE_ML_PER_KG = 28;
const WATER_TOTAL_ML_PER_KG = 35;

export interface WaterTargets {
  beverageMl: number;
  totalMl: number;
}

export function computeWaterTarget(weightKg: number): WaterTargets {
  if (weightKg <= 0) throw new RangeError(`weightKg must be positive, got ${weightKg}`);
  return {
    beverageMl: Math.round(WATER_BEVERAGE_ML_PER_KG * weightKg),
    totalMl: Math.round(WATER_TOTAL_ML_PER_KG * weightKg),
  };
}

// ============================================================================
// M8.2 Sodium target
// ============================================================================

const SODIUM_REST_FLOOR_MG = 1500;
const SODIUM_REST_CEILING_MG = 2300;
const SODIUM_ATHLETIC_PER_L_SWEAT = 950;

export function computeSodiumTarget(opts: {
  sweatL?: number;
  manualRestMg?: number;
} = {}): number {
  const sweatL = opts.sweatL ?? 0;
  if (sweatL < 0) throw new RangeError(`sweatL must be non-negative, got ${sweatL}`);
  if (sweatL === 0) {
    const base = opts.manualRestMg ?? SODIUM_REST_FLOOR_MG;
    return Math.min(Math.max(SODIUM_REST_FLOOR_MG, base), SODIUM_REST_CEILING_MG);
  }
  return SODIUM_REST_FLOOR_MG + Math.round(SODIUM_ATHLETIC_PER_L_SWEAT * sweatL);
}

// ============================================================================
// M8.3 Hyponatremia
// ============================================================================

const HYPONATREMIA_WATER_FLOW_THRESHOLD = 1000;
const HYPONATREMIA_MIN_HOURS = 3;
const HYPONATREMIA_SODIUM_THRESHOLD = 200;

export function isHyponatremiaRisk(opts: {
  waterMlPerHour: number;
  hours: number;
  sodiumMgPerHour: number;
}): boolean {
  return (
    opts.waterMlPerHour >= HYPONATREMIA_WATER_FLOW_THRESHOLD
    && opts.hours >= HYPONATREMIA_MIN_HOURS
    && opts.sodiumMgPerHour < HYPONATREMIA_SODIUM_THRESHOLD
  );
}

// ============================================================================
// M8.4 Alcohol + caffeine effective hydration
// ============================================================================

const ETHANOL_ML_PENALTY_PER_G = 10;
const CAFFEINE_THRESHOLD_MG = 500;
const CAFFEINE_EXCESS_DIURETIC_ML_PER_MG = 0.5;

export function effectiveHydration(
  volumeMl: number,
  opts: { ethanolG: number; caffeineMg: number },
): number {
  let effective = volumeMl - ETHANOL_ML_PENALTY_PER_G * opts.ethanolG;
  if (opts.caffeineMg > CAFFEINE_THRESHOLD_MG) {
    const excess = opts.caffeineMg - CAFFEINE_THRESHOLD_MG;
    effective -= excess * CAFFEINE_EXCESS_DIURETIC_ML_PER_MG;
  }
  return Math.max(0, Math.round(effective));
}

// ============================================================================
// M8.5 Beverages and a day's effective hydration
// ============================================================================

export type BeverageKind = "water" | "coffee" | "tea";

export interface Beverage {
  label: string;
  /** The usual serving, in mL. */
  defaultMl: number;
  /** Caffeine per mL of the drink. */
  caffeineMgPerMl: number;
}

/**
 * The non-alcoholic drinks a hydration log offers. Coffee holds about 95 mg of caffeine and tea
 * about 47 mg in a 250 mL cup. Alcoholic drinks are in DRINK_DATABASE (drink-db), which also
 * carries their calories.
 */
export const BEVERAGES: Readonly<Record<BeverageKind, Beverage>> = {
  water: { label: "Water", defaultMl: 500, caffeineMgPerMl: 0 },
  coffee: { label: "Coffee", defaultMl: 250, caffeineMgPerMl: 95 / 250 },
  tea: { label: "Tea", defaultMl: 250, caffeineMgPerMl: 47 / 250 },
};

/** The caffeine in `volumeMl` of a beverage, rounded to a whole mg. */
export function beverageCaffeineMg(kind: BeverageKind, volumeMl: number): number {
  if (!(volumeMl >= 0)) throw new RangeError(`volumeMl must be non-negative, got ${volumeMl}`);
  return Math.round(BEVERAGES[kind].caffeineMgPerMl * volumeMl);
}

export interface DrinkVolume {
  volumeMl: number;
  ethanolG?: number;
  caffeineMg?: number;
}

export interface DayHydration {
  volumeMl: number;
  ethanolG: number;
  caffeineMg: number;
  /** effectiveHydration applied once to the day's totals. */
  effectiveMl: number;
}

/**
 * A day's drinks added up, with effectiveHydration applied once to the totals. The caffeine
 * allowance is a daily amount (500 mg a day has no net diuretic effect), so it is judged on the
 * day's caffeine, never on one cup at a time, which would never reach it.
 */
export function dayEffectiveHydration(drinks: readonly DrinkVolume[]): DayHydration {
  let volumeMl = 0;
  let ethanolG = 0;
  let caffeineMg = 0;
  for (const d of drinks) {
    if (!(d.volumeMl >= 0)) throw new RangeError(`volumeMl must be non-negative, got ${d.volumeMl}`);
    volumeMl += d.volumeMl;
    ethanolG += Math.max(0, d.ethanolG ?? 0);
    caffeineMg += Math.max(0, d.caffeineMg ?? 0);
  }
  return {
    volumeMl: Math.round(volumeMl),
    ethanolG: Math.round(ethanolG * 10) / 10,
    caffeineMg: Math.round(caffeineMg),
    effectiveMl: effectiveHydration(volumeMl, { ethanolG, caffeineMg }),
  };
}
