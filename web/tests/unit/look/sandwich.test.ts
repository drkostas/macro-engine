import { describe, expect, it } from "vitest";
import { foodShape, heights, label, outline, PHONE, sandwich, textWidth, WIDE, type Filling, type Shape } from "@/lib/look/sandwich";

const SHAPES: Shape[] = ["slab", "plain", "lettuce", "tomato", "cheese", "meat", "waves"];
const sum = (ns: number[]) => ns.reduce((a, b) => a + b, 0);

describe("the height of a layer", () => {
  it("is its share of the goal", () => {
    expect(heights([500, 1000], 2000, 200, 10)).toEqual([50, 100]);
  });

  it("fills the room exactly when the goal is reached", () => {
    expect(sum(heights([400, 700, 900], 2000, 270, 25))).toBeCloseTo(270);
  });

  it("stays in the same room when more than the goal was eaten", () => {
    const all = heights([800, 1000, 1400], 2000, 270, 25);
    expect(sum(all)).toBeCloseTo(270);
    expect(all[2] / all[0]).toBeCloseTo(1400 / 800);
  });

  it("is never too low for a name, and the higher layers give the room", () => {
    const all = heights([20, 980, 1000], 2000, 200, 30);
    expect(all[0]).toBe(30);
    expect(sum(all)).toBeCloseTo(200);
    expect(all[2]).toBeGreaterThan(all[1]);
  });

  it("grows the sandwich when many small meals do not fit", () => {
    expect(heights(Array(12).fill(100), 1200, 270, 25)).toEqual(Array(12).fill(25));
  });

  it("does not lower a layer under its least height when another one was lowered before", () => {
    const all = heights([10, 300, 320, 2000], 2000, 200, 40);
    expect(Math.min(...all)).toBeGreaterThanOrEqual(40);
    expect(sum(all)).toBeCloseTo(200);
  });

  it("takes nothing, a wrong number and a goal of zero", () => {
    expect(heights([], 2000, 270, 25)).toEqual([]);
    expect(heights([0, NaN, -5], 0, 270, 25)).toEqual([25, 25, 25]);
  });
});

describe.each([["phone", PHONE], ["wide", WIDE]] as const)("the sandwich on a %s screen", (_, size) => {
  const day = (...kcals: number[]): Filling[] => kcals.map((kcal, i) => ({ kcal, shape: SHAPES[i % SHAPES.length] }));
  const goal = 2000;
  const cases: Array<[string, Filling[]]> = [
    ["nothing in it", []],
    ["one meal", day(600)],
    ["everything eaten", day(450, 650, 700, 200)],
    ["more than the goal", day(900, 1100, 1300, 400)],
    ["many small meals", day(...Array(14).fill(90))],
  ];

  it.each(cases)("with %s keeps every layer between the bread and apart from the next", (_name, fillings) => {
    const drawn = sandwich(fillings, goal, size);
    expect(drawn.layers).toHaveLength(fillings.length);
    let under = drawn.height - size.bottom;
    for (const layer of drawn.layers) {
      expect(layer.height).toBeGreaterThanOrEqual(size.least);
      expect(layer.top + layer.height).toBeLessThan(under);
      expect(layer.name).toBeGreaterThan(layer.top);
      expect(layer.name).toBeLessThan(layer.top + layer.height);
      under = layer.top;
    }
    expect(under).toBeGreaterThanOrEqual(size.top);
    expect(drawn.lower + drawn.upper + drawn.layers.map((l) => l.d).join("")).not.toMatch(/NaN|Infinity|undefined/);
  });

  it("lies the first meal on the lower bread", () => {
    const [first, second] = sandwich(day(500, 500), goal, size).layers;
    expect(first.top).toBeGreaterThan(second.top);
  });

  it("is as high over the goal as at the goal", () => {
    const at = sandwich(day(500, 700, 800), goal, size);
    const over = sandwich(day(1000, 1400, 1600), goal, size);
    expect(over.height).toBeCloseTo(at.height);
  });

  it("is lower the less is in it", () => {
    expect(sandwich(day(500), goal, size).height).toBeLessThan(sandwich(day(500, 700), goal, size).height);
  });

  it.each(SHAPES)("draws %s as a closed line inside the picture", (shape) => {
    const { d } = outline(shape, size.out + 2, 100, size.least, size);
    expect(d).toMatch(/^M.*Z$/);
    expect(d).not.toMatch(/NaN/);
  });
});

describe("the words in a layer", () => {
  it("are the name and the number", () => {
    expect(label("Lunch", "688", 300, 15)).toBe("Lunch, 688");
    expect(label("Lunch", "", 300, 15)).toBe("Lunch");
  });

  it("fit, and the number stays when the name is too long", () => {
    const words = label("Charcuterie and cheese platter, one third", "150 g", 200, 15);
    expect(words).toMatch(/^Char.*…, 150 g$/);
    expect(textWidth(words, 15)).toBeLessThanOrEqual(200);
  });
});

it("knows a layer for each kind of food, and for one that nobody knows", () => {
  expect(["protein", "carbs", "dairy", "vegetable", "fat", "drink", undefined].map(foodShape)).toEqual([
    "meat", "waves", "cheese", "lettuce", "tomato", "slab", "slab",
  ]);
});
