import type { FoodResult, OnboardProfile, Plan, WeekSummary, WeightPoint, Wrapup } from "../src/lib/api";

/**
 * The example data behind the pictures of the app (.github/workflows/app-pictures.yml). Everything here
 * is invented, and the type check compares it with the types the app reads. What each field of `screens`
 * means stands in app-pictures/pictures.mjs of soma-style.
 */
const plan: Plan = {
  date: "2026-07-16",
  weightKg: 78,
  targets: { calories: 2140, protein: 165, carbs: 214, fat: 68, fiber: 32 },
  context: { band: "moderate", tier: "T2", mode: "standard" },
  eaten: { calories: 1284, protein: 107, carbs: 118, fat: 41, fiber: 16 },
  remaining: { calories: 856, protein: 58, carbs: 96, fat: 27, fiber: 16 },
  tdee: { bmr: 1720, deficit: 450, total: 2590, targetCalories: 2140 },
  slotBudgets: [
    { slot: "breakfast", calories: 480, protein: 34, carbs: 58, fat: 13, fiber: 8 },
    { slot: "lunch", calories: 690, protein: 52, carbs: 74, fat: 20, fiber: 10 },
    { slot: "dinner", calories: 720, protein: 55, carbs: 68, fat: 25, fiber: 11 },
    { slot: "pre_sleep", calories: 250, protein: 24, carbs: 14, fat: 10, fiber: 3 },
  ],
};

const wrapup: Wrapup = {
  weekStart: "2026-07-10",
  weekEnd: "2026-07-16",
  daysTotal: 7,
  daysClosed: 6,
  adherencePct: 91,
  avgKcal: 2087,
  avgProteinG: 158,
  avgProteinGPerKg: 2.03,
  trainingDays: 4,
  weightDeltaKg: -0.4,
  grade: "A",
};

// Newest first, as the server sends them.
const weeks: WeekSummary[] = [2087, 2164, 2120, 2241, 2098, 2310, 2275, 2190].map((avgCalories, i) => ({
  week: `2026-W${29 - i}`,
  avgCalories,
  avgTarget: 2140,
  adherencePct: 91 - i,
  daysClosed: i ? 7 : 6,
  avgActualDeficit: 396 - i * 9,
  avgGoalDeficit: 450,
  avgWeight: 78 + i / 5,
}));

const trend: WeightPoint[] = [79.4, 79.1, 79.3, 78.9, 78.7, 78.8, 78.4, 78.2, 78.3, 78].map((weight, i) => ({
  date: `2026-07-${String(i + 7).padStart(2, "0")}`,
  weight,
  avg7d: 79.3 - i / 8,
  bfPct: null,
}));

const food = { brand: null, serving_description: "100 g" };
const results: FoodResult[] = [
  { ...food, id: 1, name: "Chicken breast, cooked", calories: 165, protein: 31, carbs: 0, fat: 3.6, fiber: 0 },
  { ...food, id: 2, name: "Chicken soup with rice, vegetables and a long name", calories: 62, protein: 4.1, carbs: 7.3, fat: 1.8, fiber: 0.6 },
];

const profile: OnboardProfile = {
  weight_kg: 78,
  height_cm: 180,
  age: 34,
  sex: "female",
  goal: "lose_fat",
  daily_deficit: 450,
  estimated_bf_pct: 21,
  step_goal: 10000,
  activity_level: "active",
};

export const answers: Record<string, unknown> = {
  "/api/nutrition/plan": plan,
  "/api/nutrition/wrapup": { wrapup, takeaway: "Six of seven days are closed, and the protein goal was met on five." },
  "/api/nutrition/weekly-summary": { weeks },
  "/api/nutrition/weight-trend": { trend },
  "/api/nutrition/profile": { profile },
  "/api/food/search": { results },
};

export const screens = [
  { name: "1-home", tab: "Home", shows: ["1,284", "Calorie trend"], pages: 3 },
  { name: "2-foods", tab: "Foods", shows: ["Food Library"] },
  { name: "3-foods-found", type: "chicken", shows: ["Chicken breast, cooked"] },
  { name: "4-settings", tab: "Settings", shows: ["78.0 kg", "450"], pages: 2 },
  // What Back shows is written down and not asked for, so a run can tell what an upgrade changed.
  { name: "5-back-from-settings", back: true, shows: [] },
  { name: "6-onboard", link: "onboard", shows: ["Set Up Your Profile"], pages: 2 },
  { name: "7-back-from-onboard", back: true, shows: [] },
];

export const failing = { name: "8-error", shows: ["HTTP 500"] };
