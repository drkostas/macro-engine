import { describe, expect, it } from "vitest";
import { firstProfile, goalOf, toNumber, type FirstSteps } from "./profile";

const steps: FirstSteps = { weight: "80", height: "177", age: "30", sex: "male", activity: "active", goal: "lose", deficit: "500", targetBf: "15", steps: "10000" };

describe("the first profile", () => {
  it("has the estimates that the website makes", () => {
    expect(firstProfile(steps)).toEqual({
      weight_kg: 80, height_cm: 177, age: 30, sex: "male", goal: "lose", activity_level: "active",
      tdee_estimate: 2730, daily_deficit: 500, estimated_bf_pct: 21.3, target_bf_pct: 15, estimated_ffm_kg: 63, step_goal: 10000,
    });
  });

  it("has no deficit for somebody who wants to stay", () => {
    expect(firstProfile({ ...steps, goal: "maintain" })?.daily_deficit).toBe(0);
  });

  it("is none while a number is missing", () => {
    expect(firstProfile({ ...steps, weight: "" })).toBeNull();
    expect(firstProfile({ ...steps, age: "thirty" })).toBeNull();
  });
});

it("reads a number with a comma, and nothing from no number", () => {
  expect(["82,5", " 82.5 ", "", "x", "0"].map(toNumber)).toEqual([82.5, 82.5, null, null, 0]);
});

it("knows the goals that older versions saved", () => {
  expect(["lose", "lose_fat", "build_muscle", "gain", "maintain", null].map(goalOf)).toEqual(["lose", "lose", "gain", "gain", "maintain", "lose"]);
});
