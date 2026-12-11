import { describe, expect, it } from "vitest";
import {
  MAX_VARIATIONS,
  activeVariation,
  addVariation,
  budgetDelta,
  removeVariation,
  renameVariation,
  setActivePortions,
  startVariations,
  switchVariation,
  variationName,
  variationTotals,
} from "../src/meal-variations";

type P = { id: string; calories: number; protein: number; carbs: number; fat: number; fiber: number };
const chicken: P = { id: "Chicken", calories: 330, protein: 62, carbs: 0, fat: 7, fiber: 0 };
const rice: P = { id: "Rice", calories: 195, protein: 4, carbs: 42, fat: 0.5, fiber: 0.6 };
const potato: P = { id: "Potato", calories: 154, protein: 4, carbs: 34, fat: 0.2, fiber: 3.6 };
const nameOf = (p: P) => p.id;

describe("variation set", () => {
  it("starts with one active variation", () => {
    const s = startVariations([chicken, rice]);
    expect(s.variations).toHaveLength(1);
    expect(activeVariation(s).portions).toEqual([chicken, rice]);
  });

  it("adds a copy of the active one by default, makes it active, and never reuses an id", () => {
    let s = startVariations([chicken, rice]);
    s = addVariation(s);
    expect(s.variations).toHaveLength(2);
    expect(activeVariation(s).id).toBe(s.variations[1].id);
    expect(activeVariation(s).portions).toEqual([chicken, rice]);
    s = removeVariation(s, s.variations[1].id);
    s = addVariation(s, []);
    expect(new Set(s.variations.map((v) => v.id)).size).toBe(2);
    expect(s.variations[1].id).toBe("v3");
    expect(activeVariation(s).portions).toEqual([]);
  });

  it("edits only the active variation", () => {
    let s = addVariation(startVariations([chicken, rice]));
    s = setActivePortions(s, [chicken, potato]);
    expect(s.variations[0].portions).toEqual([chicken, rice]);
    expect(s.variations[1].portions).toEqual([chicken, potato]);
    s = switchVariation(s, s.variations[0].id);
    expect(activeVariation(s).portions).toEqual([chicken, rice]);
  });

  it("ignores a switch to an id it does not have", () => {
    const s = startVariations([chicken]);
    expect(switchVariation(s, "nope")).toBe(s);
  });

  it("keeps at least one, and moves the active mark to a neighbour when the active one goes", () => {
    let s = addVariation(addVariation(startVariations([chicken])));
    const [a, b, c] = s.variations.map((v) => v.id);
    s = switchVariation(s, b);
    s = removeVariation(s, b);
    expect(s.activeId).toBe(c);
    s = removeVariation(s, c);
    expect(s.activeId).toBe(a);
    expect(removeVariation(s, a)).toBe(s);
  });

  it(`stops at ${MAX_VARIATIONS}`, () => {
    let s = startVariations([chicken]);
    for (let i = 0; i < MAX_VARIATIONS + 2; i++) s = addVariation(s);
    expect(s.variations).toHaveLength(MAX_VARIATIONS);
  });
});

describe("variationName", () => {
  it("prefers a typed name, then the two foods with the most calories", () => {
    let s = startVariations([rice, chicken, potato]);
    expect(variationName(activeVariation(s), 0, nameOf)).toBe("Chicken & Rice");
    s = renameVariation(s, s.activeId, "  Post-run bowl ");
    expect(variationName(activeVariation(s), 0, nameOf)).toBe("Post-run bowl");
    s = renameVariation(s, s.activeId, "   ");
    expect(variationName(activeVariation(s), 0, nameOf)).toBe("Chicken & Rice");
  });

  it("numbers an empty one", () => {
    expect(variationName({ id: "v2", name: "", portions: [] as P[] }, 1, nameOf)).toBe("Variation 2");
  });
});

describe("variationTotals and budgetDelta", () => {
  it("adds the portions", () => {
    expect(variationTotals([chicken, rice])).toEqual({ calories: 525, protein: 66, carbs: 42, fat: 8, fiber: 1 });
    expect(variationTotals([])).toEqual({ calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 });
  });

  it("is on target within 50 kcal either way, and over or under past that", () => {
    expect(budgetDelta(600, 600)).toEqual({ delta: 0, status: "on", label: "on" });
    expect(budgetDelta(650, 600)).toEqual({ delta: 50, status: "on", label: "+50" });
    expect(budgetDelta(651, 600)).toEqual({ delta: 51, status: "over", label: "+51" });
    expect(budgetDelta(520, 600)).toEqual({ delta: -80, status: "under", label: "-80" });
  });
});
