"use client";

import { useState, useEffect, useRef, useMemo } from "react";
import { autoCategorizeFood, type FoodCategory } from "@/lib/auto-categorize";
import type { Ingredient } from "@/lib/portion-solver";
import { Choice } from "./look/parts";

interface IngredientPickerProps {
  ingredients: Ingredient[];
  selected: Set<string>;
  onToggle: (ing: Ingredient) => void;
  onAddUsda: (food: UsdaFood) => void;
  presets: PresetMeal[];
  onLoadPreset: (preset: PresetMeal) => void;
  /** Recently used ingredient IDs (most recent first) */
  recentIds?: string[];
}

interface UsdaFood {
  id: number;
  name: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number | null;
  serving_size_g: number | null;
  db_source: string;
}

export interface PresetMeal {
  id: string;
  name: string;
  total_calories: number;
  total_protein: number;
  items: Record<string, unknown>;
  tags?: string[];
}

const CATEGORY_ORDER: FoodCategory[] = [
  "protein", "carbs", "vegetable", "fat", "dairy", "fruit", "sauce", "supplement", "other",
];

const CATEGORY_LABELS: Record<string, string> = {
  protein: "Protein", carbs: "Carbs", fat: "Fats", dairy: "Dairy",
  vegetable: "Vegetables", fruit: "Fruit", sauce: "Sauces", supplement: "Supplements", other: "Other",
};

export function IngredientPicker({
  ingredients, selected, onToggle, onAddUsda, presets, onLoadPreset, recentIds = [],
}: IngredientPickerProps) {
  const [tab, setTab] = useState<"mine" | "search" | "presets">("mine");
  const [query, setQuery] = useState("");
  const [myFilter, setMyFilter] = useState("");
  const [fetchedResults, setSearchResults] = useState<UsdaFood[]>([]);
  const searchResults = tab !== "search" || query.length < 2 ? [] : fetchedResults;
  const [searching, setSearching] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout>>(undefined);

  // Debounced USDA search
  // Outside the search tab, or under two characters, there are no results (derived below).
  useEffect(() => {
    if (tab !== "search" || query.length < 2) return;
    clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(async () => {
      setSearching(true);
      try {
        const resp = await fetch(`/api/food/search?q=${encodeURIComponent(query)}&limit=15`);
        const data = await resp.json();
        setSearchResults(data.results ?? []);
      } catch {
        setSearchResults([]);
      } finally {
        setSearching(false);
      }
    }, 300);
    return () => clearTimeout(debounceRef.current);
  }, [query, tab]);

  // Group ingredients by category
  const grouped = useMemo(() => {
    const g = new Map<string, Ingredient[]>();
    for (const ing of ingredients) {
      const cat = ing.category || "other";
      if (!g.has(cat)) g.set(cat, []);
      g.get(cat)!.push(ing);
    }
    return g;
  }, [ingredients]);

  // Favorites override — persists locally until the parent refetches
  const [favOverrides, setFavOverrides] = useState<Record<string, boolean>>({});
  const isFav = (ing: Ingredient) => favOverrides[ing.id] ?? Boolean(ing.is_favorite);

  const toggleFavorite = async (ing: Ingredient, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const next = !isFav(ing);
    setFavOverrides((prev) => ({ ...prev, [ing.id]: next }));
    try {
      const resp = await fetch(`/api/nutrition/ingredient/${ing.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_favorite: next }),
      });
      if (!resp.ok) {
        // Rollback on failure
        setFavOverrides((prev) => ({ ...prev, [ing.id]: !next }));
      }
    } catch {
      setFavOverrides((prev) => ({ ...prev, [ing.id]: !next }));
    }
  };

  // Recently used ingredients
  const recentIngredients = useMemo(() => {
    if (recentIds.length === 0) return [];
    const byId = new Map(ingredients.map((i) => [i.id, i]));
    return recentIds.slice(0, 8).map((id) => byId.get(id)).filter(Boolean) as Ingredient[];
  }, [recentIds, ingredients]);

  const favoriteIngredients = useMemo(() => {
    const favs = ingredients.filter((i) => isFav(i));
    return favs.sort((a, b) => a.name.localeCompare(b.name));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ingredients, favOverrides]);

  // Filter My Ingredients by search
  const filteredGrouped = useMemo(() => {
    if (!myFilter.trim()) return grouped;
    const q = myFilter.toLowerCase();
    const filtered = new Map<string, Ingredient[]>();
    for (const [cat, items] of grouped) {
      const matching = items.filter((i) => i.name.toLowerCase().includes(q));
      if (matching.length > 0) filtered.set(cat, matching);
    }
    return filtered;
  }, [grouped, myFilter]);

  const renderIngredientRow = (ing: Ingredient) => {
    const isSelected = selected.has(ing.id);
    const fav = isFav(ing);
    return (
      <div key={ing.id} className="flex min-h-[48px] items-center gap-1">
        <button
          type="button"
          onClick={(e) => toggleFavorite(ing, e)}
          className={`flex h-11 w-9 flex-none items-center justify-center ${fav ? "text-hot" : "text-soft hover:text-hot"}`}
          aria-label={fav ? `Unfavorite ${ing.name}` : `Favorite ${ing.name}`}
          title={fav ? "Unfavorite" : "Favorite"}
        >
          <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
            <path d="M10 1.8l2.5 5.3 5.8.7-4.3 4 1.1 5.700L10 14.700l-5.1 2.800L6 11.800l-4.3-4 5.8-.7z" fill={fav ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
          </svg>
        </button>
        <button
          type="button"
          aria-pressed={isSelected}
          onClick={(e) => { e.preventDefault(); onToggle(ing); }}
          className="group flex min-w-0 flex-1 items-center justify-between gap-4 py-2 text-left"
        >
          <span className="flex min-w-0 items-center gap-3">
            <Tick on={isSelected} />
            <span className={`min-w-0 break-words group-hover:underline group-hover:underline-offset-4 ${isSelected ? "font-[650]" : ""}`}>{ing.name}</span>
          </span>
          <span className="flex-none text-[15px] text-soft tnum" title="Kilocalories and protein in 100 g">
            {Math.round(ing.calories_per_100g)} | {Math.round(ing.protein_per_100g)}P
          </span>
        </button>
      </div>
    );
  };

  const group = (title: React.ReactNode, items: Ingredient[], key?: string) => (
    <div key={key}>
      <p className="mb-1 mt-5 font-[650]">{title}</p>
      <div className="grid gap-x-10 xl:grid-cols-2">{items.map(renderIngredientRow)}</div>
    </div>
  );

  const list = "mt-3 max-h-[min(560px,62dvh)] overflow-y-auto overscroll-contain pr-2";

  return (
    <div>
      <Choice
        name="Where to look"
        value={tab}
        onChange={setTab}
        options={[
          { key: "mine", label: "My Ingredients" },
          { key: "search", label: "Search USDA" },
          { key: "presets", label: "Presets" },
        ]}
      />

      {tab === "mine" && (
        <>
          <input
            type="text"
            value={myFilter}
            onChange={(e) => setMyFilter(e.target.value)}
            placeholder="Filter ingredients..."
            aria-label="Filter ingredients"
            className="field mt-4"
          />
          <p className="mt-3 text-[15px] text-soft">The numbers are kilocalories and protein in 100 g.</p>
          <div className={list}>
            {!myFilter && favoriteIngredients.length > 0 && group("★ Favorites", favoriteIngredients)}
            {!myFilter && recentIngredients.length > 0 && group("Recently used", recentIngredients)}
            {CATEGORY_ORDER.map((cat) => {
              const items = filteredGrouped.get(cat);
              return items?.length ? group(CATEGORY_LABELS[cat], items, cat) : null;
            })}
            {myFilter && filteredGrouped.size === 0 && <p className="py-4 text-soft">No matching ingredients.</p>}
          </div>
        </>
      )}

      {tab === "search" && (
        <>
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search foods..."
            aria-label="Search foods"
            className="field mt-4"
            autoFocus
          />
          {searching && <p className="mt-3 text-soft">Searching...</p>}

          {/* The foods that are used often, until somebody types */}
          {query.length < 2 && recentIngredients.length > 0 && (
            <div className={list}>{group("Frequently used", recentIngredients)}</div>
          )}

          <div className={`rows ${list}`}>
            {searchResults.map((food) => {
              const category = autoCategorizeFood({
                calories: food.calories, protein: food.protein,
                carbs: food.carbs, fat: food.fat, fiber: food.fiber ?? 0,
              });
              return (
                <button
                  key={food.id}
                  type="button"
                  aria-pressed={selected.has(`usda_${food.id}`)}
                  onClick={() => onAddUsda(food)}
                  className="group flex w-full items-center gap-3 py-3 text-left"
                >
                  <Tick on={selected.has(`usda_${food.id}`)} />
                  <span className="min-w-0">
                    <span className="block break-words group-hover:underline group-hover:underline-offset-4">{food.name}</span>
                    <span className="block text-[15px] text-soft tnum">
                      {category}, in 100 g {food.calories} kcal, {food.protein}P {food.carbs}C {food.fat}F
                    </span>
                  </span>
                </button>
              );
            })}
            {query.length >= 2 && !searching && searchResults.length === 0 && <p className="py-4 text-soft">No results found.</p>}
          </div>
        </>
      )}

      {tab === "presets" && (
        <div className={`rows ${list}`}>
          {presets.length === 0 && <p className="py-4 text-soft">No saved presets yet.</p>}
          {presets.map((preset) => (
            <button key={preset.id} type="button" onClick={() => onLoadPreset(preset)} className="flex min-h-[52px] w-full items-center justify-between gap-4 py-2 text-left hover:underline hover:underline-offset-4">
              <span className="min-w-0 break-words">{preset.name}</span>
              <span className="flex-none text-[16px] text-soft tnum">
                {Math.round(preset.total_calories)} kcal, {Math.round(preset.total_protein)}P
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** Whether a food was chosen. */
function Tick({ on }: { on: boolean }) {
  return (
    <span aria-hidden="true" className={`flex h-[22px] w-[22px] flex-none items-center justify-center rounded-[6px] ${on ? "bg-green text-ink" : "border-2 border-soft"}`}>
      {on && (
        <svg width="14" height="12" viewBox="0 0 14 12">
          <path d="M1.5 6l4 4L12.5 1.5" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )}
    </span>
  );
}
