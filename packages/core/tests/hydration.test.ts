import { describe, it, expect } from "vitest";
import {
  BEVERAGES,
  beverageCaffeineMg,
  computeSodiumTarget,
  computeWaterTarget,
  dayEffectiveHydration,
  effectiveHydration,
  isHyponatremiaRisk,
} from "../src/hydration";

describe("computeWaterTarget", () => {
  it("is 28 mL per kg from drinks and 35 in all", () => {
    expect(computeWaterTarget(74.2)).toEqual({ beverageMl: 2078, totalMl: 2597 });
    expect(computeWaterTarget(60)).toEqual({ beverageMl: 1680, totalMl: 2100 });
  });

  it("refuses a weight that is not positive", () => {
    expect(() => computeWaterTarget(0)).toThrow(RangeError);
    expect(() => computeWaterTarget(-1)).toThrow(RangeError);
  });
});

describe("computeSodiumTarget", () => {
  it("is 1500 mg at rest, never above 2300", () => {
    expect(computeSodiumTarget()).toBe(1500);
    expect(computeSodiumTarget({ manualRestMg: 3000 })).toBe(2300);
  });

  it("adds 950 mg per litre of sweat, past the rest ceiling", () => {
    expect(computeSodiumTarget({ sweatL: 1.0 })).toBe(2450);
    expect(computeSodiumTarget({ sweatL: 2.0 })).toBe(3400);
  });

  it("refuses negative sweat", () => {
    expect(() => computeSodiumTarget({ sweatL: -0.1 })).toThrow(RangeError);
  });
});

describe("isHyponatremiaRisk", () => {
  it("flags 1000 mL an hour or more for 3 hours or more with under 200 mg sodium an hour", () => {
    expect(isHyponatremiaRisk({ waterMlPerHour: 1000, hours: 3, sodiumMgPerHour: 0 })).toBe(true);
    expect(isHyponatremiaRisk({ waterMlPerHour: 1200, hours: 2, sodiumMgPerHour: 0 })).toBe(false);
    expect(isHyponatremiaRisk({ waterMlPerHour: 1200, hours: 4, sodiumMgPerHour: 300 })).toBe(false);
  });
});

describe("effectiveHydration", () => {
  it("takes 10 mL off per gram of ethanol and half a mL per mg of caffeine past 500", () => {
    expect(effectiveHydration(500, { ethanolG: 20, caffeineMg: 0 })).toBe(300);
    expect(effectiveHydration(500, { ethanolG: 0, caffeineMg: 500 })).toBe(500);
    expect(effectiveHydration(1000, { ethanolG: 0, caffeineMg: 700 })).toBe(900);
    expect(effectiveHydration(100, { ethanolG: 20, caffeineMg: 0 })).toBe(0);
  });
});

describe("BEVERAGES and beverageCaffeineMg", () => {
  it("gives coffee 95 mg and tea 47 mg in a 250 mL cup, water none", () => {
    expect(beverageCaffeineMg("coffee", 250)).toBe(95);
    expect(beverageCaffeineMg("tea", 250)).toBe(47);
    expect(beverageCaffeineMg("water", 500)).toBe(0);
  });

  it("scales the caffeine with the volume", () => {
    expect(beverageCaffeineMg("coffee", 500)).toBe(190);
    expect(beverageCaffeineMg("coffee", 0)).toBe(0);
  });

  it("refuses a negative volume", () => {
    expect(() => beverageCaffeineMg("coffee", -1)).toThrow(RangeError);
  });

  it("offers the usual serving of each", () => {
    expect(BEVERAGES.water.defaultMl).toBe(500);
    expect(BEVERAGES.coffee.defaultMl).toBe(250);
    expect(BEVERAGES.tea.defaultMl).toBe(250);
  });
});

describe("dayEffectiveHydration", () => {
  it("is zero for a day with no drinks", () => {
    expect(dayEffectiveHydration([])).toEqual({ volumeMl: 0, ethanolG: 0, caffeineMg: 0, effectiveMl: 0 });
  });

  it("judges the caffeine allowance on the day, not on each cup", () => {
    // Six coffees of 250 mL hold 570 mg, 70 mg past the daily 500, so 35 mL come off the 1500.
    const cup = { volumeMl: 250, caffeineMg: beverageCaffeineMg("coffee", 250) };
    const day = dayEffectiveHydration([cup, cup, cup, cup, cup, cup]);
    expect(day.caffeineMg).toBe(570);
    expect(day.effectiveMl).toBe(1465);
    // Cup by cup, no single cup reaches 500 mg, which is the gap this function closes.
    const perCup = 6 * effectiveHydration(250, { ethanolG: 0, caffeineMg: 95 });
    expect(perCup).toBe(1500);
  });

  it("stays at 500 mg of caffeine with nothing taken off", () => {
    const day = dayEffectiveHydration([{ volumeMl: 1000, caffeineMg: 500 }]);
    expect(day.effectiveMl).toBe(1000);
  });

  it("takes ethanol off the day's water", () => {
    const day = dayEffectiveHydration([{ volumeMl: 1500 }, { volumeMl: 355, ethanolG: 14 }]);
    expect(day).toEqual({ volumeMl: 1855, ethanolG: 14, caffeineMg: 0, effectiveMl: 1715 });
  });

  it("never goes below zero", () => {
    expect(dayEffectiveHydration([{ volumeMl: 100, ethanolG: 30 }]).effectiveMl).toBe(0);
  });

  it("refuses a negative volume", () => {
    expect(() => dayEffectiveHydration([{ volumeMl: -5 }])).toThrow(RangeError);
  });
});
