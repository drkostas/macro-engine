import { describe, expect, it } from "vitest";
import { PROFILE_SETTINGS, validateProfilePatch } from "../src/profile-settings";

describe("validateProfilePatch", () => {
  it("accepts values inside their ranges and rounds to the step's places", () => {
    const r = validateProfilePatch({ height_cm: "181.4", estimated_bf_pct: 17.26, sex: "male", target_date: "2027-03-01" }, { today: "2026-12-11" });
    expect(r).toEqual({ ok: true, values: { height_cm: 181, estimated_bf_pct: 17.3, sex: "male", target_date: "2027-03-01" } });
  });

  it("refuses a value outside its range rather than clamping it", () => {
    const r = validateProfilePatch({ height_cm: 1810 });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors.height_cm).toMatch(/between 100 and 250/);
  });

  it("clears a setting with null or an empty string", () => {
    expect(validateProfilePatch({ target_bf_pct: null, target_date: "" })).toEqual({ ok: true, values: { target_bf_pct: null, target_date: null } });
  });

  it("refuses a goal date that is not after the person's day, or not a real day", () => {
    const past = validateProfilePatch({ target_date: "2026-12-11" }, { today: "2026-12-11" });
    expect(past.ok).toBe(false);
    const bad = validateProfilePatch({ target_date: "2027-02-30" });
    expect(bad.ok).toBe(false);
  });

  it("refuses a key the caller does not allow, a key that is no setting, and a choice it does not know", () => {
    const r = validateProfilePatch({ daily_deficit: 500, mood: 3, sex: "other" }, { allowed: ["height_cm", "sex"] });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(Object.keys(r.errors).sort()).toEqual(["daily_deficit", "mood", "sex"]);
  });

  it("refuses an empty change or one that is not an object", () => {
    expect(validateProfilePatch({}).ok).toBe(false);
    expect(validateProfilePatch([1]).ok).toBe(false);
    expect(validateProfilePatch("height=180").ok).toBe(false);
  });

  it("says something about every setting", () => {
    for (const s of Object.values(PROFILE_SETTINGS)) {
      expect(s.label.length).toBeGreaterThan(0);
      expect(s.help.endsWith(".")).toBe(true);
    }
  });
});
