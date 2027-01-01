/** The geometry of a line over time. The units are the pixels of the drawing. */
export interface Chart {
  /** The line through all points. */
  line: string;
  points: [number, number][];
  /** A few round values with their height in the drawing, from the lowest up. */
  ticks: { value: number; y: number }[];
}

const r = (n: number) => +n.toFixed(2);

export function chart(values: number[], width: number, height: number): Chart {
  if (values.length === 0) return { line: "", points: [], ticks: [] };
  const [low, high] = [Math.min(...values), Math.max(...values)];
  // A flat line still needs a scale, and it then lies in the middle.
  const span = high - low || Math.max(Math.abs(high) * 0.02, 1);
  const rough = span / 2;
  const ten = 10 ** Math.floor(Math.log10(rough));
  const step = ten * ([1, 2, 5, 10].find((n) => n * ten >= rough) ?? 10);
  const from = Math.floor((low === high ? low - span : low) / step) * step;
  const to = Math.ceil((low === high ? high + span : high) / step) * step;
  const y = (v: number) => r(height - ((v - from) / (to - from)) * height);
  const points = values.map((v, i): [number, number] => [r(values.length === 1 ? width / 2 : (i / (values.length - 1)) * width), y(v)]);
  const ticks = Array.from({ length: Math.round((to - from) / step) + 1 }, (_, i) => from + i * step).map((value) => ({ value: +value.toFixed(6), y: y(value) }));
  return { line: points.map(([x, yy], i) => `${i ? "L" : "M"}${x},${yy}`).join(""), points, ticks };
}
