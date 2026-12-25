import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { computeStreak, loggedDays } from "@/lib/streak";

/**
 * GET /api/nutrition/streak
 * Walks the closed days backward from the newest one. A day hits when
 * (tdee_used - actual_calories) >= deficit_used - 100.
 *
 * Returns: { streak: number, longest: number }
 */
export async function GET() {
  const { streak, longest } = computeStreak(await loggedDays(getDb()));
  return NextResponse.json({ streak, longest });
}
