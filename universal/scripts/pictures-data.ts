import type { FoodResult, OnboardProfile, Plan, WeekSummary, WeightPoint, Wrapup } from "../src/lib/api";

/**
 * The example data behind the pictures of the app (.github/workflows/app-pictures.yml). Everything here
 * is invented, and the type check compares it with the types the app reads. What each field of `screens`
 * means stands in app-pictures/pictures.mjs of soma-style.
 */
export const plan: Plan = {
  date: "2026-07-16",
  weightKg: 78,
  targets: { calories: 2140, protein: 165, carbs: 214, fat: 68, fiber: 32 },
  context: {
    band: "moderate",
    tier: "T2",
    mode: "standard",
    refeed: { detected: false, suggestedTargets: { kcal: 2590, proteinG: 125, carbsG: 390, fatG: 59 } },
  },
  eaten: { calories: 1284, protein: 107, carbs: 118, fat: 41, fiber: 16 },
  remaining: { calories: 856, protein: 58, carbs: 96, fat: 27, fiber: 16 },
  tdee: { bmr: 1720, stepCalories: 420, runCalories: 0, gymCalories: 450, deficit: 450, total: 2590, targetCalories: 2140 },
  slotBudgets: [
    { slot: "breakfast", calories: 538, protein: 41, carbs: 52, fat: 18, fiber: 7 },
    { slot: "lunch", calories: 746, protein: 66, carbs: 66, fat: 23, fiber: 9 },
    { slot: "dinner", calories: 642, protein: 40, carbs: 76, fat: 19, fiber: 12 },
    { slot: "pre_sleep", calories: 214, protein: 18, carbs: 20, fat: 8, fiber: 4 },
  ],
  mealsBySlot: {
    breakfast: [{ id: 1, calories: 538, protein: 41, food_name: "Oats 70g, Milk 250g, Cottage cheese 150g" }],
    lunch: [{ id: 2, calories: 746, protein: 66, food_name: "Turkey 180g, Potatoes 300g, Olive oil 12g" }],
  },
  plannedBySlot: {},
  skippedSlots: [],
  trainingDayType: "gym",
  dayStatus: "active",
  runEnabled: false,
  selectedWorkouts: ["Example workout"],
  expectedSteps: 9000,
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
  week: new Date(Date.UTC(2026, 6, 13 - 7 * i)).toISOString().slice(0, 10),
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

const food = { brand: null, serving_description: "100 g", serving_size_g: 100, db_source: "usda" as const };
const results: FoodResult[] = [
  { ...food, id: 1, name: "Chicken breast, cooked", calories: 165, protein: 31, carbs: 0, fat: 3.6, fiber: 0 },
  { ...food, id: 2, name: "Chicken soup with rice, vegetables and a long name", calories: 62, protein: 4.1, carbs: 7.3, fat: 1.8, fiber: 0.6 },
];

const profile: OnboardProfile & Record<string, unknown> = {
  weight_kg: 78,
  height_cm: 180,
  age: 34,
  sex: "female",
  goal: "lose",
  daily_deficit: 450,
  estimated_bf_pct: 21,
  target_bf_pct: 18,
  protein_g_per_kg: 2.1,
  fat_g_per_kg: 0.8,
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

// The menu covers the screen, so a page is two steps away: the menu, and then its name.
export const screens = [
  { name: "01-today", shows: ["856 left", "Dinner is next, about 642", "Protein"], pages: 5 },
  { name: "02-menu", tab: "menu", shows: ["Foods", "Settings"] },
  { name: "03-foods", tab: "Foods", shows: ["Food library", "Which meal"] },
  { name: "04-foods-found", type: "chicken", shows: ["Chicken breast, cooked"] },
  { name: "05-food-chosen", tab: "Chicken breast, cooked", shows: ["Show the other foods"], pages: 2 },
  { name: "06-menu-again", tab: "menu", shows: ["Today", "Settings"] },
  { name: "07-settings", tab: "Settings", shows: ["Height", "Your data"], pages: 2 },
  { name: "08-settings-body", tab: "Body comp", shows: ["Body fat"] },
  // What Back shows is written down and not asked for, so a run can tell what an upgrade changed.
  { name: "09-back-from-settings", back: true, shows: [] },
  { name: "10-onboard", link: "onboard", shows: ["Set Up Your Profile"], pages: 2 },
  { name: "11-back-from-onboard", back: true, shows: [] },
];

export const failing = { name: "12-no-answer", shows: ["The day did not load", "HTTP 500", "Retry"] };
