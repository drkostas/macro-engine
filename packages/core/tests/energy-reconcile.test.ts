import { describe, it, expect } from "vitest";
import { isEstimate, reconcile, KCAL_PER_KG } from "../src/energy-reconcile";

const day = (date: string, o: Partial<{ observed: boolean; loggedKcal: number; loggedShare: number; burn: number; estimatedKcal: number | null }> = {}) =>
  ({ date, observed: false, loggedKcal: 0, loggedShare: 0, burn: 2400, ...o });

describe("reconcile", () => {
  it("spreads the weight change over unobserved days", () => {
    // 1 kg lost over 4 days = 7700 kcal deficit; day 2 observed at a 700 deficit; 3 unknown days share 7000.
    const out = reconcile(
      [{ date: "2026-09-01", weightKg: 75 }, { date: "2026-09-05", weightKg: 74 }],
      [day("2026-09-01"), day("2026-09-02", { observed: true, loggedKcal: 1700, loggedShare: 1 }), day("2026-09-03"), day("2026-09-04")],
    );
    expect(out.map((d) => d.source)).toEqual(["extrapolated", "observed", "extrapolated", "extrapolated"]);
    expect(out[1].deficit).toBe(-700);
    expect(out[0].deficit).toBeCloseTo(-7000 / 3, 0);
    expect(out.reduce((s, d) => s + d.deficit, 0)).toBeCloseTo(-KCAL_PER_KG, 0);
  });
  it("fills only the missing share of a partial day", () => {
    const out = reconcile(
      [{ date: "2026-09-01", weightKg: 75 }, { date: "2026-09-03", weightKg: 75 }],
      [day("2026-09-01", { loggedKcal: 1200, loggedShare: 0.5 }), day("2026-09-02")],
    );
    // no weight change: 1200 + 0.5A - 2400 + A - 2400 = 0 -> A = 2400
    expect(out[0].source).toBe("partial"); expect(out[0].ate).toBeCloseTo(2400, 0);
    expect(out[1].ate).toBeCloseTo(2400, 0);
  });
  it("borrows the nearest interval after the last weigh-in", () => {
    const out = reconcile(
      [{ date: "2026-09-01", weightKg: 75 }, { date: "2026-09-03", weightKg: 75 }],
      [day("2026-09-01"), day("2026-09-02"), day("2026-09-05")],
    );
    expect(out[2].source).toBe("extrapolated"); expect(out[2].ate).toBeCloseTo(2400, 0); expect(out[2].intervalEnd).toBe("2026-09-03");
  });
  it("counts a day that is missing from the list as an unlogged day", () => {
    // 1 kg gained over 5 days = 7700 kcal, 1540 a day. Only one of the five days is in the list, and it
    // carries its own share, never the shares of the four that are missing.
    const out = reconcile(
      [{ date: "2026-09-01", weightKg: 75 }, { date: "2026-09-06", weightKg: 76 }],
      [day("2026-09-02"), day("2026-09-08")],
    );
    expect(out[0]).toMatchObject({ source: "extrapolated", intervalStart: "2026-09-01", intervalEnd: "2026-09-06" });
    expect(out[0].deficit).toBeCloseTo(1540, 0);
    expect(out[1].deficit).toBeCloseTo(1540, 0);
  });
  it("takes the logged days from the weight change before a missing day gets its share", () => {
    // 7700 kcal gained over 5 days, 300 of it on the logged day. The unlogged day and the three missing
    // ones share 7400.
    const out = reconcile(
      [{ date: "2026-09-01", weightKg: 75 }, { date: "2026-09-06", weightKg: 76 }],
      [day("2026-09-01", { observed: true, loggedKcal: 2700, loggedShare: 1 }), day("2026-09-03")],
    );
    expect(out[0].deficit).toBe(300);
    expect(out[1].deficit).toBeCloseTo(7400 / 4, 0);
  });
  it("never reads a period without an unlogged day as a rate of zero", () => {
    // The last period is fully logged, so the day after it borrows from the period before.
    const out = reconcile(
      [{ date: "2026-09-01", weightKg: 75 }, { date: "2026-09-03", weightKg: 75 }, { date: "2026-09-04", weightKg: 75 }],
      [day("2026-09-01"), day("2026-09-02"), day("2026-09-03", { observed: true, loggedKcal: 2000, loggedShare: 1 }), day("2026-09-05")],
    );
    expect(out[3]).toMatchObject({ source: "extrapolated", intervalStart: "2026-09-01", intervalEnd: "2026-09-03" });
    expect(out[3].ate).toBeCloseTo(2400, 0);
  });
  it("never reads a period without a single listed day as a rate of zero", () => {
    const out = reconcile(
      [{ date: "2026-09-01", weightKg: 75 }, { date: "2026-09-03", weightKg: 75 }, { date: "2026-09-06", weightKg: 75 }],
      [day("2026-09-01"), day("2026-09-02"), day("2026-09-07")],
    );
    expect(out[2].ate).toBeCloseTo(2400, 0);
  });
  it("leaves an unlogged day unknown when no period gives a rate", () => {
    const out = reconcile(
      [{ date: "2026-09-01", weightKg: 75 }, { date: "2026-09-02", weightKg: 75 }],
      [day("2026-09-01", { observed: true, loggedKcal: 2000, loggedShare: 1 }), day("2026-09-03"), day("2026-09-04", { estimatedKcal: 2100 })],
    );
    expect(out.map((d) => d.source)).toEqual(["observed", "unknown", "estimated"]);
    expect(out[2].deficit).toBe(-300);
  });
  it("leaves unobserved days unknown with fewer than two weigh-ins, observed ones observed", () => {
    const out = reconcile(
      [{ date: "2026-09-01", weightKg: 75 }],
      [day("2026-09-01"), day("2026-09-02", { observed: true, loggedKcal: 2000, loggedShare: 1 })],
    );
    expect(out.map((d) => d.source)).toEqual(["unknown", "observed"]);
    expect(out[1].deficit).toBe(2000 - 2400);
  });
  it("keeps observed days untouched when every day is observed", () => {
    const out = reconcile(
      [{ date: "2026-09-01", weightKg: 75 }, { date: "2026-09-02", weightKg: 75 }],
      [day("2026-09-01", { observed: true, loggedKcal: 2000, loggedShare: 1 })],
    );
    expect(out[0]).toMatchObject({ source: "observed", ate: 2000, deficit: -400 });
  });

  it("uses a typed estimate for that day and spreads the weight change over the other unlogged days", () => {
    // 1 kg lost over 4 days = 7700 kcal deficit. Day 2 is estimated at 2000 (a 400 deficit), so the
    // other three share 7300.
    const out = reconcile(
      [{ date: "2026-09-01", weightKg: 75 }, { date: "2026-09-05", weightKg: 74 }],
      [day("2026-09-01"), day("2026-09-02", { estimatedKcal: 2000 }), day("2026-09-03"), day("2026-09-04")],
    );
    expect(out.map((d) => d.source)).toEqual(["extrapolated", "estimated", "extrapolated", "extrapolated"]);
    expect(out[1]).toMatchObject({ ate: 2000, deficit: -400 });
    expect(out[0].deficit).toBeCloseTo(-7300 / 3, 0);
    expect(out.reduce((s, d) => s + d.deficit, 0)).toBeCloseTo(-KCAL_PER_KG, 0);
  });
  it("uses the estimate for the whole of a partly logged day", () => {
    const out = reconcile(
      [{ date: "2026-09-01", weightKg: 75 }, { date: "2026-09-03", weightKg: 75 }],
      [day("2026-09-01", { loggedKcal: 1200, loggedShare: 0.5, estimatedKcal: 2600 }), day("2026-09-02")],
    );
    expect(out[0]).toMatchObject({ source: "estimated", ate: 2600 });
    expect(out[1].ate).toBeCloseTo(2200, 0);
  });
  it("never lets an estimate replace an observed day", () => {
    const out = reconcile(
      [{ date: "2026-09-01", weightKg: 75 }, { date: "2026-09-02", weightKg: 75 }],
      [day("2026-09-01", { observed: true, loggedKcal: 2000, loggedShare: 1, estimatedKcal: 3000 })],
    );
    expect(out[0]).toMatchObject({ source: "observed", ate: 2000 });
  });
  it("keeps an estimate with fewer than two weigh-ins, where a spread day stays unknown", () => {
    const out = reconcile([{ date: "2026-09-01", weightKg: 75 }], [day("2026-09-01", { estimatedKcal: 2500 }), day("2026-09-02")]);
    expect(out.map((d) => d.source)).toEqual(["estimated", "unknown"]);
    expect(out[0]).toMatchObject({ ate: 2500, deficit: 100 });
  });
  it("ignores an estimate that is not a number of kcal", () => {
    const out = reconcile(
      [{ date: "2026-09-01", weightKg: 75 }, { date: "2026-09-02", weightKg: 75 }],
      [day("2026-09-01", { estimatedKcal: -5 })],
    );
    expect(out[0].source).toBe("extrapolated");
  });
});

describe("isEstimate", () => {
  it("is true for a typed, part-filled or spread day, and false for a logged or unknown one", () => {
    expect((["estimated", "partial", "extrapolated", "observed", "unknown"] as const).map(isEstimate)).toEqual([true, true, true, false, false]);
  });
});
