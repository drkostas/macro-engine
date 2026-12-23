/**
 * The meals a person ate recently, so a meal they have eaten before is one tap away.
 *
 * A meal is the set of foods in it, not their exact grams: portions move a little from day to day,
 * and "chicken, rice and broccoli" eaten five times with five slightly different weights is one meal
 * eaten five times. The latest time it was eaten is the one offered, with its own portions and
 * macros, and the id of that row so a caller can copy it as it was.
 *
 * The window ends on the day the caller passes, never on the server's clock, and a meal on a later
 * date (a plan for tomorrow) or one marked planned is a plan, not something that was eaten.
 */

/** A meal_log row as this module reads it. Numbers may arrive as text from a database driver. */
export interface LoggedMeal {
  id?: number | string | null;
  /** The calendar day of the meal. Text is read as its first ten characters; a Date in the process's own zone. */
  date: string | Date;
  meal_slot: string | null;
  items: unknown;
  calories?: number | string | null;
  protein?: number | string | null;
  carbs?: number | string | null;
  fat?: number | string | null;
  fiber?: number | string | null;
  logged_at?: string | Date | null;
  planned?: boolean | null;
  preset_meal_id?: string | null;
  portion_multiplier?: number | string | null;
}

/** One item of a meal as the log stores it: a catalog ingredient, or a named food with no catalog row. */
export interface RecentMealItem {
  ingredient_id?: string | null;
  name?: string | null;
  grams?: number | null;
  [key: string]: unknown;
}

export interface RecentMeal {
  /** The meal's identity: its foods, sorted. Stable across portions. */
  key: string;
  slot: string;
  /** The id of the latest row that was this meal, for copying it as it was. */
  lastId: number | string | null;
  /** The calendar day it was last eaten (YYYY-MM-DD). */
  lastDate: string;
  /** Times it was eaten inside the window. */
  count: number;
  items: RecentMealItem[];
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  presetMealId: string | null;
  portionMultiplier: number;
}

/** How far back a recent meal reaches by default, in days before the given day. */
export const RECENT_MEAL_DAYS = 14;
/** How many recent meals a slot offers by default. */
export const RECENT_MEAL_LIMIT = 5;

export interface RecentMealOptions {
  /** The person's own calendar day (YYYY-MM-DD). Meals after it are plans and are left out. */
  today: string;
  /** Only this slot. Omitted, every slot counts and a meal keeps the slot it was last eaten in. */
  slot?: string | null;
  /** Days before `today` that still count (default RECENT_MEAL_DAYS). */
  days?: number;
  /** At most this many meals (default RECENT_MEAL_LIMIT). */
  limit?: number;
}

function day(d: string | Date): string {
  if (d instanceof Date) {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }
  return String(d).slice(0, 10);
}

/** The day `days` before a YYYY-MM-DD day, as YYYY-MM-DD (calendar arithmetic, no zone involved). */
function daysBefore(today: string, days: number): string {
  const t = Date.UTC(Number(today.slice(0, 4)), Number(today.slice(5, 7)) - 1, Number(today.slice(8, 10)));
  return new Date(t - days * 86_400_000).toISOString().slice(0, 10);
}

function num(v: unknown): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

function stamp(v: string | Date | null | undefined): string {
  if (v instanceof Date) return v.toISOString();
  return v ? String(v) : "";
}

/** The name an item is known by in a meal's identity: its catalog id, or its own name in lower case. */
function itemIdentity(item: unknown): string | null {
  if (!item || typeof item !== "object") return null;
  const it = item as RecentMealItem;
  if (it.ingredient_id && !String(it.ingredient_id).startsWith("custom_")) return String(it.ingredient_id);
  const name = (it.name ?? "").toString().trim().toLowerCase().replace(/\s+/g, " ");
  if (name) return `name:${name}`;
  return it.ingredient_id ? String(it.ingredient_id) : null;
}

/**
 * The item list of a meal row. The log keeps it either as a bare list or, for a meal copied from a
 * preset, as an object with the list under `items`; anything else has no items.
 */
export function mealItems(items: unknown): RecentMealItem[] {
  if (Array.isArray(items)) return items as RecentMealItem[];
  if (items && typeof items === "object" && Array.isArray((items as { items?: unknown }).items)) {
    return (items as { items: RecentMealItem[] }).items;
  }
  return [];
}

/**
 * A meal's identity from its items: the foods in it, sorted and joined. Null when it has no items,
 * because a meal with nothing in it cannot be eaten again. A quick-add item has a generated id
 * (`custom_<time>`), so it is known by its name instead, or every quick add would be a new meal.
 */
export function mealKey(items: unknown): string | null {
  const list = mealItems(items);
  if (list.length === 0) return null;
  const ids: string[] = [];
  for (const item of list) {
    const id = itemIdentity(item);
    if (id) ids.push(id);
  }
  if (ids.length === 0) return null;
  return [...new Set(ids)].sort().join("|");
}

/**
 * A logged meal's identity: its preset when it was logged from one (a preset row may carry no items
 * of its own, and its portion multiplier does not make it another meal), otherwise its foods.
 */
export function rowKey(m: Pick<LoggedMeal, "items" | "preset_meal_id">): string | null {
  if (m.preset_meal_id) return `preset:${m.preset_meal_id}`;
  return mealKey(m.items);
}

interface Group {
  key: string;
  count: number;
  latest: LoggedMeal;
  latestDay: string;
  latestStamp: string;
}

const later = (aDay: string, aStamp: string, bDay: string, bStamp: string): boolean =>
  aDay > bDay || (aDay === bDay && aStamp > bStamp);

function toRecent(g: Group): RecentMeal {
  const m = g.latest;
  const mult = num(m.portion_multiplier);
  return {
    key: g.key,
    slot: String(m.meal_slot ?? ""),
    lastId: m.id ?? null,
    lastDate: g.latestDay,
    count: g.count,
    items: mealItems(m.items).map((i) => ({ ...i })),
    calories: Math.round(num(m.calories)),
    protein: Math.round(num(m.protein)),
    carbs: Math.round(num(m.carbs)),
    fat: Math.round(num(m.fat)),
    fiber: Math.round(num(m.fiber)),
    presetMealId: m.preset_meal_id ?? null,
    portionMultiplier: mult > 0 ? mult : 1,
  };
}

function rank(groups: Iterable<Group>, limit: number): RecentMeal[] {
  return [...groups]
    .sort(
      (a, b) =>
        b.count - a.count ||
        b.latestDay.localeCompare(a.latestDay) ||
        b.latestStamp.localeCompare(a.latestStamp) ||
        a.key.localeCompare(b.key),
    )
    .slice(0, Math.max(0, limit))
    .map(toRecent);
}

function collect(rows: readonly LoggedMeal[], opts: RecentMealOptions, perSlot: boolean): Map<string, Map<string, Group>> {
  const from = daysBefore(opts.today, opts.days ?? RECENT_MEAL_DAYS);
  const out = new Map<string, Map<string, Group>>();
  for (const m of rows) {
    if (m.planned) continue;
    const d = day(m.date);
    if (d > opts.today || d < from) continue;
    const slot = String(m.meal_slot ?? "");
    if (opts.slot && slot !== opts.slot) continue;
    const key = rowKey(m);
    if (!key) continue;
    const bucket = perSlot ? slot : "";
    if (!out.has(bucket)) out.set(bucket, new Map());
    const groups = out.get(bucket)!;
    const s = stamp(m.logged_at);
    const g = groups.get(key);
    if (!g) groups.set(key, { key, count: 1, latest: m, latestDay: d, latestStamp: s });
    else {
      g.count += 1;
      if (later(d, s, g.latestDay, g.latestStamp)) {
        g.latest = m;
        g.latestDay = d;
        g.latestStamp = s;
      }
    }
  }
  return out;
}

/**
 * The meals eaten in the window, the most often eaten first and then the most recent, at most
 * `limit` of them. Each carries the items, macros and row id of the latest time it was eaten.
 */
export function recentMeals(rows: readonly LoggedMeal[], opts: RecentMealOptions): RecentMeal[] {
  const groups = collect(rows, opts, false).get("");
  return groups ? rank(groups.values(), opts.limit ?? RECENT_MEAL_LIMIT) : [];
}

/** The same ranking done once per slot, for a day view that shows every slot's recent meals. */
export function recentMealsBySlot(rows: readonly LoggedMeal[], opts: Omit<RecentMealOptions, "slot">): Record<string, RecentMeal[]> {
  const out: Record<string, RecentMeal[]> = {};
  for (const [slot, groups] of collect(rows, opts, true)) {
    out[slot] = rank(groups.values(), opts.limit ?? RECENT_MEAL_LIMIT);
  }
  return out;
}
