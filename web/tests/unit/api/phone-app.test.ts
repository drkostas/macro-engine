import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

/**
 * The phone app has types of its own for what these routes send, and its pictures show example data made
 * after those types. When the two differ, every check of the app stays green and a real phone shows a
 * gap (#379). So every name in the example data has to be in what the server really sends.
 */
type Row = Record<string, unknown>;
const meal = (meal_slot: string) => ({ id: 1, meal_slot, calories: 538, protein: 41, carbs: 52, fat: 18, fiber: 7, source: "macro_engine", items: [{ name: "Oats", grams: 70 }], logged_at: "2026-07-16T08:00:00Z" });
const TABLES: Array<[string, ...Row[]]> = [
  ["(planned IS NULL OR planned = false)", meal("breakfast"), meal("lunch")],
  ["FROM nutrition_profile", { id: 1, weight_kg: 78, height_cm: 180, age: 34, sex: "female", goal: "lose", activity_level: "active", daily_deficit: 450, protein_g_per_kg: 2.1, fat_g_per_kg: 0.8, estimated_bf_pct: 21, target_bf_pct: 18, step_goal: 10000, tdee_estimate: 2600 }],
  ["DATE_TRUNC('week', date)::date AS week_start,\n        COUNT(*) FILTER", { week_start: "2026-07-13", days_closed: 4, avg_calories: 2087, avg_target: 2140, avg_actual_deficit: 396, avg_goal_deficit: 450, days_hit_deficit: 3, training_days: 2 }],
  ["AVG(weight_kg) AS avg_weight", { week_start: "2026-07-13", avg_weight: 78, weigh_ins: 5 }],
  ["FROM analytics_weight_trend", { date: "2026-07-16", weight_kg: 78, avg_7d: 78.3 }],
  ["FROM weight_log", { weight_grams: 78_000, kg: 78 }],
  ["bmr_kilocalories > 1500", { bmr_kilocalories: 1720 }],
  ["FROM usda_foods", { id: 1, name: "Chicken breast, cooked", brand: null, calories: 165, protein: 31, carbs: 0, fat: 3.6, fiber: 0, serving_size_g: 100, serving_description: "100 g", data_type: "foundation" }],
];
vi.mock("@/lib/db", () => ({
  getDb: () => async (parts: TemplateStringsArray) => {
    const row = TABLES.find(([words]) => parts.join("?").includes(words));
    return row ? row.slice(1) : [];
  },
}));

import { GET as food } from "@/app/api/food/search/route";
import { GET as plan } from "@/app/api/nutrition/plan/route";
import { GET as profile } from "@/app/api/nutrition/profile/route";
import { GET as weekly } from "@/app/api/nutrition/weekly-summary/route";
import { GET as weight } from "@/app/api/nutrition/weight-trend/route";
import { GET as wrapup } from "@/app/api/nutrition/wrapup/route";

/** Every name in an answer with the way to it. The elements of a list count together. */
function names(value: unknown, way = ""): string[] {
  if (Array.isArray(value)) return [...new Set(value.flatMap((v) => names(v, `${way}[]`)))];
  if (value && typeof value === "object") return Object.entries(value).flatMap(([key, v]) => [`${way}.${key}`, ...names(v, `${way}.${key}`)]);
  return [];
}

// Read by its path, so the type check of web/ does not follow it into the app and its packages.
const { answers } = await import(path.resolve(__dirname, "../../../../universal/scripts/pictures-data.ts"));
const ask = (route: string) => new NextRequest(`http://localhost${route}`);
const routes: Record<string, () => Promise<Response>> = {
  "/api/nutrition/plan": () => plan(ask("/api/nutrition/plan?date=2026-07-16")),
  "/api/nutrition/wrapup": () => wrapup(ask("/api/nutrition/wrapup?end=2026-07-16")),
  "/api/nutrition/weekly-summary": () => weekly(ask("/api/nutrition/weekly-summary?weeks=12")),
  "/api/nutrition/weight-trend": () => weight(ask("/api/nutrition/weight-trend?days=30")),
  "/api/nutrition/profile": () => profile(),
  "/api/food/search": () => food(ask("/api/food/search?q=chicken")),
};

describe("the example data of the phone app", () => {
  it.each(Object.keys(routes))("has only names that %s sends", async (route) => {
    const res = await routes[route]();
    expect(res.status).toBe(200);
    const sent = new Set(names(await res.json()));
    expect(names(answers[route]).filter((name) => !sent.has(name))).toEqual([]);
  });

  it("covers every route the app reads", () => {
    expect(Object.keys(answers).sort()).toEqual(Object.keys(routes).sort());
  });
});
