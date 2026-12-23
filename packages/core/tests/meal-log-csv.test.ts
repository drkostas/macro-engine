import { describe, expect, it } from "vitest";
import { csvCell, ingredientsText, mealLogCsv } from "../src/meal-log-csv";

describe("csvCell", () => {
  it("quotes only what needs it, and doubles quotes inside", () => {
    expect(csvCell(null)).toBe("");
    expect(csvCell("oats")).toBe("oats");
    expect(csvCell("oats, milk")).toBe('"oats, milk"');
    expect(csvCell('the "big" one')).toBe('"the ""big"" one"');
    expect(csvCell("two\nlines")).toBe('"two\nlines"');
  });
});

describe("ingredientsText", () => {
  it("names each item with its grams, falling back to the ingredient id", () => {
    expect(ingredientsText([{ name: "Oats", grams: 80 }, { ingredient_id: "milk_2pct", grams: 200.04 }, { name: "Salt" }])).toBe(
      "Oats (80 g); milk_2pct (200 g); Salt",
    );
    expect(ingredientsText(null)).toBe("");
  });
});

describe("mealLogCsv", () => {
  it("writes a header and one line per meal, ending each line in CRLF", () => {
    const csv = mealLogCsv([
      {
        date: "2026-12-10",
        meal_slot: "breakfast",
        source: "preset",
        calories: 512.36,
        protein: "34.2",
        carbs: 60,
        fat: 12,
        fiber: null,
        notes: "after the run, hungry",
        weigh_method: null,
        logged_at: "2026-12-10T07:31:00Z",
        items: [{ name: "Oats", grams: 80 }, { name: "Greek yoghurt", grams: 200 }],
      },
    ]);
    expect(csv).toBe(
      "date,meal_slot,source,calories,protein,carbs,fat,fiber,notes,weigh_method,logged_at,ingredients\r\n" +
        '2026-12-10,breakfast,preset,512.4,34.2,60,12,,"after the run, hungry",,2026-12-10T07:31:00Z,Oats (80 g); Greek yoghurt (200 g)\r\n',
    );
  });

  it("keeps a Date's own calendar day instead of moving it to UTC", () => {
    const localMidnight = new Date(2026, 11, 10);
    expect(mealLogCsv([{ date: localMidnight, meal_slot: "lunch", calories: 1, protein: 1, carbs: 1, fat: 1 }]).split("\r\n")[1].slice(0, 10)).toBe("2026-12-10");
  });
});
