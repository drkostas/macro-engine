/* eslint-disable @typescript-eslint/array-type */
/*
 * From here on this file is web/lib/look/sandwich.ts of the website, word for word. The two belong together,
 * so a change is made in both. look/same.test.mjs compares them.
 */
/**
 * The sandwich. Each layer is a meal of the day, or a food of one meal, and its height is its calories.
 *
 * Everything here is plain geometry without a page around it. The units are the pixels of the drawing,
 * the top of the upper bread is at 0, and the picture is as tall as its layers need.
 */

export type Shape = "slab" | "plain" | "lettuce" | "tomato" | "cheese" | "meat" | "waves";

export interface Filling {
  kcal: number;
  shape: Shape;
}

export interface Size {
  /** The width of the bread. */
  bread: number;
  /** How far a layer looks out of the bread, on each side. */
  out: number;
  gap: number;
  bottom: number;
  top: number;
  /** The lowest layer that still has room for its name. */
  least: number;
  /** The height of all layers together when they reach the goal. */
  room: number;
  /** How many waves a leaf of lettuce has. */
  waves: number;
  letters: number;
}

export const PHONE: Size = { bread: 306, out: 9, gap: 4, bottom: 40, top: 66, least: 27, room: 270, waves: 9, letters: 14.5 };
export const WIDE: Size = { bread: 560, out: 16, gap: 6, bottom: 54, top: 92, least: 34, room: 300, waves: 13, letters: 19 };

/** Room at the sides for the line around a layer that was not eaten yet. */
const MARGIN = 2;

export interface Drawn {
  /** The outline of the layer. */
  d: string;
  top: number;
  height: number;
  /** The middle of the part in which the name stands. */
  name: number;
}

export interface Sandwich {
  width: number;
  height: number;
  lower: string;
  upper: string;
  seeds: Array<[number, number]>;
  /** In the order of the fillings, so the first one lies on the lower bread. */
  layers: Drawn[];
}

/**
 * The height of each layer. Together they fill `room` when they reach the goal. When more than the goal
 * is there, all of it has to fit in the same room, so every layer gets lower. A small layer never gets
 * lower than `least`, and the higher ones give it the room. Only when nobody has room to give does the
 * sandwich grow.
 */
export function heights(kcals: number[], goal: number, room: number, least: number | number[]): number[] {
  const floor = kcals.map((_, i) => (Array.isArray(least) ? least[i] : least));
  const size = kcals.map((k) => (Number.isFinite(k) && k > 0 ? k : 0));
  const total = size.reduce((a, b) => a + b, 0);
  const scale = room / Math.max(goal, total, 1);
  const natural = size.map((k) => k * scale);
  const sum = (hs: number[]) => hs.reduce((a, b) => a + b, 0);

  let out = natural.map((h, i) => Math.max(h, floor[i]));
  if (sum(out) <= room) return out;

  const low = natural.map((h, i) => h <= floor[i]);
  for (;;) {
    const taken = floor.reduce((a, h, i) => a + (low[i] ? h : 0), 0);
    const rest = size.reduce((a, k, i) => a + (low[i] ? 0 : k), 0);
    if (rest === 0) return floor;
    const share = Math.max(0, room - taken) / rest;
    const late = size.findIndex((k, i) => !low[i] && k * share < floor[i]);
    out = size.map((k, i) => (low[i] ? floor[i] : k * share));
    if (late < 0) return out;
    low[late] = true;
  }
}

const r = (n: number) => +n.toFixed(2);

/** The outline of one layer between `top` and `top + h`. `name` is where its words stand. */
export function outline(shape: Shape, x: number, top: number, h: number, size: Size): { d: string; name: number } {
  const { bread: w, out: e, waves } = size;
  const full = w + 2 * e;
  const left = x - e;
  const end = top + h;
  const middle = top + h / 2;
  switch (shape) {
    case "lettuce": {
      const s = full / waves;
      // A low leaf has shallow waves, or they run into its name.
      const deep = Math.min(h * 0.22, 20, Math.max(4, h - size.letters * 1.5));
      const leaf = Array.from({ length: waves }, () => `q${r(-s / 2)},${r(deep * 2)} ${r(-s)},0`).join("");
      return { d: `M${r(left)},${r(top)}h${r(full)}V${r(end - deep)}${leaf}Z`, name: top + (h - deep * 0.6) / 2 };
    }
    case "waves": {
      const s = full / waves;
      const high = Math.min(h * 0.22, 12, Math.max(4, h - size.letters * 1.5));
      const hills = Array.from({ length: waves }, () => `q${r(-s / 2)},${r(-high * 2)} ${r(-s)},0`).join("");
      return { d: `M${r(left)},${r(end)}h${r(full)}V${r(top + high)}${hills}Z`, name: top + (h + high * 0.6) / 2 };
    }
    case "tomato": {
      const side = Math.min(h / 2, 2 * e);
      const inner = w - 2 * e;
      return {
        d: `M${r(x + e)},${r(end)}h${r(inner)}q${r(side)},${r(-h / 2)} 0,${r(-h)}h${r(-inner)}q${r(-side)},${r(h / 2)} 0,${r(h)}Z`,
        name: middle,
      };
    }
    case "cheese": {
      // The name needs a flat part, and only what is left of the height hangs down.
      const flat = Math.min(h, Math.max(h * 0.5, size.least - 2));
      const hang = h - flat;
      return {
        d:
          `M${r(left)},${r(top)}h${r(full)}v${r(flat)}h${r(-w * 0.16)}l${r(-w * 0.1)},${r(hang)}l${r(-w * 0.1)},${r(-hang)}` +
          `h${r(-w * 0.22)}l${r(-w * 0.08)},${r(hang * 0.72)}l${r(-w * 0.08)},${r(-hang * 0.72)}H${r(left)}Z`,
        name: top + flat / 2,
      };
    }
    case "meat": {
      const c = Math.min(14, h / 2);
      return {
        d:
          `M${r(left + c)},${r(end)}h${r(full - 2 * c)}q${r(c)},0 ${r(c)},${r(-c)}v${r(-(h - 2 * c))}q0,${r(-c)} ${r(-c)},${r(-c)}` +
          `h${r(-(full - 2 * c))}q${r(-c)},0 ${r(-c)},${r(c)}v${r(h - 2 * c)}q0,${r(c)} ${r(c)},${r(c)}Z`,
        name: middle,
      };
    }
    case "plain":
      return { d: `M${r(x)},${r(end)}h${r(w)}v${r(-h)}h${r(-w)}Z`, name: middle };
    default:
      return { d: `M${r(left)},${r(end)}h${r(full)}v${r(-h)}h${r(-full)}Z`, name: middle };
  }
}

/** The whole picture. `goal` is what fills the sandwich, in calories. */
export function sandwich(fillings: Filling[], goal: number, size: Size): Sandwich {
  const { bread: w, out, gap, top: th, bottom: bt, least, room } = size;
  const x = out + MARGIN;
  const hs = heights(
    fillings.map((f) => f.kcal),
    goal,
    room,
    // Cheese needs a little more, or nothing of it hangs down.
    fillings.map((f) => (f.shape === "cheese" ? least + 9 : least)),
  );
  const height = th + gap + hs.reduce((a, h) => a + h + gap, 0) + bt + MARGIN;
  const floor = height - bt - MARGIN;

  let y = floor;
  const layers = hs.map((h, i) => {
    const top = y - gap - h;
    y = top;
    const { d, name } = outline(fillings[i].shape, x, top, h, size);
    return { d, top, height: h, name };
  });

  const curve = bt * 0.55;
  return {
    width: w + 2 * x,
    height,
    lower: `M${r(x)},${r(floor)}h${w}v${r(bt - curve)}q0,${r(curve)} ${r(-curve)},${r(curve)}h${r(-(w - 2 * curve))}q${r(-curve)},0 ${r(-curve)},${r(-curve)}Z`,
    upper: `M${r(x)},${th}h${w}c0,${-th} ${r(-w * 0.22)},${-th} ${r(-w * 0.5)},${-th}s${r(-w * 0.5)},0 ${r(-w * 0.5)},${th}Z`,
    seeds: [[-0.24, 0.45], [-0.12, 0.68], [0, 0.5], [0.12, 0.7], [0.24, 0.46]].map(([u, v]) => [r(x + w / 2 + u * w), r(th - th * v)]),
    layers,
  };
}

/** About how wide a text is in the letters of the app, a little too wide rather than too narrow. */
export const textWidth = (text: string, letters: number) =>
  [...text].reduce((n, c) => n + ("iljtfrI.,' ".includes(c) ? 0.33 : "mwMW".includes(c) ? 0.9 : 0.6), 0) * letters;

/** A name and its number in one line. A name that is too long loses its end, and the number stays. */
export function label(name: string, value: string, room: number, letters: number): string {
  const end = value ? `, ${value}` : "";
  if (textWidth(name + end, letters) <= room) return name + end;
  let short = name;
  while (short.length > 1 && textWidth(`${short}…${end}`, letters) > room) short = short.slice(0, -1);
  return `${short.replace(/[\s,]+$/, "")}…${end}`;
}

/** The layer that a food is, by the kind of food. */
export function foodShape(category: string | undefined): Shape {
  switch (category) {
    case "protein":
      return "meat";
    case "carbs":
    case "grain":
      return "waves";
    case "dairy":
      return "cheese";
    case "vegetable":
      return "lettuce";
    case "fat":
    case "fruit":
    case "sauce":
      return "tomato";
    default:
      return "slab";
  }
}
