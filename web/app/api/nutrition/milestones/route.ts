import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { MILESTONES, type Stats } from "@/lib/milestones";
import { computeStreak, largestWeightDropKg, loggedDays, weighIns } from "@/lib/streak";

/**
 * GET /api/nutrition/milestones
 *
 * Computes live stats, evaluates MILESTONES, persists newly-achieved ones in
 * user_milestones, and returns:
 *   { all: Array<{ id, label, achieved, achieved_at }>, newlyAchieved: string[] }
 */
export async function GET() {
  const sql = getDb();

  const { streak } = computeStreak(await loggedDays(sql));

  const mealRows = (await sql`SELECT COUNT(*)::int AS c FROM meal_log`) as Array<{ c: number }>;
  const dayRows = (await sql`SELECT COUNT(*)::int AS c FROM nutrition_day WHERE status = 'closed'`) as Array<{ c: number }>;
  // The largest drop from one weigh-in to a later one. The highest weight minus the lowest one, in
  // any order, called a gain from 70 kg to 75 kg "5 kg lost".
  const readings = await weighIns(sql, "1900-01-01", "9999-12-31");
  const kgLost = largestWeightDropKg(readings.map((w) => ({ date: w.date, kg: w.weightKg })));

  const stats: Stats = {
    streak,
    totalMealsLogged: mealRows[0]?.c ?? 0,
    daysClosed: dayRows[0]?.c ?? 0,
    kgLost,
  };

  const achieved = MILESTONES.filter((m) => m.test(stats));
  const existing = (await sql`
    SELECT milestone_id, achieved_at FROM user_milestones
  `) as Array<{ milestone_id: string; achieved_at: string | Date }>;
  const existingIds = new Set(existing.map((r) => r.milestone_id));

  const newlyAchieved: string[] = [];
  for (const m of achieved) {
    if (!existingIds.has(m.id)) {
      await sql`
        INSERT INTO user_milestones (milestone_id)
        VALUES (${m.id})
        ON CONFLICT (milestone_id) DO NOTHING
      `;
      newlyAchieved.push(m.id);
    }
  }

  const byId = new Map(existing.map((r) => [r.milestone_id, r.achieved_at]));
  const all = MILESTONES.map((m) => ({
    id: m.id,
    label: m.label,
    achieved: achieved.some((a) => a.id === m.id),
    achieved_at: byId.get(m.id) ?? (newlyAchieved.includes(m.id) ? new Date().toISOString() : null),
  }));

  return NextResponse.json({ all, newlyAchieved, stats });
}
