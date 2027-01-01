import { describe, expect, it } from "vitest";
import { chart } from "./chart";

describe("a line over time", () => {
  it("stands between round numbers", () => {
    const { ticks, points } = chart([2190, 2310, 2087], 290, 130);
    expect(ticks.map((t) => t.value)).toEqual([2000, 2200, 2400]);
    expect([points[0][0], points[2][0]]).toEqual([0, 290]);
    for (const [, y] of points) expect(y >= 0 && y <= 130).toBe(true);
    // The highest number stands highest.
    expect(points[1][1]).toBeLessThan(points[0][1]);
  });

  it.each([["one day", [78]], ["the same every day", [78, 78, 78]], ["nothing", []], ["zeros", [0, 0]]])("takes %s", (_, values) => {
    const drawn = chart(values, 290, 130);
    expect(drawn.points).toHaveLength(values.length);
    expect(JSON.stringify(drawn)).not.toMatch(/null|NaN/);
  });
});
