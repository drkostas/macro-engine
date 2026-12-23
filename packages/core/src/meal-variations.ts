/**
 * Side-by-side versions of one meal before it is logged: chicken with rice next to chicken with
 * potatoes, each with its own portions, so a person can compare them against the meal's budget and
 * log the one they choose.
 *
 * The state is a plain value and every change returns a new one, so a UI keeps it in its own state
 * and the rules (one variation always exists, the active one is always one of them, an id is never
 * reused) hold in every app. A variation holds whatever portion type the app uses, as long as each
 * portion carries its macros.
 */

/** What a portion must carry for its variation's totals. */
export interface PortionMacros {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber?: number | null;
}

export interface Variation<P> {
  id: string;
  /** A name the person typed. Empty means the name is derived from the portions. */
  name: string;
  portions: P[];
}

export interface VariationSet<P> {
  variations: Variation<P>[];
  activeId: string;
  /** The number the next new variation's id is made from; ids are never reused. */
  nextId: number;
}

export interface VariationTotals {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
}

/** A variation within this many kcal of the budget is on target. */
export const VARIATION_TOLERANCE_KCAL = 50;
/** More variations than this stop being a comparison. */
export const MAX_VARIATIONS = 4;

const idFor = (n: number) => `v${n}`;

/** A set with one variation holding these portions, active. */
export function startVariations<P>(portions: P[] = []): VariationSet<P> {
  return { variations: [{ id: idFor(1), name: "", portions: [...portions] }], activeId: idFor(1), nextId: 2 };
}

/** The active variation (the first one if the active id is somehow missing). */
export function activeVariation<P>(set: VariationSet<P>): Variation<P> {
  return set.variations.find((v) => v.id === set.activeId) ?? set.variations[0];
}

/**
 * A new variation, made active. With no portions given it starts as a copy of the active one,
 * because the usual comparison changes one food and keeps the rest. Past MAX_VARIATIONS the set is
 * returned unchanged.
 */
export function addVariation<P>(set: VariationSet<P>, portions?: P[]): VariationSet<P> {
  if (set.variations.length >= MAX_VARIATIONS) return set;
  const id = idFor(set.nextId);
  const start = portions ?? activeVariation(set).portions;
  return {
    variations: [...set.variations, { id, name: "", portions: [...start] }],
    activeId: id,
    nextId: set.nextId + 1,
  };
}

/** Make another variation active. An id that is not in the set changes nothing. */
export function switchVariation<P>(set: VariationSet<P>, id: string): VariationSet<P> {
  if (id === set.activeId || !set.variations.some((v) => v.id === id)) return set;
  return { ...set, activeId: id };
}

/** Replace the active variation's portions (after a portion is edited, added or removed). */
export function setActivePortions<P>(set: VariationSet<P>, portions: P[]): VariationSet<P> {
  const active = activeVariation(set);
  return { ...set, variations: set.variations.map((v) => (v.id === active.id ? { ...v, portions: [...portions] } : v)) };
}

/** Name a variation. A blank name goes back to the derived one. */
export function renameVariation<P>(set: VariationSet<P>, id: string, name: string): VariationSet<P> {
  return { ...set, variations: set.variations.map((v) => (v.id === id ? { ...v, name: name.trim() } : v)) };
}

/**
 * Drop a variation. The last one is never dropped. When the active one goes, its neighbour (the
 * one after it, or the one before when it was last) becomes active.
 */
export function removeVariation<P>(set: VariationSet<P>, id: string): VariationSet<P> {
  const i = set.variations.findIndex((v) => v.id === id);
  if (i < 0 || set.variations.length <= 1) return set;
  const variations = set.variations.filter((v) => v.id !== id);
  const activeId = set.activeId === id ? variations[Math.min(i, variations.length - 1)].id : set.activeId;
  return { ...set, variations, activeId };
}

/** The sum of a variation's portions, rounded to whole units. */
export function variationTotals(portions: readonly PortionMacros[]): VariationTotals {
  const t = portions.reduce<VariationTotals>(
    (s, p) => ({
      calories: s.calories + (Number(p.calories) || 0),
      protein: s.protein + (Number(p.protein) || 0),
      carbs: s.carbs + (Number(p.carbs) || 0),
      fat: s.fat + (Number(p.fat) || 0),
      fiber: s.fiber + (Number(p.fiber) || 0),
    }),
    { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 },
  );
  return {
    calories: Math.round(t.calories),
    protein: Math.round(t.protein),
    carbs: Math.round(t.carbs),
    fat: Math.round(t.fat),
    fiber: Math.round(t.fiber),
  };
}

/**
 * The name to show for a variation: the one typed, else the two foods that carry the most calories
 * ("Chicken & Rice"), else "Variation N" for an empty one. `nameOf` gives a portion's display name.
 */
export function variationName<P extends PortionMacros>(v: Variation<P>, index: number, nameOf: (p: P) => string): string {
  if (v.name) return v.name;
  const top = [...v.portions]
    .sort((a, b) => (Number(b.calories) || 0) - (Number(a.calories) || 0))
    .map(nameOf)
    .filter((n) => n && n.trim())
    .slice(0, 2);
  if (top.length === 0) return `Variation ${index + 1}`;
  return top.join(" & ");
}

export type BudgetStatus = "on" | "over" | "under";

export interface BudgetDelta {
  /** Calories minus the budget, rounded. */
  delta: number;
  status: BudgetStatus;
  /** "on", "+120" or "-80". */
  label: string;
}

/** How a variation's calories sit against the meal's budget. Within the tolerance it is on target. */
export function budgetDelta(calories: number, budget: number, tolerance = VARIATION_TOLERANCE_KCAL): BudgetDelta {
  const delta = Math.round((Number(calories) || 0) - (Number(budget) || 0));
  if (Math.abs(delta) <= tolerance) return { delta, status: "on", label: delta === 0 ? "on" : `${delta > 0 ? "+" : ""}${delta}` };
  return delta > 0 ? { delta, status: "over", label: `+${delta}` } : { delta, status: "under", label: String(delta) };
}
