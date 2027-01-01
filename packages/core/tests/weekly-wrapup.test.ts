import { expect, it } from "vitest";
import { wrapupTakeaway } from "../src/weekly-wrapup";

it("begins every part of the weekly sentence with a capital letter", () => {
  const week = {
    weekStart: "2026-04-08", weekEnd: "2026-04-14", daysTotal: 7, daysClosed: 7, adherencePct: 71, avgKcal: 2000,
    avgProteinG: 135, avgProteinGPerKg: 1.8, trainingDays: 5, weightDeltaKg: -0.4, grade: "C" as const,
  };
  expect(wrapupTakeaway(week)).toBe("Mixed week. Protein averaged 1.8 g/kg. 5 training days. Weight down 0.4 kg.");
});
