import { describe, expect, it } from "vitest";
import { ALL_INJURY_TYPES, getInjuryModule } from "../src/injured";

describe("injury module explanations", () => {
  it("are plain sentences, with no shorthand", () => {
    for (const t of ALL_INJURY_TYPES) {
      const r = getInjuryModule(t).rationale;
      expect(r, t).toMatch(/^[A-Z0-9].*\.$/);
      expect(r, t).not.toMatch(/\+|\/day|\bvit\b|\bCa\b|—|–|post-|pre-/);
    }
  });

  it("name each supplement the module lists", () => {
    for (const t of ALL_INJURY_TYPES) {
      const m = getInjuryModule(t);
      for (const s of m.supplements) {
        const word = s === "omega-3" ? "EPA and DHA" : s;
        expect(m.rationale.toLowerCase(), `${t} ${s}`).toContain(word.toLowerCase());
      }
    }
  });
});
