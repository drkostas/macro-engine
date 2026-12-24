import { describe, expect, it } from "vitest";
import { dayTitle, today } from "./day";

describe("today", () => {
  it("is the day of the phone's clock, also just after and just before midnight", () => {
    expect(today(new Date(2026, 6, 16, 0, 5))).toBe("2026-07-16");
    expect(today(new Date(2026, 11, 31, 23, 55))).toBe("2026-12-31");
  });
});

describe("dayTitle", () => {
  it("names the day", () => {
    expect(dayTitle("2026-07-16")).toBe("Thursday, Jul 16");
    expect(dayTitle("2027-01-01")).toBe("Friday, Jan 1");
  });
});
