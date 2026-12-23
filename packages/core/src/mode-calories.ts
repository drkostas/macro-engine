/**
 * Each diet mode's calorie target.
 *
 * `MODE_COPY` describes every mode's calories in words. This module turns those words into
 * numbers: one setting per mode that the user may choose within the mode's stated range, and the
 * day's planned deficit that the mode and the setting give. A positive deficit is eaten below the
 * TDEE, a negative one above it.
 */
import { MAX_DEFICIT } from "./deficit";
import { injuredEaHardFloor } from "./injured";
import { getModeConfig, type Mode } from "./mode-engine";
import { computeFloor, type FloorBreachType } from "./safety-rails";

export type ModeSettingKind = "deficit" | "weekly_step" | "offset_pct" | "surplus";

export interface ModeCalorieRule {
  /** What the mode's number means. */
  kind: ModeSettingKind;
  /** The number's name, for a settings screen. */
  label: string;
  unit: "kcal/day" | "kcal/week" | "% of TDEE";
  min: number;
  max: number;
  default: number;
  /** One sentence on how the number becomes the day's target. */
  explanation: string;
}

/** Each mode's number, with the range the package's own description of the mode gives it. */
export const MODE_CALORIE_RULES: Readonly<Record<Mode, ModeCalorieRule>> = {
  standard: {
    kind: "deficit",
    label: "Daily deficit",
    unit: "kcal/day",
    min: 0,
    max: MAX_DEFICIT,
    default: 500,
    explanation: "The day's target is the TDEE less this deficit.",
  },
  aggressive: {
    kind: "deficit",
    label: "Daily deficit",
    unit: "kcal/day",
    min: 700,
    max: MAX_DEFICIT,
    default: 800,
    explanation: "A deeper deficit for at most 12 weeks, 700 to 900 kcal for most people and never more than 1200.",
  },
  reverse: {
    kind: "weekly_step",
    label: "Weekly step back",
    unit: "kcal/week",
    min: 50,
    max: 150,
    default: 100,
    explanation: "Starts from the deficit the reverse diet began with and gives this much back each week, reaching maintenance by its end.",
  },
  maintenance: {
    kind: "offset_pct",
    label: "Offset from TDEE",
    unit: "% of TDEE",
    min: -5,
    max: 5,
    default: 0,
    explanation: "Eat within 5% of the TDEE; a negative offset is below it.",
  },
  bulk: {
    kind: "surplus",
    label: "Daily surplus",
    unit: "kcal/day",
    min: 250,
    max: 350,
    default: 300,
    explanation: "The day's target is the TDEE plus this surplus.",
  },
  injured: {
    kind: "offset_pct",
    label: "Offset from TDEE",
    unit: "% of TDEE",
    min: -5,
    max: 5,
    default: 0,
    explanation: "Eat near the TDEE while injured; the stricter injured energy floor still applies.",
  },
};

/** The user's number for each mode. A mode left out uses its rule's default. */
export type ModeCalorieSettings = Partial<Record<Mode, number>>;

export interface SettingCheck {
  ok: boolean;
  /** Why the number is refused, in words, or null. */
  reason: string | null;
}

/** Whether `value` is an allowed number for `mode`. */
export function validateModeSetting(mode: Mode, value: number): SettingCheck {
  const rule = MODE_CALORIE_RULES[mode];
  if (!Number.isFinite(value)) return { ok: false, reason: `${rule.label} must be a number` };
  if (value < rule.min || value > rule.max) {
    return { ok: false, reason: `${rule.label} must be between ${rule.min} and ${rule.max} ${rule.unit}` };
  }
  return { ok: true, reason: null };
}

/** The number in force for `mode`: the user's when it is allowed, else the rule's default. */
export function modeSetting(mode: Mode, settings: ModeCalorieSettings | null | undefined): number {
  const v = settings?.[mode];
  return v !== undefined && validateModeSetting(mode, v).ok ? v : MODE_CALORIE_RULES[mode].default;
}

export interface PlannedDeficit {
  /** kcal a day below the TDEE; negative is a surplus. */
  deficit: number;
  /** The number it came from. */
  setting: number;
  /** For a reverse diet, how many weekly steps have been given back; otherwise null. */
  reverseSteps: number | null;
}

/**
 * The day's planned deficit for `mode`.
 *
 * A reverse diet needs `deficitAtEntry` (the deficit it began with) and `daysInMode` (0 on its
 * first day). It gives back one step in each week it has started, so the first step is given on
 * its first day, and it plans no deficit from its last day on (`maxDurationDays`, 42). With either
 * input unknown it plans no deficit, since the ramp's position cannot be told.
 */
export function plannedDeficitForMode(opts: {
  mode: Mode;
  settings?: ModeCalorieSettings | null;
  /** The day's TDEE, for the modes set as a share of it. */
  tdee: number;
  daysInMode?: number | null;
  deficitAtEntry?: number | null;
}): PlannedDeficit {
  const { mode, tdee } = opts;
  const rule = MODE_CALORIE_RULES[mode];
  const setting = modeSetting(mode, opts.settings);
  switch (rule.kind) {
    case "deficit":
      return { deficit: setting, setting, reverseSteps: null };
    case "surplus":
      return { deficit: -setting, setting, reverseSteps: null };
    case "offset_pct":
      if (!(tdee > 0)) throw new RangeError("tdee must be positive");
      return { deficit: Math.round((-tdee * setting) / 100) || 0, setting, reverseSteps: null };
    case "weekly_step": {
      const days = opts.daysInMode;
      const entry = opts.deficitAtEntry;
      const limit = getModeConfig(mode).maxDurationDays ?? Infinity;
      if (days === null || days === undefined || entry === null || entry === undefined || days < 0) {
        return { deficit: 0, setting, reverseSteps: null };
      }
      if (days >= limit) return { deficit: 0, setting, reverseSteps: null };
      const steps = Math.floor(days / 7) + 1;
      return { deficit: Math.max(0, entry - steps * setting), setting, reverseSteps: steps };
    }
  }
}

export interface ModeFloor {
  softFloor: number;
  hardFloor: number;
  targetKcal: number;
  breachType: FloorBreachType;
  /** Which floor applied: the aggressive one, the injured one, or the standard one. */
  floor: "standard" | "aggressive" | "injured";
}

/**
 * The energy floor for any mode. An aggressive cut uses the aggressive floor (25 kcal per kg of
 * fat-free mass plus exercise, the resting burn only a warning), injured uses the stricter injured
 * floor (30 kcal per kg of fat-free mass plus the day's rehab and exercise, and never below the
 * resting burn), and every other mode the standard one. A target below the hard floor is raised
 * to it.
 */
export function applyModeFloor(targetKcal: number, ffmKg: number, exerciseKcal: number, mode: Mode): ModeFloor {
  const floor = mode === "aggressive" ? "aggressive" : mode === "injured" ? "injured" : "standard";
  let softFloor: number;
  let hardFloor: number;
  if (floor === "injured") {
    softFloor = computeFloor(ffmKg, exerciseKcal, "standard").softFloor;
    hardFloor = injuredEaHardFloor({ ffmKg, rehabKcal: exerciseKcal });
  } else {
    ({ softFloor, hardFloor } = computeFloor(ffmKg, exerciseKcal, floor));
  }
  if (targetKcal < hardFloor) return { softFloor, hardFloor, targetKcal: hardFloor, breachType: "hard", floor };
  if (targetKcal < softFloor) return { softFloor, hardFloor, targetKcal, breachType: "soft", floor };
  return { softFloor, hardFloor, targetKcal, breachType: "none", floor };
}
