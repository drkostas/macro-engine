import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/** The website keeps the same geometry and the same words in web/lib/look. A copy that differs would draw another sandwich. */
const SITE = path.resolve(import.meta.dirname, "../../../web/lib/look");

describe.skipIf(!existsSync(SITE))("the copies of the website's files", () => {
  it.each(["sandwich.ts", "day.ts"])("%s is the same word for word", (name) => {
    const ours = readFileSync(path.join(import.meta.dirname, name), "utf8");
    expect(ours.slice(ours.indexOf("*/\n", ours.indexOf("word for word")) + 3)).toBe(readFileSync(path.join(SITE, name), "utf8"));
  });
});
