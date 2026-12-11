import { describe, it, expect } from "vitest";
import { SCREENING_INTERVAL_DAYS, screeningDue } from "../src/subjective";

describe("screeningDue", () => {
  it("is due when it was never offered", () => {
    expect(screeningDue(null, "2026-12-11")).toBe(true);
  });

  it("is due again 30 days after it was last offered, not before", () => {
    expect(SCREENING_INTERVAL_DAYS).toBe(30);
    expect(screeningDue("2026-11-11", "2026-12-10")).toBe(false);
    expect(screeningDue("2026-11-11", "2026-12-11")).toBe(true);
    expect(screeningDue("2026-12-11", "2026-12-11")).toBe(false);
  });

  it("counts across a year end", () => {
    expect(screeningDue("2026-12-20", "2027-01-18")).toBe(false);
    expect(screeningDue("2026-12-20", "2027-01-19")).toBe(true);
  });

  it("takes another interval", () => {
    expect(screeningDue("2026-12-01", "2026-12-08", 7)).toBe(true);
    expect(screeningDue("2026-12-02", "2026-12-08", 7)).toBe(false);
  });

  it("refuses a malformed date or an interval under a day", () => {
    expect(() => screeningDue("11/12/2026", "2026-12-11")).toThrow(RangeError);
    expect(() => screeningDue(null, "2026-12-1")).toThrow(RangeError);
    expect(() => screeningDue(null, "2026-12-11", 0)).toThrow(RangeError);
  });
});
