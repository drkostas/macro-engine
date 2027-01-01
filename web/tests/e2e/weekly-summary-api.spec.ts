import { test, expect } from "@playwright/test";
import { BASE_URL } from "./base-url";

const inDays = (n: number) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);

test("a week that has not begun is not in the weekly summary", async ({ request: req }) => {
  // A meal planned or skipped on a later day writes the row of that day.
  const skip = () => req.post(`${BASE_URL}/api/nutrition/skip-slot`, { data: { date: inDays(14), slot: "dinner" } });
  expect((await skip()).ok()).toBe(true);
  const res = await req.get(`${BASE_URL}/api/nutrition/weekly-summary?weeks=4`);
  expect(res.ok()).toBe(true);
  const weeks: string[] = (await res.json()).weeks.map((w: { week: string }) => w.week);
  expect(weeks.filter((w) => w > inDays(1))).toEqual([]);
  // A second call takes the mark away again.
  await skip();
});
