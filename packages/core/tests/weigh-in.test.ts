import { describe, it, expect } from "vitest";
import { flagOutliers, localMedian, OUTLIER_KG, LOCAL_WINDOW_DAYS, type WeighIn } from "../src/weigh-in";

/** Two invented weeks of somebody who writes down what the scale says. */
const USUAL: WeighIn[] = [
  { date: "2026-03-02", weightKg: 90.6 },
  { date: "2026-03-03", weightKg: 89.7 },
  { date: "2026-03-05", weightKg: 90.9 },
  { date: "2026-03-08", weightKg: 90.2 },
  { date: "2026-03-10", weightKg: 89.4 },
  { date: "2026-03-13", weightKg: 90.0 },
  { date: "2026-03-16", weightKg: 89.1 },
];

describe("the threshold against ordinary weigh-ins", () => {
  it("⛔ discards NONE of them", () => {
    const { kept, discarded } = flagOutliers(USUAL);
    expect(discarded).toEqual([]);
    expect(kept).toHaveLength(USUAL.length);
  });

  it("leaves room above the furthest a real weigh-in was seen from its neighbours, a little over 2 kg", () => {
    expect(OUTLIER_KG).toBeGreaterThan(2.5);
  });

  it("still discards nothing when the whole run drifts, which is a cut and not a typo", () => {
    // 1 kg a week for six weeks. Every step is small, the total is large.
    const cutting: WeighIn[] = Array.from({ length: 12 }, (_, i) => ({
      date: new Date(Date.UTC(2026, 0, 1 + i * 3)).toISOString().slice(0, 10),
      weightKg: 80 - i * 0.5,
    }));
    expect(flagOutliers(cutting).discarded).toEqual([]);
  });
});

describe("the typos it exists to catch", () => {
  const withBad = (kg: number) =>
    flagOutliers([...USUAL.slice(0, 4), { date: "2026-03-09", weightKg: kg }, ...USUAL.slice(4)]);

  it("a lost digit, 90.2 typed as 9.2, and two digits in the wrong order, 89.1 typed as 98.1", () => {
    const { discarded } = withBad(9.2);
    expect(discarded).toHaveLength(1);
    expect(discarded[0].weightKg).toBe(9.2);
    expect(discarded[0].offByKg).toBeGreaterThan(30);
    expect(withBad(98.1).discarded.map((d) => d.weightKg)).toEqual([98.1]);
  });

  it("a wrong digit, 90.2 typed as 80.2", () => {
    expect(withBad(80.2).discarded.map((d) => d.weightKg)).toEqual([80.2]);
  });

  it("pounds entered as kilograms", () => {
    expect(withBad(199).discarded.map((d) => d.weightKg)).toEqual([199]);
  });

  it("says what it expected instead, so the discard can be checked rather than trusted", () => {
    const { discarded } = withBad(80.2);
    expect(discarded[0].localMedianKg).toBeGreaterThan(89);
    expect(discarded[0].localMedianKg).toBeLessThan(91);
  });

  it("keeps every good weigh-in beside the bad one", () => {
    expect(withBad(199).kept).toHaveLength(USUAL.length);
  });
});

describe("the local median", () => {
  it("excludes the weigh-in being judged, so a bad reading cannot excuse itself", () => {
    const rows: WeighIn[] = [
      { date: "2026-05-01", weightKg: 90 },
      { date: "2026-05-02", weightKg: 999 },
      { date: "2026-05-03", weightKg: 90 },
    ];
    expect(localMedian(rows, 1)).toBe(90);
  });

  it("is null when nothing is near, and such a weigh-in is KEPT", () => {
    const lonely: WeighIn[] = [
      { date: "2026-01-01", weightKg: 80 },
      { date: "2026-06-01", weightKg: 60 },
    ];
    expect(localMedian(lonely, 0)).toBeNull();
    expect(flagOutliers(lonely).discarded).toEqual([]);
  });

  it("looks a fortnight either side and no further", () => {
    const rows: WeighIn[] = [
      { date: "2026-05-01", weightKg: 90 },
      { date: "2026-05-16", weightKg: 99 }, // 15 days later, outside the window
    ];
    expect(LOCAL_WINDOW_DAYS).toBe(14);
    expect(localMedian(rows, 0)).toBeNull();
  });

  it("ignores an unreadable date rather than throwing", () => {
    const rows: WeighIn[] = [
      { date: "not a date", weightKg: 90 },
      { date: "2026-05-02", weightKg: 90 },
    ];
    expect(localMedian(rows, 0)).toBeNull();
    expect(() => flagOutliers(rows)).not.toThrow();
  });
});
