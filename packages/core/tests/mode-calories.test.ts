import { describe, it, expect } from "vitest";
import {
  ALL_MODES,
  MAX_DEFICIT,
  MODE_CALORIE_RULES,
  applyFloor,
  applyModeFloor,
  cunningham,
  injuredEaHardFloor,
  modeSetting,
  plannedDeficitForMode,
  validateModeSetting,
} from "../src";

describe("MODE_CALORIE_RULES", () => {
  it("has one rule for every mode, each default inside its own range", () => {
    for (const mode of ALL_MODES) {
      const r = MODE_CALORIE_RULES[mode];
      expect(r).toBeDefined();
      expect(r.default).toBeGreaterThanOrEqual(r.min);
      expect(r.default).toBeLessThanOrEqual(r.max);
    }
  });

  it("caps both cuts at the package's maximum deficit", () => {
    expect(MODE_CALORIE_RULES.standard.max).toBe(MAX_DEFICIT);
    expect(MODE_CALORIE_RULES.aggressive.max).toBe(MAX_DEFICIT);
  });
});

describe("validateModeSetting", () => {
  it("allows each range's edges and refuses the numbers just outside them", () => {
    for (const mode of ALL_MODES) {
      const { min, max } = MODE_CALORIE_RULES[mode];
      expect(validateModeSetting(mode, min).ok).toBe(true);
      expect(validateModeSetting(mode, max).ok).toBe(true);
      expect(validateModeSetting(mode, min - 1).ok).toBe(false);
      expect(validateModeSetting(mode, max + 1).ok).toBe(false);
    }
  });

  it("says why a number is refused", () => {
    expect(validateModeSetting("aggressive", 699).reason).toBe("Daily deficit must be between 700 and 1200 kcal/day");
    expect(validateModeSetting("bulk", Number.NaN).reason).toBe("Daily surplus must be a number");
  });
});

describe("modeSetting", () => {
  it("uses the user's number when allowed and the default otherwise", () => {
    expect(modeSetting("bulk", { bulk: 250 })).toBe(250);
    expect(modeSetting("bulk", { bulk: 500 })).toBe(300);
    expect(modeSetting("bulk", null)).toBe(300);
    expect(modeSetting("standard", { bulk: 250 })).toBe(500);
  });
});

describe("plannedDeficitForMode", () => {
  const tdee = 2500;

  it("plans a cut's chosen deficit", () => {
    expect(plannedDeficitForMode({ mode: "standard", settings: { standard: 800 }, tdee }).deficit).toBe(800);
    expect(plannedDeficitForMode({ mode: "aggressive", tdee }).deficit).toBe(800);
  });

  it("plans a bulk's surplus as a negative deficit", () => {
    expect(plannedDeficitForMode({ mode: "bulk", settings: { bulk: 350 }, tdee }).deficit).toBe(-350);
  });

  it("plans maintenance and injured as a share of the TDEE, a negative offset below it", () => {
    expect(plannedDeficitForMode({ mode: "maintenance", tdee }).deficit).toBe(0);
    expect(plannedDeficitForMode({ mode: "maintenance", settings: { maintenance: -5 }, tdee }).deficit).toBe(125);
    expect(plannedDeficitForMode({ mode: "injured", settings: { injured: 4 }, tdee }).deficit).toBe(-100);
  });

  it("refuses a share of a TDEE that is not known", () => {
    expect(() => plannedDeficitForMode({ mode: "maintenance", tdee: 0 })).toThrow();
  });

  describe("a reverse diet", () => {
    const reverse = (daysInMode: number | null, deficitAtEntry: number | null = 800) =>
      plannedDeficitForMode({ mode: "reverse", settings: { reverse: 100 }, tdee, daysInMode, deficitAtEntry });

    it("gives the first step back on its first day", () => {
      expect(reverse(0)).toEqual({ deficit: 700, setting: 100, reverseSteps: 1 });
    });

    it("gives the next step on day 7 and not on day 6", () => {
      expect(reverse(6).deficit).toBe(700);
      expect(reverse(7).deficit).toBe(600);
    });

    it("never plans a surplus on the way down", () => {
      expect(reverse(35, 250).deficit).toBe(0);
    });

    it("plans no deficit from its 42-day limit, and the day before still ramps", () => {
      expect(reverse(41, 1200).deficit).toBe(1200 - 6 * 100);
      expect(reverse(42, 1200)).toEqual({ deficit: 0, setting: 100, reverseSteps: null });
    });

    it("plans no deficit when its start or its entry deficit is unknown", () => {
      expect(reverse(null).deficit).toBe(0);
      expect(reverse(3, null).deficit).toBe(0);
    });
  });
});

describe("applyModeFloor", () => {
  const ffm = 57;

  it("matches applyFloor for the standard and aggressive modes", () => {
    for (const target of [1500, 1650, 1800]) {
      expect(applyModeFloor(target, ffm, 0, "standard")).toMatchObject(applyFloor(target, ffm, 0, "standard"));
      expect(applyModeFloor(target, ffm, 300, "aggressive")).toMatchObject(applyFloor(target, ffm, 300, "aggressive"));
    }
  });

  it("uses the standard floor for reverse, maintenance and bulk", () => {
    for (const mode of ["reverse", "maintenance", "bulk"] as const) {
      expect(applyModeFloor(1500, ffm, 0, mode)).toMatchObject({ ...applyFloor(1500, ffm, 0, "standard"), floor: "standard" });
    }
  });

  it("raises an injured target to the injured floor, which is stricter than the standard one with rehab", () => {
    // 30 * 57 + 200 = 1910, above the resting burn of 500 + 22 * 57 = 1754.
    const r = applyModeFloor(1800, ffm, 200, "injured");
    expect(r.hardFloor).toBe(injuredEaHardFloor({ ffmKg: ffm, rehabKcal: 200 }));
    expect(r).toMatchObject({ hardFloor: 1910, targetKcal: 1910, breachType: "hard", floor: "injured" });
    expect(applyModeFloor(1800, ffm, 200, "standard").breachType).toBe("none");
  });

  it("keeps the resting burn under an injured target without rehab", () => {
    // 30 * 57 = 1710 is under the resting burn, so the resting burn is the floor.
    const r = applyModeFloor(1700, ffm, 0, "injured");
    expect(r.hardFloor).toBe(cunningham(ffm));
    expect(r.targetKcal).toBe(cunningham(ffm));
  });
});
