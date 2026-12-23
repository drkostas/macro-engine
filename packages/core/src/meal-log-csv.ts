/**
 * The meal log as CSV, for a person to keep or hand to a dietitian. One row per logged meal, newest
 * first as given, with the ingredients in one column as "name (grams g)". The date is a calendar day:
 * pass it as text (`date::text` in SQL); a Date is read in the process's own zone, which is where a
 * Postgres driver puts a DATE, so it never moves to the day before.
 */

export interface MealLogRow {
  date: string | Date;
  meal_slot: string | null;
  source?: string | null;
  calories: number | string | null;
  protein: number | string | null;
  carbs: number | string | null;
  fat: number | string | null;
  fiber?: number | string | null;
  notes?: string | null;
  weigh_method?: string | null;
  logged_at?: string | Date | null;
  items?: unknown;
}

export const MEAL_LOG_CSV_COLUMNS = [
  "date", "meal_slot", "source", "calories", "protein", "carbs", "fat", "fiber", "notes", "weigh_method", "logged_at", "ingredients",
] as const;

/** One CSV cell: empty for null, quoted when it holds a comma, a quote or a line break. */
export function csvCell(v: unknown): string {
  if (v === null || v === undefined) return "";
  const s = String(v);
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function day(d: string | Date): string {
  if (d instanceof Date) {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }
  return String(d).slice(0, 10);
}

function amount(v: number | string | null | undefined): string {
  if (v === null || v === undefined || v === "") return "";
  const n = Number(v);
  return Number.isFinite(n) ? String(Math.round(n * 10) / 10) : "";
}

/** "name (120 g); other (30 g)" from a meal's items; an item without a name uses its ingredient id. */
export function ingredientsText(items: unknown): string {
  if (!Array.isArray(items)) return "";
  return items
    .map((i) => {
      const it = (i ?? {}) as Record<string, unknown>;
      const name = String(it.name ?? it.ingredient_id ?? "?");
      const g = Number(it.grams);
      return Number.isFinite(g) ? `${name} (${Math.round(g * 10) / 10} g)` : name;
    })
    .join("; ");
}

/** The rows as CSV text with a header line, lines ending in CRLF as RFC 4180 has it. */
export function mealLogCsv(rows: readonly MealLogRow[]): string {
  const lines = [MEAL_LOG_CSV_COLUMNS.join(",")];
  for (const m of rows) {
    const at = m.logged_at instanceof Date ? m.logged_at.toISOString() : (m.logged_at ?? null);
    lines.push(
      [
        day(m.date),
        csvCell(m.meal_slot),
        csvCell(m.source ?? null),
        amount(m.calories),
        amount(m.protein),
        amount(m.carbs),
        amount(m.fat),
        amount(m.fiber),
        csvCell(m.notes ?? null),
        csvCell(m.weigh_method ?? null),
        csvCell(at),
        csvCell(ingredientsText(m.items)),
      ].join(","),
    );
  }
  return lines.join("\r\n") + "\r\n";
}
