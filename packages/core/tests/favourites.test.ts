import { describe, expect, it } from "vitest";
import { favouriteIngredients, rankIngredients, withFavourite } from "../src/ingredient-research";

const list = [
  { id: "rice", name: "Rice", is_favorite: true },
  { id: "chicken", name: "Chicken breast", is_favorite: true },
  { id: "kale", name: "Kale", is_favorite: false },
  { id: "oats", name: "Oats" },
];

describe("favouriteIngredients", () => {
  it("is the marked ones, by name", () => {
    expect(favouriteIngredients(list).map((i) => i.id)).toEqual(["chicken", "rice"]);
    expect(favouriteIngredients([])).toEqual([]);
  });
});

describe("withFavourite", () => {
  it("sets one row's mark in a new list and leaves the others as they were", () => {
    const next = withFavourite(list, "kale", true);
    expect(next).not.toBe(list);
    expect(next.find((i) => i.id === "kale")?.is_favorite).toBe(true);
    expect(next[0]).toBe(list[0]);
    expect(list.find((i) => i.id === "kale")?.is_favorite).toBe(false);
  });

  it("puts a new favourite ahead of the plain ingredients in the picker's order", () => {
    const ranked = rankIngredients(withFavourite(list, "oats", true), "");
    expect(ranked.map((i) => i.id).indexOf("oats")).toBeLessThan(ranked.map((i) => i.id).indexOf("kale"));
  });
});
