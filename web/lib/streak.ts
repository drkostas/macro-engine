// The rules come from the macro-engine-core barrel (Turbopack-safe; no subpath). The reading is here.
import { type ClosedDay, type WeighIn, computeStreak, flagOutliers, largestWeightDropKg } from "macro-engine-core";
import type { getDb } from "@/lib/db";

export { type ClosedDay, computeStreak, largestWeightDropKg };

type Sql = ReturnType<typeof getDb>;

/**
 * The days that count for the streak, newest first. A day that was closed with nothing logged has
 * 0 calories. Nobody knows what was eaten on it, so it ends a streak and never makes one longer.
 */
export async function loggedDays(sql: Sql): Promise<ClosedDay[]> {
  return (await sql`
    SELECT date::text AS date, tdee_used, actual_calories, deficit_used
    FROM nutrition_day
    WHERE status = 'closed'
      AND actual_calories > 0
      AND tdee_used IS NOT NULL
      AND deficit_used IS NOT NULL
    ORDER BY date DESC
  `) as ClosedDay[];
}

/** The dated weigh-ins, oldest first, without the ones that are typing mistakes. */
export async function weighIns(sql: Sql, from: string, to: string): Promise<WeighIn[]> {
  const rows = (await sql`
    SELECT date::text AS date, weight_grams FROM weight_log
    WHERE date >= ${from}::date AND date <= ${to}::date AND weight_grams > 0
    ORDER BY date
  `) as Array<{ date: string; weight_grams: number }>;
  return flagOutliers(rows.map((r) => ({ date: r.date, weightKg: Number(r.weight_grams) / 1000 }))).kept;
}
