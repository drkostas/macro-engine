import { useCallback, useEffect, useRef, useState } from "react";

/** The macro-engine server the app reads. EXPO_PUBLIC_API_URL names it for a phone. */
export const API_BASE = process.env.EXPO_PUBLIC_API_URL ?? "http://localhost:3457";

/** Personal API token for prod (the deployed API gates /api/* behind a session;
    the token bypasses that for this native client). Empty in local dev. */
const API_TOKEN = process.env.EXPO_PUBLIC_API_TOKEN;
const AUTH_HEADERS: Record<string, string> = API_TOKEN ? { Authorization: `Bearer ${API_TOKEN}` } : {};

export interface MacroSet {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
}

export interface SlotBudget extends MacroSet {
  slot: string;
}

export interface Meal {
  id: number;
  calories: number;
  protein: number;
  /** Its foods with their grams, in one line. */
  food_name: string;
}

export interface Plan {
  date: string;
  weightKg: number;
  targets: MacroSet;
  context: {
    band: string;
    tier: string;
    mode: string;
    refeed?: { detected: boolean; suggestedTargets: { kcal: number; proteinG: number; carbsG: number; fatG: number } | null };
  };
  eaten: MacroSet;
  remaining: MacroSet;
  tdee: { bmr: number; stepCalories: number; runCalories: number; gymCalories: number; deficit: number; total: number; targetCalories: number };
  slotBudgets: SlotBudget[];
  mealsBySlot: Record<string, Meal[]>;
  plannedBySlot: Record<string, Meal[]>;
  skippedSlots: string[];
  trainingDayType: string;
  dayStatus: string;
  runEnabled: boolean;
  selectedWorkouts: string[];
  expectedSteps: number | null;
}

export interface FoodResult {
  id: number;
  name: string;
  brand: string | null;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  serving_description: string;
  /** What one portion weighs, when the food has one. */
  serving_size_g?: number | null;
  /** A food of the USDA and one of somebody's own can have the same id. */
  db_source?: "usda" | "custom";
}

/** Debounced food search against the macro-engine API. */
export function useFoodSearch(query: string) {
  const [results, setResults] = useState<FoodResult[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [reload, setReload] = useState(0);
  // Loading is derived from the request key (the query plus the reload counter) and the last
  // settled key, so the effect only ever completes a request; no setState at its start.
  const q = query.trim();
  const active = q.length >= 2;
  const key = `${q}|${reload}`;
  const [settled, setSettled] = useState<string | null>(null);
  const loading = active && settled !== key;
  useEffect(() => {
    if (!active) return;
    let alive = true;
    const t = setTimeout(() => {
      fetch(`${API_BASE}/api/food/search?q=${encodeURIComponent(q)}`, { headers: AUTH_HEADERS })
        .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
        .then((d) => alive && (setResults(d.results ?? []), setError(null)))
        .catch((e) => alive && (setResults([]), setError(String(e.message ?? e))))
        .finally(() => alive && setSettled(key));
    }, 250);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [active, key, q]);
  return { results: active ? results : [], error: active ? error : null, loading, refetch: () => setReload((n) => n + 1) };
}

/** Sends a change. It answers with null when the server refused it or gave no answer. */
async function send(way: string, body: unknown, method = "POST"): Promise<Response | null> {
  try {
    const res = await fetch(`${API_BASE}${way}`, {
      method,
      headers: { "Content-Type": "application/json", ...AUTH_HEADERS },
      body: JSON.stringify(body),
    });
    return res.ok ? res : null;
  } catch {
    return null;
  }
}

/** Reads one answer of the server, and reads it again on `refetch`. What came before stays until then. */
function useAnswer<T>(way: string) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  /** The server answered, and nobody has written a profile yet. */
  const [missing, setMissing] = useState(false);
  const [reload, setReload] = useState(0);
  // Loading is derived from the request key and the last settled key, so the effect only ever
  // completes a request; no setState at its start.
  const key = `${way}|${reload}`;
  const [settled, setSettled] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    fetch(`${API_BASE}${way}`, { headers: AUTH_HEADERS })
      .then(async (r) => {
        if (r.ok) return r.json();
        // Only the server's own words say that there is no profile. Another 404 is a wrong address.
        const said = await r.json().catch(() => null);
        if (alive) setMissing(r.status === 404 && typeof said?.error === "string");
        throw new Error(`HTTP ${r.status}`);
      })
      .then((d: T) => alive && (setData(d), setError(null), setMissing(false)))
      .catch((e) => alive && (setData(null), setError(String(e.message ?? e))))
      .finally(() => alive && setSettled(key));
    return () => {
      alive = false;
    };
  }, [way, key]);
  const refetch = useCallback(() => setReload((n) => n + 1), []);
  return { data, error, missing, loading: settled !== key, refetch };
}

export interface OnboardProfile {
  weight_kg: number;
  height_cm: number;
  age: number;
  sex: string;
  goal: string;
  daily_deficit: number;
  estimated_bf_pct?: number;
  target_bf_pct?: number;
  tdee_estimate?: number;
  estimated_ffm_kg?: number;
  step_goal: number;
  activity_level: string;
}

/** Create the nutrition profile from onboarding. */
export async function saveOnboard(p: OnboardProfile): Promise<boolean> {
  return (await send("/api/nutrition/onboard", p)) !== null;
}

/** Update a single profile field (PATCH takes the field directly). */
export async function updateProfile(key: string, value: string | number): Promise<boolean> {
  return (await send("/api/nutrition/profile", { [key]: value }, "PATCH")) !== null;
}

/** Load the current profile (GET wraps it in { profile }). */
export function useProfile() {
  const { data, ...rest } = useAnswer<{ profile: Record<string, unknown> }>("/api/nutrition/profile");
  return { profile: data?.profile ?? null, ...rest };
}

/** Log a food to a meal slot. Returns true on success. */
export async function logMeal(
  date: string,
  slot: string,
  food: FoodResult,
  grams = 100,
): Promise<boolean> {
  const f = grams / 100;
  return logItem(date, slot, {
    name: food.name,
    grams,
    calories: food.calories * f,
    protein: food.protein * f,
    carbs: food.carbs * f,
    fat: food.fat * f,
    fiber: food.fiber * f,
  });
}

/** Log one food as it is. A food that somebody wrote down has no grams. */
export async function logItem(date: string, slot: string, item: Omit<MacroSet, "fiber"> & { name: string; grams: number | null; fiber?: number }): Promise<boolean> {
  return (await send("/api/nutrition/log-meal", { date, meal_slot: slot, source: "macro_engine", items: [item] })) !== null;
}

/** Skip a meal of a day. The same call takes a skipped one back. */
export async function skipSlot(date: string, slot: string): Promise<boolean> {
  return (await send("/api/nutrition/skip-slot", { date, slot })) !== null;
}

/** Say whether there is a run and how many steps come. The server wants the workouts of the day with it. */
export async function selectActivity(date: string, run: boolean, workouts: string[], steps: number | null): Promise<boolean> {
  return (await send("/api/nutrition/activity-select", { date, run_enabled: run, selected_workouts: workouts, expected_steps: steps })) !== null;
}

/** Fetch the day plan from the macro-engine API. */
export const usePlan = (date: string) => useAnswer<Plan>(`/api/nutrition/plan?date=${date}`);

export interface Wrapup {
  /** Null before the first day of somebody. */
  weekStart: string | null;
  weekEnd: string | null;
  daysTotal: number;
  daysClosed: number;
  adherencePct: number;
  avgKcal: number;
  avgProteinG: number;
  avgProteinGPerKg: number;
  trainingDays: number;
  weightDeltaKg: number | null;
  grade: string;
}

/** Weekly wrap-up summary (adherence grade + averages) ending on `end`. */
export function useWrapup(end: string) {
  const [data, setData] = useState<{ wrapup: Wrapup; takeaway: string } | null>(null);
  const [reload, setReload] = useState(0);
  useEffect(() => {
    let alive = true;
    fetch(`${API_BASE}/api/nutrition/wrapup?end=${end}`, { headers: AUTH_HEADERS })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((d) => alive && setData(d))
      .catch(() => {});
    return () => { alive = false; };
  }, [end, reload]);
  return { data, refetch: () => setReload((n) => n + 1) };
}

/** Close (finalize) a day. Returns the resulting status ("closed" | "already_closed"). */
export async function closeDay(date: string): Promise<string | null> {
  const res = await send("/api/nutrition/close-day", { date });
  if (!res) return null;
  const d = (await res.json()) as { status?: string };
  return d.status ?? null;
}

/** Open a closed day again. */
export async function reopenDay(date: string): Promise<boolean> {
  return (await send("/api/nutrition/reopen-day", { date })) !== null;
}

/**
 * Pull-to-refresh helper: wraps one or more refetch callbacks in a spinner-
 * friendly `refreshing` flag (drops after a short beat so the control settles).
 */
export function usePullRefresh(...refetchers: (() => void)[]) {
  const [refreshing, setRefreshing] = useState(false);
  // The rest parameter is a new array every render; the callback reads the latest one through
  // a ref (written after render) so its own identity stays stable.
  const latest = useRef(refetchers);
  useEffect(() => {
    latest.current = refetchers;
  });
  const onRefresh = useCallback(() => {
    setRefreshing(true);
    latest.current.forEach((r) => r());
    setTimeout(() => setRefreshing(false), 900);
  }, []);
  return { refreshing, onRefresh };
}

export interface WeekSummary {
  week: string;
  avgCalories: number;
  avgTarget: number;
  adherencePct: number;
  daysClosed: number;
  /** kcal a day, over the closed days of the week. */
  avgActualDeficit: number;
  avgGoalDeficit: number;
  avgWeight: number | null;
}

/** Weekly rollups (avg calories / adherence per week), oldest→newest for charting. */
export function useWeeklySummary(weeks = 12): { data: WeekSummary[]; refetch: () => void } {
  const [data, setData] = useState<WeekSummary[]>([]);
  const [reload, setReload] = useState(0);
  useEffect(() => {
    let alive = true;
    fetch(`${API_BASE}/api/nutrition/weekly-summary?weeks=${weeks}`, { headers: AUTH_HEADERS })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((d) => alive && setData([...(d.weeks ?? [])].reverse())) // API returns DESC
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [weeks, reload]);
  return { data, refetch: () => setReload((n) => n + 1) };
}

export interface WeightPoint {
  date: string;
  weight: number;
  avg7d: number;
  bfPct: number | null;
}

/** Daily weight + 7d-average trend, oldest→newest, for a sparkline. */
export function useWeightTrend(days = 30): { data: WeightPoint[]; refetch: () => void } {
  const [data, setData] = useState<WeightPoint[]>([]);
  const [reload, setReload] = useState(0);
  useEffect(() => {
    let alive = true;
    fetch(`${API_BASE}/api/nutrition/weight-trend?days=${days}`, { headers: AUTH_HEADERS })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((d) => {
        if (!alive) return;
        const t: WeightPoint[] = [...(d.trend ?? [])].sort((a, b) => a.date.localeCompare(b.date));
        setData(t);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [days, reload]);
  return { data, refetch: () => setReload((n) => n + 1) };
}
