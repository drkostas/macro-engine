import { describe, it, expect, vi } from "vitest";

// A date column as postgres.js gives it, and as the HTTPS gateway gives it.
const days = { driver: [new Date("2026-04-14T00:00:00Z"), new Date("2026-04-15T00:00:00Z"), new Date("2026-04-16T00:00:00Z")], gateway: ["2026-04-14", "2026-04-15T00:00:00.000Z", "2026-04-16"] };
let given: (string | Date)[] = [];

vi.mock("@/lib/db", () => ({
  getDb: () => (strings: TemplateStringsArray) => {
    const query = strings.join("?");
    if (query.includes("FROM analytics_weight_trend")) return Promise.resolve(given.map((date, i) => ({ date, weight_kg: 75 - i / 10, avg_7d: 75 })));
    if (query.includes("FROM nutrition_profile")) return Promise.resolve([{ weight_kg: 75, estimated_bf_pct: 20, target_bf_pct: 15, target_date: given[2], daily_deficit: 400 }]);
    return Promise.resolve([{ kg: 74.8 }]);
  },
}));

import { GET } from "@/app/api/nutrition/weight-trend/route";
import { NextRequest } from "next/server";

describe("GET /api/nutrition/weight-trend", () => {
  // 14 and 16 April 2026 are a Tuesday and a Thursday. Cut at the letter T, their names left nothing.
  it.each(["driver", "gateway"] as const)("gives every day as YYYY-MM-DD from the %s", async (from) => {
    given = days[from];
    const body = await (await GET(new NextRequest("http://localhost/api/nutrition/weight-trend"))).json();
    expect(body.trend.map((t: { date: string }) => t.date)).toEqual(["2026-04-14", "2026-04-15", "2026-04-16"]);
    expect(body.goal.targetDate).toBe("2026-04-16");
  });
});
