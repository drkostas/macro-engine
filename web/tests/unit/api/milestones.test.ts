import { beforeEach, describe, expect, it, vi } from "vitest";

let answer: (query: string) => unknown[] = () => [];
const asked: { query: string; values: unknown[] }[] = [];

vi.mock("@/lib/db", () => ({
  getDb: () => (strings: TemplateStringsArray, ...values: unknown[]) => {
    const query = strings.join("?");
    asked.push({ query, values });
    return Promise.resolve(answer(query));
  },
}));

import { GET } from "@/app/api/nutrition/milestones/route";

const weights = (kg: number[]) => kg.map((k, i) => ({ date: `2026-04-${String(1 + i * 5).padStart(2, "0")}`, weight_grams: k * 1000 }));

async function achieved(kg: number[]): Promise<string[]> {
  answer = (query) => {
    if (query.includes("FROM weight_log")) return weights(kg);
    if (query.includes("COUNT(*)")) return [{ c: 0 }];
    return [];
  };
  const body = await (await GET()).json();
  return body.newlyAchieved as string[];
}

describe("GET /api/nutrition/milestones", () => {
  beforeEach(() => {
    asked.length = 0;
  });

  it("calls a gain no loss", async () => {
    expect(await achieved([70, 72, 74, 75.5])).not.toContain("lost_1kg");
  });

  it("counts the drop from one weigh-in to a later one", async () => {
    const got = await achieved([80, 79, 77.5, 76, 74.8]);
    expect(got).toContain("lost_1kg");
    expect(got).toContain("lost_5kg");
  });

  it("does not take a typing mistake for a loss", async () => {
    expect(await achieved([80, 80.1, 8, 80, 80.2])).not.toContain("lost_1kg");
  });
});
