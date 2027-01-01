import { describe, expect, it } from "vitest";
import { dayLayers, leftWords, nextSlot, type DayFacts } from "@/lib/look/day";

const day = (facts: Partial<DayFacts> = {}): DayFacts => ({
  slots: ["breakfast", "lunch", "dinner", "pre_sleep"],
  eaten: {},
  budgets: { breakfast: 500, lunch: 700, dinner: 600, pre_sleep: 200 },
  skipped: [],
  closed: false,
  ...facts,
});
const short = (facts: Partial<DayFacts>) => dayLayers(day(facts)).map((l) => `${l.slot} ${l.kcal} ${l.state}`);

describe("the layers of a day", () => {
  it("are all still to come when nothing was eaten, and the first one is next", () => {
    expect(short({})).toEqual(["breakfast 500 next", "lunch 700 later", "dinner 600 later", "pre_sleep 200 later"]);
  });

  it("are filled for what was eaten, with what was eaten in it", () => {
    expect(short({ eaten: { breakfast: 612.4, lunch: 688 } })).toEqual([
      "breakfast 612 eaten", "lunch 688 eaten", "dinner 600 next", "pre_sleep 200 later",
    ]);
  });

  it("have no next one when everything was eaten", () => {
    const all = day({ eaten: { breakfast: 500, lunch: 700, dinner: 600, pre_sleep: 200 } });
    expect(nextSlot(all)).toBeNull();
    expect(dayLayers(all).every((l) => l.state === "eaten")).toBe(true);
  });

  it("go on after a meal that was left out of the order", () => {
    expect(nextSlot(day({ eaten: { lunch: 700 } }))).toBe("breakfast");
  });

  it("leave out a skipped meal", () => {
    expect(short({ skipped: ["breakfast"] })).toEqual(["lunch 700 next", "dinner 600 later", "pre_sleep 200 later"]);
  });

  it("show a skipped meal that was eaten after all", () => {
    expect(short({ skipped: ["breakfast"], eaten: { breakfast: 300 } })[0]).toBe("breakfast 300 eaten");
  });

  it("are only the eaten ones on a closed day", () => {
    expect(short({ closed: true, eaten: { lunch: 900 } })).toEqual(["lunch 900 eaten"]);
    expect(short({ closed: true })).toEqual([]);
  });

  it("take a planned meal before the budget, and a meal that is being made before both", () => {
    expect(short({ planned: { breakfast: 430 } })[0]).toBe("breakfast 430 next");
    expect(short({ planned: { breakfast: 430 }, drafts: { breakfast: 320 } })[0]).toBe("breakfast 320 next");
  });

  it("add a meal that is being made to one that was eaten", () => {
    expect(short({ eaten: { breakfast: 400 }, drafts: { breakfast: 150 } })[0]).toBe("breakfast 550 eaten");
  });
});

it("says what is left, and what is over", () => {
  expect([899.4, 0, -0.3, -1250].map(leftWords)).toEqual(["899 left", "0 left", "0 left", "1,250 over"]);
});
