import { describe, it, expect } from "vitest";
import { bodyCompFromAnchor } from "../src/body-comp";

const K = 10.4;

/** Forbes's curve in closed form, dBW = dFM (1 + K / FM), solved for the fat mass by bisection. */
function exactFm(anchorWeight: number, anchorFm: number, weight: number): number {
  const gap = (fm: number) => fm - anchorFm + K * Math.log(fm / anchorFm) - (weight - anchorWeight);
  let lo = 1e-6;
  let hi = weight;
  for (let i = 0; i < 200; i++) {
    const mid = (lo + hi) / 2;
    if (gap(mid) > 0) hi = mid;
    else lo = mid;
  }
  return (lo + hi) / 2;
}

const anchor = { weightKg: 74.45, bodyFatPct: 23.5 };
const anchorFm = (74.45 * 23.5) / 100;

describe("bodyCompFromAnchor", () => {
  it("gives the measurement back at the measured weight", () => {
    expect(bodyCompFromAnchor(anchor, 74.45)).toEqual({ weightKg: 74.45, fmKg: 17.5, ffmKg: 56.95, bodyFatPct: 23.5 });
  });

  it("follows Forbes's curve for a loss and a gain, within 10 g", () => {
    for (const weight of [69.45, 64.45, 79.45]) {
      const r = bodyCompFromAnchor(anchor, weight);
      expect(Math.abs(r.fmKg - exactFm(74.45, anchorFm, weight))).toBeLessThan(0.01);
      expect(r.fmKg + r.ffmKg).toBeCloseTo(weight, 1);
    }
  });

  it("takes most of a loss from fat at this body fat, and a share from fat-free mass", () => {
    const r = bodyCompFromAnchor(anchor, 69.45);
    const ffmLost = 56.95 - r.ffmKg;
    // At 17.5 kg of fat the fat-free share starts near 10.4 / 27.9, about 37 percent, and grows as fat goes.
    expect(ffmLost).toBeGreaterThan(1.8);
    expect(ffmLost).toBeLessThan(2.1);
    expect(r.bodyFatPct).toBeLessThan(23.5);
  });

  it("returns to the measurement when the weight comes back", () => {
    const down = bodyCompFromAnchor(anchor, 70);
    const back = bodyCompFromAnchor({ weightKg: 70, bodyFatPct: (down.fmKg / 70) * 100 }, 74.45);
    expect(Math.abs(back.fmKg - 17.5)).toBeLessThan(0.02);
  });

  it("keeps more fat-free mass in a recomposition", () => {
    const plain = bodyCompFromAnchor(anchor, 69.45);
    const recomp = bodyCompFromAnchor(anchor, 69.45, { recomp: true });
    expect(recomp.ffmKg).toBeGreaterThan(plain.ffmKg);
  });

  it("refuses a weight or a body fat out of range", () => {
    expect(() => bodyCompFromAnchor(anchor, 0)).toThrow(RangeError);
    expect(() => bodyCompFromAnchor({ weightKg: 0, bodyFatPct: 20 }, 70)).toThrow(RangeError);
    expect(() => bodyCompFromAnchor({ weightKg: 70, bodyFatPct: 0 }, 70)).toThrow(RangeError);
    expect(() => bodyCompFromAnchor({ weightKg: 70, bodyFatPct: 100 }, 70)).toThrow(RangeError);
  });
});
