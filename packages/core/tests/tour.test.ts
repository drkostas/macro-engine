import { describe, expect, it } from "vitest";
import { TOUR_MARGIN, tourBoxPosition, tourMove } from "../src/tour";

const phone = { width: 390, height: 844 };
const desktop = { width: 1440, height: 900 };
const box = { width: 340, height: 180 };

describe("tourBoxPosition", () => {
  it("puts the box under its target, centred on it, when there is room", () => {
    const p = tourBoxPosition({ top: 100, left: 500, width: 400, height: 60 }, desktop, box, "below");
    expect(p).toEqual({ top: 176, left: 530, width: 340, placement: "below" });
  });

  it("flips above when the target is too low for the box to fit under it", () => {
    const p = tourBoxPosition({ top: 700, left: 500, width: 400, height: 100 }, desktop, box, "below");
    expect(p.placement).toBe("above");
    expect(p.top).toBe(700 - 180 - TOUR_MARGIN);
  });

  it("keeps the whole box inside the window when it fits on neither side", () => {
    const p = tourBoxPosition({ top: 50, left: 0, width: 390, height: 760 }, phone, box, "below");
    expect(p.top).toBeGreaterThanOrEqual(TOUR_MARGIN);
    expect(p.top + box.height).toBeLessThanOrEqual(phone.height - TOUR_MARGIN);
  });

  it("narrows the box to the window and keeps it off the edges", () => {
    const p = tourBoxPosition({ top: 100, left: 0, width: 40, height: 40 }, { width: 320, height: 600 }, box, "below");
    expect(p.width).toBe(320 - 2 * TOUR_MARGIN);
    expect(p.left).toBe(TOUR_MARGIN);
  });

  it("centres the box when the page has no such target", () => {
    expect(tourBoxPosition(null, desktop, box, "below")).toEqual({ top: 360, left: 550, width: 340, placement: "center" });
  });
});

describe("tourMove", () => {
  it("walks forward, stops going back at the first step, and ends after the last", () => {
    expect(tourMove(0, 3, "next")).toEqual({ index: 1, done: false });
    expect(tourMove(0, 3, "back")).toEqual({ index: 0, done: false });
    expect(tourMove(2, 3, "next")).toEqual({ index: 2, done: true });
    expect(tourMove(1, 3, "skip")).toEqual({ index: 1, done: true });
  });
});
