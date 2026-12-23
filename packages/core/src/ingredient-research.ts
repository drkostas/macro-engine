/**
 * Ingredient research: candidates for a food the user typed, one shape, no
 * LLM. This module holds the source-independent parts (the proposal shape,
 * the picker categories and their shrink priority, the macro sanity flags)
 * and the Open Food Facts search. A consumer with its own local food table
 * (soma's USDA rows) adds that source on its side and merges the lists.
 * An unknown macro stays null, never 0.
 */

import { autoCategorizeFood } from "./auto-categorize";

/** The picker's categories; shrink priority for auto-rebalance (carb 1, fat 2, protein 3, vegetable 999). */
export const CATEGORIES = ["carbs", "condiment", "dairy", "dessert", "drink", "fat", "fruit", "grain", "protein", "restaurant", "sauce", "snack", "supplement", "treat", "vegetable"] as const;
export type Category = (typeof CATEGORIES)[number];
export const SHRINK_BY_CATEGORY: Record<string, number> = {
  carbs: 1, grain: 1, fruit: 1, fat: 2, condiment: 2, sauce: 2, dairy: 2, dessert: 2, drink: 2, snack: 2, treat: 2, restaurant: 2,
  protein: 3, supplement: 3, vegetable: 999,
};

export interface Proposal {
  name: string;
  brand?: string | null;
  calories_per_100g: number | null;
  protein_per_100g: number | null;
  carbs_per_100g: number | null;
  fat_per_100g: number | null;
  fiber_per_100g: number | null;
  source: string;
  source_id: string;
  source_url: string;
  confidence: number;
  rationale: string;
  flags: string[];
}

export type Macros = Pick<Proposal, "calories_per_100g" | "protein_per_100g" | "carbs_per_100g" | "fat_per_100g" | "fiber_per_100g">;

/** Parse a number from a source's loose value; two decimals; null when absent or not finite. */
export function num(v: unknown): number | null {
  const n = typeof v === "string" ? Number(v) : (v as number);
  return typeof n === "number" && Number.isFinite(n) ? Math.round(n * 100) / 100 : null;
}

/**
 * The smallest disagreement worth flagging, in kcal.
 *
 * 4/4/9 are averages. USDA publishes food-specific Atwater factors and counts
 * fibre differently, so a low-kcal food can disagree with the averages by a few
 * kcal while being perfectly correct. Below this the percentage rule fires on
 * ordinary vegetables, and a flag that fires on raw spinach is one people learn
 * to ignore (#253).
 */
const KCAL_MISMATCH_FLOOR = 10;

/**
 * Flags a candidate whose macros don't add up: holes, or per-serving values
 * filed as per-100 g.
 *
 * The mismatch rule stays a 20% comparison against 4/4/9, because the error it
 * exists to catch is an order-of-magnitude one: a row claiming 100 kcal whose
 * macros compute to 250 is still flagged by a wide margin. What changed is the
 * bottom end. The floor is absolute now, and a disagreement that fibre explains
 * is not a disagreement.
 */
export function sanityFlags(p: Macros): string[] {
  const flags: string[] = [];
  for (const k of ["calories_per_100g", "protein_per_100g", "carbs_per_100g", "fat_per_100g", "fiber_per_100g"] as const) {
    if (p[k] == null) flags.push(`missing:${k.replace("_per_100g", "")}`);
  }
  if (p.calories_per_100g != null && p.protein_per_100g != null && p.carbs_per_100g != null && p.fat_per_100g != null) {
    const kcal = p.calories_per_100g;
    const est = 4 * p.protein_per_100g + 4 * p.carbs_per_100g + 9 * p.fat_per_100g;
    const tolerance = Math.max(0.2 * kcal, KCAL_MISMATCH_FLOOR);
    let mismatch = Math.abs(est - kcal) > tolerance;

    // USDA carbohydrate is by difference, so it already contains the fibre, and
    // fibre yields about 2 kcal/g rather than 4. Counting it that way is what
    // reconciles most vegetables: raw spinach computes to 29.5 by plain 4/4/9
    // against a published 23, and to 25.1 once fibre is counted at its own rate.
    if (mismatch && p.fiber_per_100g != null) {
      const fibre = p.fiber_per_100g;
      // Clamped: a row whose fibre exceeds its carbohydrate is itself wrong, and
      // must not be rescued by a negative term.
      const digestibleCarbs = Math.max(p.carbs_per_100g - fibre, 0);
      const estWithFibre = 4 * p.protein_per_100g + 4 * digestibleCarbs + 9 * p.fat_per_100g + 2 * fibre;
      if (Math.abs(estWithFibre - kcal) <= tolerance) mismatch = false;
    }

    if (mismatch) flags.push("kcal_macro_mismatch");
  }
  return flags;
}

export interface OffProduct { code?: string; product_name?: string; brands?: string | string[]; nutriments?: Record<string, unknown> }

export interface OpenFoodFactsOptions {
  /** Max results. Default 6. */
  limit?: number;
  /** Per-request timeout. Default 8000 ms. */
  timeoutMs?: number;
  /** Identifies the caller to Open Food Facts (they ask for it). */
  userAgent?: string;
  fetchImpl?: typeof fetch;
}

const DEFAULT_UA = "macro-engine-core (https://github.com/drkostas/macro-engine; ingredient research)";

function withTimeout(ms: number): AbortSignal {
  const c = new AbortController();
  const t = setTimeout(() => c.abort(), ms);
  (t as unknown as { unref?: () => void }).unref?.(); // Node: do not keep the process alive for the timeout
  return c.signal;
}

/** Open Food Facts: the search-a-licious service first (fast, reliable), the legacy cgi search as fallback (it 503s under load). */
export async function offProducts(query: string, o: Required<OpenFoodFactsOptions>): Promise<OffProduct[]> {
  const fields = "code,product_name,brands,nutriments";
  const headers = { "User-Agent": o.userAgent };
  try {
    const r = await o.fetchImpl(`https://search.openfoodfacts.org/search?q=${encodeURIComponent(query)}&page_size=${o.limit}&fields=${fields}`, { headers, signal: withTimeout(o.timeoutMs) });
    if (r.ok) { const d = (await r.json()) as { hits?: OffProduct[] }; if (d.hits?.length) return d.hits; }
  } catch { /* fall through to the legacy search */ }
  const r = await o.fetchImpl(`https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(query)}&search_simple=1&action=process&json=1&page_size=${o.limit}&fields=${fields}`, { headers, signal: withTimeout(o.timeoutMs) });
  if (!r.ok) throw new Error(`Open Food Facts HTTP ${r.status}`);
  return ((await r.json()) as { products?: OffProduct[] }).products ?? [];
}

/** Turn one Open Food Facts product into a proposal, or null when it is not a candidate (no name, no code, no kcal). */
export function proposalFromOff(pr: OffProduct): Proposal | null {
  const n = pr.nutriments ?? {};
  const name = (pr.product_name ?? "").trim();
  const kcal = num(n["energy-kcal_100g"]);
  if (!name || !pr.code || kcal == null) return null;
  const brand = Array.isArray(pr.brands) ? pr.brands.filter(Boolean).join(", ") : pr.brands ? String(pr.brands) : null;
  const p: Macros & { name: string; brand: string | null } = {
    name, brand: brand || null,
    calories_per_100g: kcal, protein_per_100g: num(n["proteins_100g"]), carbs_per_100g: num(n["carbohydrates_100g"]),
    fat_per_100g: num(n["fat_100g"]), fiber_per_100g: num(n["fiber_100g"]),
  };
  const flags = sanityFlags(p);
  const complete = !flags.some((f) => f.startsWith("missing:"));
  return {
    ...p,
    source: "off",
    source_id: String(pr.code),
    source_url: `https://world.openfoodfacts.org/product/${pr.code}`,
    confidence: complete ? 0.6 : 0.45,
    rationale: `Open Food Facts${p.brand ? ` (${p.brand})` : ""}, community-entered label data per 100 g`,
    flags,
  };
}

export async function searchOpenFoodFacts(query: string, options: OpenFoodFactsOptions = {}): Promise<Proposal[]> {
  const o: Required<OpenFoodFactsOptions> = { limit: options.limit ?? 6, timeoutMs: options.timeoutMs ?? 8000, userAgent: options.userAgent ?? DEFAULT_UA, fetchImpl: options.fetchImpl ?? fetch };
  const out: Proposal[] = [];
  for (const pr of await offProducts(query, o)) { const p = proposalFromOff(pr); if (p) out.push(p); }
  return out;
}

/**
 * The digits of a scanned or typed barcode, or null when it cannot be one. Spaces and hyphens are
 * dropped; what is left must be 7 to 14 digits (UPC-E up to GTIN-14). The leading zeros are left
 * alone, because Open Food Facts adds them on its side and asks callers not to, and the check digit
 * is not enforced, because some producers print codes that fail it.
 */
export function cleanBarcode(input: string): string | null {
  const digits = input.replace(/[\s-]/g, "");
  return /^\d{7,14}$/.test(digits) ? digits : null;
}

/**
 * What a barcode lookup found. `found` carries the product as a proposal, `no_nutrition` a product
 * whose label has no calories (so nothing to log from it), and `not_found` a code Open Food Facts
 * does not have. A network failure or a server error is thrown, never reported as not found.
 */
export type BarcodeLookup =
  | { status: "found"; code: string; proposal: Proposal }
  | { status: "no_nutrition"; code: string; name: string | null; source_url: string }
  | { status: "not_found"; code: string };

/** One product from Open Food Facts by its barcode (`/api/v2/product/{code}.json`). */
export async function lookupBarcode(input: string, options: Omit<OpenFoodFactsOptions, "limit"> = {}): Promise<BarcodeLookup> {
  const code = cleanBarcode(input);
  if (code === null) throw new RangeError(`not a barcode: ${JSON.stringify(input)}`);
  const fetchImpl = options.fetchImpl ?? fetch;
  const r = await fetchImpl(`https://world.openfoodfacts.org/api/v2/product/${code}.json?fields=code,product_name,brands,nutriments`, {
    headers: { "User-Agent": options.userAgent ?? DEFAULT_UA },
    signal: withTimeout(options.timeoutMs ?? 8000),
  });
  if (r.status === 404) return { status: "not_found", code };
  if (!r.ok) throw new Error(`Open Food Facts HTTP ${r.status}`);
  const d = (await r.json()) as { status?: number; product?: OffProduct };
  if (d.status !== 1 || !d.product) return { status: "not_found", code };
  const product: OffProduct = { ...d.product, code: d.product.code ?? code };
  const proposal = proposalFromOff(product);
  if (proposal) return { status: "found", code, proposal };
  const name = (product.product_name ?? "").trim() || null;
  return { status: "no_nutrition", code, name, source_url: `https://world.openfoodfacts.org/product/${product.code}` };
}

/* ── The client half: naming a candidate, one-tap defaults, and the order the picker shows the
 *    catalog in. Shared so soma's app and web (and any other consumer) judge a candidate and
 *    rank the list the same way (soma#932, macro-engine#251). ─────────────────────────────── */

/** The source name of an ingredient whose macros were estimated by a model rather than read
 *  from a food table. Consumers mark these ("est.") wherever the ingredient is shown. */
export const ESTIMATE_SOURCE = "claude";

/** A catalog row as a picker sees it: identity plus, when the API supplies them, how it has been used. */
export interface CatalogIngredient {
  id: string;
  name: string;
  category?: string | null;
  /** Times the ingredient appears in the meal log. */
  use_count?: number | null;
  /** ISO date (YYYY-MM-DD) of the last meal that used it. */
  last_used?: string | null;
  /** Preset meals that name it. */
  in_presets?: number | null;
  is_favorite?: boolean | null;
  source?: string | null;
  confidence?: number | null;
}

/** True when the ingredient's macros came from an estimate (see ESTIMATE_SOURCE). */
export function isEstimated(ing: Pick<CatalogIngredient, "source">): boolean {
  return ing.source === ESTIMATE_SOURCE;
}

/** A catalog id from a food name: ASCII, lower case, a-z 0-9 and underscore, at most 60 chars. */
export function slugify(name: string): string {
  return name.toLowerCase().normalize("NFKD").replace(/[^\x00-\x7f]/g, "").replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 60);
}

/** The category the macros per 100 g suggest, through `autoCategorizeFood`, in this module's
 *  categories. Null when a macro is unknown (an unknown is not 0) or the macros point nowhere. */
export function categoryFromMacros(m: Macros): Category | null {
  const { calories_per_100g: calories, protein_per_100g: protein, carbs_per_100g: carbs, fat_per_100g: fat } = m;
  if (calories == null || protein == null || carbs == null || fat == null) return null;
  const c = autoCategorizeFood({ calories, protein, carbs, fat, fiber: m.fiber_per_100g ?? undefined });
  // Every category autoCategorizeFood names is one of CATEGORIES except its catch-all, "other".
  return c === "other" ? null : c;
}

/** The picker category a food name suggests. When the name matches nothing and the macros per
 *  100 g are known, the category they suggest; "snack" after that. Dairy and protein are tested
 *  before vegetable so "cottage cheese with peppers" stays dairy. */
export function guessCategory(name: string, macros?: Macros): Category {
  const byName = categoryFromName(name);
  return byName ?? (macros ? categoryFromMacros(macros) : null) ?? "snack";
}

function categoryFromName(name: string): Category | null {
  const n = name.toLowerCase();
  if (/\b(?:kefir|yog|milk|cheese|skyr|quark|cottage|feta|halloumi)/.test(n)) return "dairy";
  if (/\b(?:chicken|beef|pork|turkey|fish|salmon|tuna|egg(?!plant)|tofu|whey|shrimp|lamb|sardine|cod\b)/.test(n)) return "protein";
  if (/\b(?:rice|pasta|bread|oat|potato|quinoa|noodle|tortilla|cereal|pita\b|couscous|bulgur)/.test(n)) return "carbs";
  if (/\b(?:apple|banana|berr|orange|grape|mango|melon|kiwi|pear|peach|fig\b|date\b|cherr|plum|apricot)/.test(n)) return "fruit";
  if (/\b(?:oil|butter|nut|walnut|hazelnut|cashew|pistachio|almond|peanut|avocado|seed|tahini|olive)/.test(n)) return "fat";
  if (/\b(?:broccoli|spinach|tomato|lettuce|pepper|onion|carrot|cucumber|zucchini|salad|vegetable|cabbage|kale|leek|mushroom|eggplant|aubergine|courgette)/.test(n)) return "vegetable";
  if (/\b(?:sauce|dressing|ketchup|mayo|mustard|tzatziki)/.test(n)) return "sauce";
  if (/\b(?:juice|coffee|tea\b|soda|cola|beer|wine|drink)/.test(n)) return "drink";
  if (/\b(?:chocolate|cake|cookie|biscuit|ice cream|pastry|baklava)/.test(n)) return "dessert";
  return null;
}

/** True only when all five per-100 g macros are known: an unknown is not 0, and a one-tap confirm
 *  must not invent one. A candidate that fails this goes through the edit form instead. */
export function canQuickAdd(p: Macros): boolean {
  return p.calories_per_100g != null && p.protein_per_100g != null && p.carbs_per_100g != null && p.fat_per_100g != null && p.fiber_per_100g != null;
}

export interface QuickAddDefaults {
  id: string;
  name: string;
  category: Category;
  is_raw: boolean;
  unit: string;
  grams_per_unit: number | null;
}

/** The defaults a one-tap confirm sends: the source's name (brand in parentheses), an id from the
 *  name, a guessed category (from the name, else from the macros when given), weighed as eaten
 *  (is_raw false), in grams. Owner edits win over these in the edit form; the catalog can be
 *  corrected later. */
export function quickAddDefaults(p: Pick<Proposal, "name" | "brand"> & Partial<Macros>): QuickAddDefaults {
  const base = p.name.trim();
  const name = (p.brand ? `${base} (${p.brand.trim()})` : base).slice(0, 120);
  const id = slugify(base) || "ingredient";
  const macros: Macros = {
    calories_per_100g: p.calories_per_100g ?? null,
    protein_per_100g: p.protein_per_100g ?? null,
    carbs_per_100g: p.carbs_per_100g ?? null,
    fat_per_100g: p.fat_per_100g ?? null,
    fiber_per_100g: p.fiber_per_100g ?? null,
  };
  return { id, name, category: guessCategory(base, macros), is_raw: false, unit: "g", grams_per_unit: null };
}

const matchPos = (name: string, q: string): number => {
  const i = name.toLowerCase().indexOf(q);
  return i < 0 ? Number.POSITIVE_INFINITY : i;
};
/** 0 = used before (meal log), 1 = in a preset or a favourite, 2 = the rest. */
const tier = (ing: CatalogIngredient): number => {
  if (ing.last_used || (ing.use_count ?? 0) > 0) return 0;
  if ((ing.in_presets ?? 0) > 0 || ing.is_favorite) return 1;
  return 2;
};

/** The ingredients that have been used before, most recent first (for a "Recently used" group). */
export function recentlyUsed<T extends CatalogIngredient>(list: T[], limit = 8): T[] {
  return list.filter((i) => tier(i) === 0).sort(byRecency).slice(0, limit);
}

/** The ingredients marked as favourites, by name (for a "Favourites" group at the top of a picker). */
export function favouriteIngredients<T extends CatalogIngredient>(list: T[]): T[] {
  return list.filter((i) => i.is_favorite === true).sort((a, b) => a.name.localeCompare(b.name));
}

/**
 * The list with one ingredient's favourite mark set, as a new list. The other rows are the same
 * objects, so a picker can show the change at once and put the old list back if saving it fails.
 */
export function withFavourite<T extends CatalogIngredient>(list: T[], id: string, favourite: boolean): T[] {
  return list.map((i) => (i.id === id && Boolean(i.is_favorite) !== favourite ? { ...i, is_favorite: favourite } : i));
}

const byRecency = (a: CatalogIngredient, b: CatalogIngredient): number =>
  (b.last_used ?? "").localeCompare(a.last_used ?? "") || (b.use_count ?? 0) - (a.use_count ?? 0) || a.name.localeCompare(b.name);

/**
 * The picker's order for a typed query (or for the whole catalog when the query is empty):
 * the ones already used first (most recent first), then the ones a preset or a favourite names,
 * then the rest; inside a tier a match at the start of the name beats one in the middle, then the
 * name. Filters by the query as a case-insensitive substring of the name.
 */
export function rankIngredients<T extends CatalogIngredient>(list: T[], query: string): T[] {
  const q = query.trim().toLowerCase();
  const hits = q ? list.filter((i) => i.name.toLowerCase().includes(q)) : [...list];
  return hits.sort((a, b) => {
    const t = tier(a) - tier(b);
    if (t) return t;
    if (tier(a) === 0) return byRecency(a, b);
    if (tier(a) === 1) { const d = (b.in_presets ?? 0) - (a.in_presets ?? 0); if (d) return d; }
    if (q) { const d = matchPos(a.name, q) - matchPos(b.name, q); if (d) return d; }
    return a.name.localeCompare(b.name);
  });
}
