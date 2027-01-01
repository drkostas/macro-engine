/*
 * From here on this file is web/lib/look/day.ts of the website, word for word. The two belong together,
 * so a change is made in both. look/same.test.mjs compares them.
 */
import type { Shape } from "./sandwich";

/** What the picture of a day says, worked out from the plan of that day. */

export const SLOT_LABELS: Record<string, string> = {
  breakfast: "Breakfast",
  lunch: "Lunch",
  dinner: "Dinner",
  pre_sleep: "Pre-Sleep",
};

const SLOT_SHAPES: Record<string, Shape> = { breakfast: "slab", lunch: "lettuce", dinner: "cheese", pre_sleep: "plain" };

/** With a comma for the thousands, and never "-0". */
export const number = (n: number) => (Math.round(n) || 0).toLocaleString("en-US");

/** Eaten is filled, next is the one to eat now, later is an outline. */
export type State = "eaten" | "next" | "later";

export interface DayLayer {
  slot: string;
  name: string;
  kcal: number;
  state: State;
  shape: Shape;
}

export interface DayFacts {
  slots: readonly string[];
  /** Calories of the meals that were logged in a slot. A slot without an entry was not eaten. */
  eaten: Record<string, number>;
  /** Calories of the meals that are planned in a slot. */
  planned?: Record<string, number>;
  /** Calories of a meal that is being put together and not logged yet. */
  drafts?: Record<string, number>;
  /** What the plan gives a slot that is still open. */
  budgets: Record<string, number>;
  skipped: readonly string[];
  closed: boolean;
}

/** The first slot that is neither eaten nor skipped. */
export const nextSlot = ({ slots, eaten, skipped, closed }: DayFacts): string | null =>
  closed ? null : (slots.find((s) => eaten[s] === undefined && !skipped.includes(s)) ?? null);

/**
 * The meals of a day from the lower bread up. A skipped meal is not in the sandwich. On a closed day
 * only what was eaten is in it, because nothing comes any more.
 */
export function dayLayers(day: DayFacts): DayLayer[] {
  const next = nextSlot(day);
  return day.slots
    .filter((slot) => day.eaten[slot] !== undefined || (!day.closed && !day.skipped.includes(slot)))
    .map((slot) => {
      const done = day.eaten[slot];
      const draft = day.drafts?.[slot] ?? 0;
      const open = draft || day.planned?.[slot] || day.budgets[slot] || 0;
      return {
        slot,
        name: SLOT_LABELS[slot] ?? slot,
        kcal: Math.round(done === undefined ? open : done + draft),
        state: done !== undefined ? "eaten" : slot === next ? "next" : "later",
        shape: SLOT_SHAPES[slot] ?? "slab",
      };
    });
}

/** The large words of the page. */
export const leftWords = (left: number) => (Math.round(left) >= 0 ? `${number(left)} left` : `${number(-left)} over`);
