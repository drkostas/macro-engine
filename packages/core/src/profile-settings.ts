/**
 * The nutrition profile's editable settings, with the range each one may take, so a settings page
 * and the route that saves it check a value the same way. A value outside its range is refused
 * rather than clamped: a height of 1800 is a typo for 180, and storing 250 would hide that.
 *
 * An app shows the settings it uses; the list is the whole profile, and `validateProfilePatch`
 * takes the keys a caller allows.
 */

export type ProfileSettingKey =
  | "weight_kg"
  | "height_cm"
  | "age"
  | "sex"
  | "estimated_bf_pct"
  | "target_bf_pct"
  | "target_date"
  | "tdee_estimate"
  | "daily_deficit"
  | "protein_g_per_kg"
  | "fat_g_per_kg"
  | "step_goal";

export interface NumberSetting {
  kind: "number";
  key: ProfileSettingKey;
  label: string;
  unit: string;
  min: number;
  max: number;
  step: number;
  /** One sentence on what the value changes. */
  help: string;
}

export interface ChoiceSetting {
  kind: "choice";
  key: ProfileSettingKey;
  label: string;
  choices: readonly { value: string; label: string }[];
  help: string;
}

export interface DateSetting {
  kind: "date";
  key: ProfileSettingKey;
  label: string;
  help: string;
}

export type ProfileSetting = NumberSetting | ChoiceSetting | DateSetting;

export const PROFILE_SETTINGS: Readonly<Record<ProfileSettingKey, ProfileSetting>> = {
  weight_kg: { kind: "number", key: "weight_kg", label: "Weight", unit: "kg", min: 30, max: 300, step: 0.1, help: "Body weight. It follows the weigh-ins once there are some." },
  height_cm: { kind: "number", key: "height_cm", label: "Height", unit: "cm", min: 100, max: 250, step: 1, help: "Height, used for body fat from tape measurements and for BMR." },
  age: { kind: "number", key: "age", label: "Age", unit: "years", min: 14, max: 110, step: 1, help: "Age in years, used for BMR." },
  sex: {
    kind: "choice",
    key: "sex",
    label: "Sex",
    choices: [
      { value: "male", label: "Male" },
      { value: "female", label: "Female" },
    ],
    help: "Used for BMR and the tape-measure body fat formula.",
  },
  estimated_bf_pct: { kind: "number", key: "estimated_bf_pct", label: "Body fat", unit: "%", min: 3, max: 60, step: 0.1, help: "The body fat to start from when there is no measurement." },
  target_bf_pct: { kind: "number", key: "target_bf_pct", label: "Body fat goal", unit: "%", min: 3, max: 50, step: 0.5, help: "The body fat to reach. With the goal date it sets the deficit a cut needs." },
  target_date: { kind: "date", key: "target_date", label: "Goal date", help: "When to reach the body fat goal." },
  tdee_estimate: { kind: "number", key: "tdee_estimate", label: "TDEE estimate", unit: "kcal", min: 1000, max: 6000, step: 50, help: "Daily energy use to fall back on when there is no tracker data." },
  daily_deficit: { kind: "number", key: "daily_deficit", label: "Daily deficit", unit: "kcal", min: 0, max: 1200, step: 50, help: "Calories below maintenance for a standard cut." },
  protein_g_per_kg: { kind: "number", key: "protein_g_per_kg", label: "Protein", unit: "g/kg", min: 0.8, max: 3.5, step: 0.1, help: "Protein per kg of body weight." },
  fat_g_per_kg: { kind: "number", key: "fat_g_per_kg", label: "Fat", unit: "g/kg", min: 0.4, max: 2.5, step: 0.1, help: "Fat per kg of body weight." },
  step_goal: { kind: "number", key: "step_goal", label: "Daily step goal", unit: "steps", min: 0, max: 50000, step: 500, help: "Steps expected on a day before the tracker reports them." },
};

const isDay = (s: string): boolean => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
};

/** Decimal places of a step, so 0.1 keeps one place and 50 keeps none. */
const places = (step: number): number => {
  const s = String(step);
  const i = s.indexOf(".");
  return i < 0 ? 0 : s.length - i - 1;
};

export type ProfileValue = number | string | null;

export interface PatchOptions {
  /** The keys this caller lets a person change. Others are refused. Default: every key. */
  allowed?: readonly ProfileSettingKey[];
  /** The person's own day (YYYY-MM-DD). A goal date must come after it. */
  today?: string;
}

/**
 * Check a change to the profile. Every key must be one of the allowed settings; a number must be a
 * finite number inside its range (it is rounded to its step's decimals), a choice one of its values,
 * and a date a real YYYY-MM-DD after `today`. Null clears a setting. Answers the clean values, or an
 * error per key that failed, so a page can show each next to its field.
 */
export function validateProfilePatch(
  patch: unknown,
  opts: PatchOptions = {},
): { ok: true; values: Partial<Record<ProfileSettingKey, ProfileValue>> } | { ok: false; errors: Record<string, string> } {
  if (!patch || typeof patch !== "object" || Array.isArray(patch)) return { ok: false, errors: { _: "the change must be an object" } };
  const allowed = new Set<string>(opts.allowed ?? Object.keys(PROFILE_SETTINGS));
  const values: Partial<Record<ProfileSettingKey, ProfileValue>> = {};
  const errors: Record<string, string> = {};
  const entries = Object.entries(patch as Record<string, unknown>);
  if (entries.length === 0) return { ok: false, errors: { _: "nothing to change" } };
  for (const [key, raw] of entries) {
    const spec = (PROFILE_SETTINGS as Record<string, ProfileSetting>)[key];
    if (!spec || !allowed.has(key)) {
      errors[key] = "not a setting that can be changed here";
      continue;
    }
    const k = key as ProfileSettingKey;
    if (raw === null || raw === "") {
      values[k] = null;
      continue;
    }
    if (spec.kind === "number") {
      const n = typeof raw === "number" ? raw : typeof raw === "string" ? Number(raw.trim()) : Number.NaN;
      if (!Number.isFinite(n)) errors[key] = `${spec.label} must be a number`;
      else if (n < spec.min || n > spec.max) errors[key] = `${spec.label} must be between ${spec.min} and ${spec.max} ${spec.unit}`;
      else {
        const f = 10 ** places(spec.step);
        values[k] = Math.round(n * f) / f;
      }
    } else if (spec.kind === "choice") {
      if (typeof raw !== "string" || !spec.choices.some((c) => c.value === raw)) errors[key] = `${spec.label} must be one of ${spec.choices.map((c) => c.value).join(", ")}`;
      else values[k] = raw;
    } else {
      if (typeof raw !== "string" || !isDay(raw)) errors[key] = `${spec.label} must be a date, YYYY-MM-DD`;
      else if (opts.today && raw <= opts.today) errors[key] = `${spec.label} must be after ${opts.today}`;
      else values[k] = raw;
    }
  }
  return Object.keys(errors).length ? { ok: false, errors } : { ok: true, values };
}
