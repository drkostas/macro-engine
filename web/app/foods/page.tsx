"use client";

import { Suspense, useEffect, useState, useRef } from "react";
import { useSearchParams } from "next/navigation";
import { Facts, Slider } from "@/components/look/parts";
import { Sandwich } from "@/components/look/sandwich";
import { autoCategorizeFood } from "@/lib/auto-categorize";
import { SLOT_LABELS } from "@/lib/look/day";
import { foodShape } from "@/lib/look/sandwich";

interface FoodResult {
  id: number;
  name: string;
  brand: string | null;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number | null;
  serving_size_g: number | null;
  db_source: "usda" | "custom";
}

export default function LogPage() {
  return (
    <Suspense fallback={<main className="edge flex-1 pt-9">Loading...</main>}>
      <LogPageInner />
    </Suspense>
  );
}

function LogPageInner() {
  const searchParams = useSearchParams();
  const [activeSlot] = useState(searchParams.get("slot") || autoSlot());
  const [query, setQuery] = useState("");
  const [fetched, setResults] = useState<FoodResult[]>([]);
  const results = query.length < 2 ? [] : fetched;
  const [searching, setSearching] = useState(false);
  const [selectedFood, setSelectedFood] = useState<FoodResult | null>(null);
  const [grams, setGrams] = useState(100);
  const [logging, setLogging] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // Quick-add state
  const [quickMode, setQuickMode] = useState(false);
  const [quickName, setQuickName] = useState("");
  const [quickCal, setQuickCal] = useState("");
  const [quickP, setQuickP] = useState("");
  const [quickC, setQuickC] = useState("");
  const [quickF, setQuickF] = useState("");

  const debounceRef = useRef<ReturnType<typeof setTimeout>>(undefined);

  function autoSlot(): string {
    const hour = new Date().getHours();
    if (hour < 10) return "breakfast";
    if (hour < 14) return "lunch";
    if (hour < 21) return "dinner";
    return "pre_sleep";
  }

  // Debounced search
  // A query under two characters shows no results (derived below); the effect only searches.
  useEffect(() => {
    if (query.length < 2) return;

    clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(async () => {
      setSearching(true);
      try {
        const resp = await fetch(`/api/food/search?q=${encodeURIComponent(query)}&limit=15`);
        const data = await resp.json();
        setResults(data.results ?? []);
      } catch {
        setResults([]);
      } finally {
        setSearching(false);
      }
    }, 300);

    return () => clearTimeout(debounceRef.current);
  }, [query]);

  // Scale macros by portion
  function scaled(food: FoodResult, g: number) {
    const factor = g / 100;
    return {
      calories: Math.round(food.calories * factor),
      protein: Math.round(food.protein * factor * 10) / 10,
      carbs: Math.round(food.carbs * factor * 10) / 10,
      fat: Math.round(food.fat * factor * 10) / 10,
    };
  }

  async function logFood() {
    if (!selectedFood) return;
    setLogging(true);

    const s = scaled(selectedFood, grams);
    const today = new Date().toISOString().split("T")[0];

    try {
      const resp = await fetch("/api/nutrition/log-meal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          date: today,
          meal_slot: activeSlot,
          items: [{
            name: selectedFood.name,
            grams,
            calories: s.calories,
            protein: s.protein,
            carbs: s.carbs,
            fat: s.fat,
          }],
        }),
      });
      if (!resp.ok) {
        const err = await resp.json().catch(() => ({}));
        throw new Error(err.error || `Server error ${resp.status}`);
      }
      setToast(`Logged: ${selectedFood.name} ${grams}g (${s.calories} kcal)`);
      setSelectedFood(null);
      setQuery("");
      setGrams(100);
      setTimeout(() => setToast(null), 3000);
    } catch (e) {
      setToast(e instanceof Error ? e.message : "Failed to log. Try again.");
      setTimeout(() => setToast(null), 5000);
    } finally {
      setLogging(false);
    }
  }

  async function logQuickAdd() {
    if (!quickName || !quickCal) return;
    setLogging(true);
    const today = new Date().toISOString().split("T")[0];

    try {
      const resp = await fetch("/api/nutrition/log-meal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          date: today,
          meal_slot: activeSlot,
          items: [{
            name: quickName,
            grams: null,
            calories: parseInt(quickCal),
            protein: parseFloat(quickP) || 0,
            carbs: parseFloat(quickC) || 0,
            fat: parseFloat(quickF) || 0,
          }],
        }),
      });
      if (!resp.ok) {
        const err = await resp.json().catch(() => ({}));
        throw new Error(err.error || `Server error ${resp.status}`);
      }
      setToast(`Logged: ${quickName} (${quickCal} kcal)`);
      setQuickName(""); setQuickCal(""); setQuickP(""); setQuickC(""); setQuickF("");
      setTimeout(() => setToast(null), 3000);
    } catch (e) {
      setToast(e instanceof Error ? e.message : "Failed to log.");
      setTimeout(() => setToast(null), 5000);
    } finally {
      setLogging(false);
    }
  }

  const now = selectedFood && scaled(selectedFood, grams);
  const button = (words: string, ready: boolean, press: () => void) => (
    <button type="button" onClick={press} disabled={logging || !ready} className="btn hot max-sm:w-full">
      {logging ? "Logging..." : words}
    </button>
  );
  const addTo = `Add to ${SLOT_LABELS[activeSlot] ?? activeSlot}`;

  // The food between the bread. Until somebody chooses one there is only room for it.
  const picture = (
    <Sandwich
      name="The chosen food"
      goal={800}
      empty="Choose a food"
      layers={
        selectedFood && now
          ? [{
              id: String(selectedFood.id),
              name: selectedFood.name,
              value: `${grams} g`,
              kcal: now.calories,
              shape: foodShape(autoCategorizeFood({ ...selectedFood, fiber: selectedFood.fiber ?? 0 })),
              state: "next",
            }]
          : []
      }
    />
  );

  return (
    <main className="flex flex-1 flex-col">
      <div className="edge pb-8 pt-3 md:pt-9">
        <h1 className="title">Food library</h1>
        <p className="mt-2.5 max-w-[60ch]">Search the USDA foods and your own, or write down a food that is not in there.</p>
        <div role="group" aria-label="What to do" className="mt-6 flex flex-wrap gap-2">
          <button type="button" aria-pressed={!quickMode} onClick={() => setQuickMode(false)} className="chip">
            Search foods
          </button>
          <button type="button" aria-pressed={quickMode} onClick={() => setQuickMode(true)} className="chip">
            Create custom
          </button>
        </div>
      </div>

      <div className="floor edge flex-1 pt-9">
        {!quickMode ? (
          <div className="grid gap-x-16 gap-y-9 lg:grid-cols-2">
            <div className="min-w-0">
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Chicken breast, banana, rice..."
                aria-label="Search foods"
                className="field"
                autoFocus
              />
              {searching && <p className="mt-3 text-soft">Searching...</p>}

              <div className="rows mt-2 max-h-[min(560px,60dvh)] overflow-y-auto pr-2">
                {results.map((food) => {
                  const on = selectedFood?.id === food.id && selectedFood?.db_source === food.db_source;
                  return (
                    <button
                      key={`${food.db_source}-${food.id}`}
                      type="button"
                      aria-pressed={on}
                      onClick={() => {
                        setSelectedFood(food);
                        setGrams(food.serving_size_g ?? 100);
                      }}
                      className="group flex w-full items-start gap-3 py-3 text-left"
                    >
                      <span aria-hidden="true" className={`mt-1 h-4 w-4 flex-none rounded-[4px] ${on ? "bg-hot" : "border-2 border-soft"}`} />
                      <span className="min-w-0">
                        <span className="block break-words group-hover:underline group-hover:underline-offset-4">{food.name}</span>
                        <span className="block text-[15px] text-soft tnum">
                          {food.brand && `${food.brand}, `}
                          {food.db_source === "usda" ? "USDA" : "your own"}, in 100 g {food.calories} kcal, {food.protein}P {food.carbs}C {food.fat}F
                        </span>
                      </span>
                    </button>
                  );
                })}
                {query.length >= 2 && !searching && results.length === 0 && (
                  <p className="py-4 text-soft">No results. Try a different search or create a custom food.</p>
                )}
              </div>
            </div>

            <div className={`min-w-0 ${selectedFood ? "" : "max-lg:hidden"}`}>
              {picture}
              {selectedFood && now && (
                <section aria-label="The portion" className="mt-8">
                  <h2 className="text-[22px] leading-tight">{selectedFood.name}</h2>
                  <div className="my-5 flex items-end gap-6">
                    <label className="flex flex-none items-center gap-2.5">
                      <input
                        type="number"
                        aria-label="Grams"
                        value={grams}
                        onChange={(e) => setGrams(Math.max(1, parseInt(e.target.value) || 0))}
                        className="field !w-24 text-center tnum"
                      />
                      g
                    </label>
                    <div className="flex-1 pb-4">
                      <Slider name="Portion" shown="" min={10} max={500} step={5} value={grams} onChange={(e) => setGrams(parseInt(e.target.value))} />
                    </div>
                  </div>
                  <Facts
                    className="mb-7"
                    facts={[
                      { name: "Protein", value: now.protein, unit: "g" },
                      { name: "Carbs", value: now.carbs, unit: "g" },
                      { name: "Fat", value: now.fat, unit: "g" },
                      { name: "Kcal", value: now.calories },
                    ]}
                  />
                  {button(addTo, true, logFood)}
                </section>
              )}
            </div>
          </div>
        ) : (
          <div className="max-w-[620px]">
            <label>
              Name
              <input type="text" value={quickName} onChange={(e) => setQuickName(e.target.value)} placeholder="Protein bar" className="field mt-1.5" />
            </label>
            <div className="my-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
              {([
                ["Calories", quickCal, setQuickCal, "200"],
                ["Protein (g)", quickP, setQuickP, "20"],
                ["Carbs (g)", quickC, setQuickC, "25"],
                ["Fat (g)", quickF, setQuickF, "8"],
              ] as const).map(([label, value, set, example]) => (
                <label key={label}>
                  {label}
                  <input type="number" value={value} onChange={(e) => set(e.target.value)} placeholder={example} className="field mt-1.5 tnum" />
                </label>
              ))}
            </div>
            <p className="mb-5 text-soft">The name and the calories are needed, the rest is up to you.</p>
            {button(addTo, Boolean(quickName && quickCal), logQuickAdd)}
          </div>
        )}
      </div>

      {toast && (
        <div role="status" className="toast">
          {toast}
        </div>
      )}
    </main>
  );
}
