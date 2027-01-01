import type { OnboardProfile } from "./api";

/** What somebody types into the page of the first steps. */
export interface FirstSteps {
  weight: string;
  height: string;
  age: string;
  sex: "male" | "female";
  activity: "sedentary" | "light" | "active" | "very_active";
  goal: "lose" | "maintain" | "gain";
  deficit: string;
  targetBf: string;
  steps: string;
}

/** A number as people write it, also with a comma. Null when it is none. */
export function toNumber(text: string): number | null {
  const n = Number(text.trim().replace(",", "."));
  return text.trim() !== "" && Number.isFinite(n) ? n : null;
}

const ACTIVE = { sedentary: 1.2, light: 1.375, active: 1.55, very_active: 1.725 };
const tenth = (n: number) => Math.round(n * 10) / 10;

/**
 * The profile that the server saves, with the same estimates as the website (web/app/onboard/page.tsx).
 * Null when a number is missing.
 */
export function firstProfile(f: FirstSteps): OnboardProfile | null {
  const [weight, height, age] = [f.weight, f.height, f.age].map(toNumber);
  const [deficit, targetBf, steps] = [f.deficit, f.targetBf, f.steps].map(toNumber);
  if (!weight || !height || !age || deficit === null || targetBf === null) return null;
  const male = f.sex === "male";
  // Mifflin-St Jeor, and a rough body fat from the BMI.
  const bmr = 10 * weight + 6.25 * height - 5 * age + (male ? 5 : -161);
  const bodyFat = tenth(1.2 * (weight / (height / 100) ** 2) + 0.23 * age - (male ? 16.2 : 5.4));
  return {
    weight_kg: weight,
    height_cm: height,
    age,
    sex: f.sex,
    goal: f.goal,
    tdee_estimate: Math.round(bmr * ACTIVE[f.activity]),
    daily_deficit: f.goal === "maintain" ? 0 : deficit,
    estimated_bf_pct: bodyFat,
    target_bf_pct: targetBf,
    estimated_ffm_kg: tenth(weight * (1 - bodyFat / 100)),
    step_goal: steps || 10000,
    activity_level: f.activity,
  };
}

/** The goal in the words of the website. Older versions of this app saved others. */
export const goalOf = (saved: unknown) => (saved === "maintain" ? "maintain" : saved === "gain" || saved === "build_muscle" ? "gain" : "lose");
