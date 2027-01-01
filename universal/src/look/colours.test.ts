import { expect, it } from "vitest";
import colours from "./colours.json";

const light = (hex: string) =>
  [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).reduce((sum, v, i) => sum + [0.2126, 0.7152, 0.0722][i] * (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4), 0);
const contrast = (a: string, b: string) => {
  const [low, high] = [light(a), light(b)].sort((x, y) => x - y);
  return (high + 0.05) / (low + 0.05);
};

it("keeps every word readable on every ground that it stands on", () => {
  const pairs = [
    ...(["on", "soft", "green", "hot", "alarm"] as const).flatMap((word) => (["plum", "floor", "raised"] as const).map((ground) => [word, ground] as const)),
    ...(["green", "green-2", "green-3", "hot", "on", "bread"] as const).map((ground) => ["ink", ground] as const),
    ["on", "line"] as const,
  ];
  expect(pairs.filter(([word, ground]) => contrast(colours[word], colours[ground]) < 4.5)).toEqual([]);
});
