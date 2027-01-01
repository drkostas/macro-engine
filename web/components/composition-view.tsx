"use client";

import { useCallback, useState } from "react";
import type { Ingredient } from "@/lib/portion-solver";
import { computeItemMacros, isCountBased, gramsToCount, countToGrams } from "@/lib/portion-solver";
import { MacroPreviewBars } from "./macro-preview-bars";
import { InfoTip } from "./info-tip";
import { Round } from "./look/parts";

export interface PortionEntry {
  ingredient: Ingredient;
  grams: number;
}

interface CompositionViewProps {
  portions: PortionEntry[];
  budget: { calories: number; protein: number; carbs: number; fat: number };
  isFuture?: boolean;
  onPortionChange: (id: string, grams: number) => void;
  onRemove: (id: string) => void;
  onLog: (opts?: { notes?: string; weigh_method?: string; planned?: boolean }) => void;
  onSavePreset: (name: string) => void;
  onCancel: () => void;
  onBulkScale?: (factor: number) => void;
  logging: boolean;
  slotLabel: string;
  /** The food that the two round buttons change. */
  picked?: string;
  onPick: (id: string) => void;
  /** Buttons that stand over the list of foods. */
  tools?: React.ReactNode;
}

const INCREMENTS: Record<string, number> = {
  protein: 25, carbs: 10, vegetable: 25, fat: 5, dairy: 25,
  fruit: 25, sauce: 10, supplement: 5, other: 10,
};

export function CompositionView({
  portions, budget, isFuture = false,
  onPortionChange, onRemove, onLog, onSavePreset, onCancel, onBulkScale,
  logging, slotLabel, picked, onPick, tools,
}: CompositionViewProps) {
  const [linked, setLinked] = useState(true);
  const [weighMethod, setWeighMethod] = useState<"raw" | "cooked" | "">("");
  const [notes, setNotes] = useState("");
  const [showSavePrompt, setShowSavePrompt] = useState(false);
  const [presetName, setPresetName] = useState("");

  // Compute meal totals
  const totals = { calories: 0, protein: 0, carbs: 0, fat: 0 };
  for (const p of portions) {
    const m = computeItemMacros(p.ingredient, p.grams);
    totals.calories += m.calories;
    totals.protein += m.protein;
    totals.carbs += m.carbs;
    totals.fat += m.fat;
  }

  const adjust = useCallback((id: string, delta: number) => {
    const entry = portions.find((p) => p.ingredient.id === id);
    if (!entry) return;
    const step = INCREMENTS[entry.ingredient.category] ?? 10;
    const newGrams = Math.max(5, entry.grams + delta * step);

    if (linked && onBulkScale) {
      // Linked mode: scale all portions proportionally
      const factor = newGrams / entry.grams;
      onBulkScale(factor);
    } else {
      onPortionChange(id, newGrams);
    }
  }, [portions, onPortionChange, onBulkScale, linked]);

  const handleInputChange = useCallback((id: string, newGrams: number) => {
    const entry = portions.find((p) => p.ingredient.id === id);
    if (!entry) return;
    if (linked && onBulkScale && entry.grams > 0) {
      onBulkScale(newGrams / entry.grams);
    } else {
      onPortionChange(id, newGrams);
    }
  }, [portions, onPortionChange, onBulkScale, linked]);

  if (portions.length === 0) {
    return (
      <div>
        <p className="mb-4 text-soft">There is no food in it yet.</p>
        <div className="flex flex-wrap gap-3">
          {tools}
          <button type="button" onClick={onCancel} className="link">
            Cancel
          </button>
        </div>
      </div>
    );
  }

  const current = portions.find((p) => p.ingredient.id === picked) ?? portions[0];
  const counted = isCountBased(current.ingredient);
  const amount = counted ? gramsToCount(current.ingredient, current.grams) : Math.round(current.grams);
  const options = { notes: notes || undefined, weigh_method: weighMethod || undefined };

  return (
    <div>
      {/* The food that is yellow in the picture */}
      <div className="flex items-center justify-between gap-5">
        <label className="min-w-0">
          <span className="block truncate text-[15px]">{current.ingredient.name}</span>
          <span className="flex items-baseline gap-1.5">
            <input
              type="number"
              aria-label={`Amount of ${current.ingredient.name}`}
              value={amount}
              onChange={(e) => {
                const val = parseFloat(e.target.value) || 0;
                handleInputChange(current.ingredient.id, Math.max(5, counted ? countToGrams(current.ingredient, val) : val));
              }}
              style={{ width: `${Math.max(2, String(amount).length) * 0.58 + 0.04}em` }}
              className="big appearance-none border-b-2 border-line bg-transparent text-[32px] focus:border-hot focus:outline-none [&::-webkit-inner-spin-button]:hidden"
            />
            <span className="big text-[32px]">{counted ? current.ingredient.unit : "g"}</span>
          </span>
        </label>
        <div className="flex gap-4">
          <Round sign="less" aria-label={`Less ${current.ingredient.name}`} onClick={() => adjust(current.ingredient.id, -1)} />
          <Round sign="more" aria-label={`More ${current.ingredient.name}`} onClick={() => adjust(current.ingredient.id, 1)} />
        </div>
      </div>

      <div className="mt-6 border-t-[1.5px] border-line pt-5">
        <MacroPreviewBars current={totals} budget={budget} />
      </div>

      <div className="mt-8 flex flex-wrap gap-3">{tools}</div>

      {/* Every food, and a touch makes it the one that changes */}
      <ul className="rows mt-4">
        {portions.map(({ ingredient: ing, grams }) => {
          const m = computeItemMacros(ing, grams);
          const on = ing.id === current.ingredient.id;
          return (
            <li key={ing.id} className="flex items-center gap-4">
              <button
                type="button"
                aria-pressed={on}
                onClick={() => onPick(ing.id)}
                className="flex min-h-[52px] min-w-0 flex-1 flex-wrap items-center justify-between gap-x-4 py-2 text-left"
              >
                <span className="flex min-w-0 items-center gap-2.5">
                  <span aria-hidden="true" className={`h-4 w-4 flex-none rounded-[4px] ${on ? "bg-hot" : "bg-green"}`} />
                  <span className={`min-w-0 break-words ${on ? "font-[650]" : ""}`}>{ing.name}</span>
                </span>
                <span className="text-[16px] text-soft tnum">
                  {isCountBased(ing) ? `${gramsToCount(ing, grams)} ${ing.unit}` : `${Math.round(grams)} g`}, {Math.round(m.calories)} kcal, {Math.round(m.protein)}P
                </span>
              </button>
              <button type="button" onClick={() => onRemove(ing.id)} aria-label={`Take out ${ing.name}`} className="flex h-11 w-9 flex-none items-center justify-center text-soft hover:text-on">
                <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
                  <path d="M1.5 1.5l11 11M12.5 1.5l-11 11" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
                </svg>
              </button>
            </li>
          );
        })}
      </ul>

      <div className="mt-7 flex flex-wrap items-end gap-x-10 gap-y-5">
        <div>
          <p className="mb-2 flex items-center gap-1 text-[15px] text-soft">
            One food changes
            <InfoTip text="Linked: changing one portion scales all others proportionally (keeps composition). Free: adjust each ingredient independently." />
          </p>
          <div className="flex gap-2">
            <button type="button" aria-pressed={linked} onClick={() => setLinked(true)} className="chip" title="Portions scale together">
              Linked
            </button>
            <button type="button" aria-pressed={!linked} onClick={() => setLinked(false)} className="chip" title="Adjust each independently">
              Free
            </button>
          </div>
        </div>
        <div>
          <p className="mb-2 text-[15px] text-soft">Weighed</p>
          <div className="flex gap-2">
            {(["raw", "cooked"] as const).map((m) => (
              <button key={m} type="button" aria-pressed={weighMethod === m} onClick={() => setWeighMethod(weighMethod === m ? "" : m)} className="chip">
                {m}
              </button>
            ))}
          </div>
        </div>
      </div>

      <input
        type="text"
        aria-label="Notes"
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
        placeholder="Notes, for example hungry or ate out"
        className="field mt-6"
        maxLength={200}
      />

      {showSavePrompt && (
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <input
            type="text"
            value={presetName}
            onChange={(e) => setPresetName(e.target.value)}
            placeholder="Preset name"
            aria-label="Preset name"
            className="field min-w-[200px] flex-1 basis-0"
            autoFocus
          />
          <button
            type="button"
            onClick={() => {
              if (presetName.trim()) {
                onSavePreset(presetName.trim());
                setShowSavePrompt(false);
                setPresetName("");
              }
            }}
            className="btn"
          >
            Save
          </button>
          <button type="button" onClick={() => { setShowSavePrompt(false); setPresetName(""); }} className="link">
            Cancel
          </button>
        </div>
      )}

      <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-3">
        <button
          type="button"
          onClick={() => onLog(isFuture ? { ...options, planned: true } : options)}
          disabled={logging}
          className="btn hot min-w-[190px] max-md:w-full"
        >
          {isFuture ? (logging ? "Planning..." : `Plan ${slotLabel}`) : logging ? "Logging..." : `Log to ${slotLabel}`}
        </button>
        {!showSavePrompt && (
          <button
            type="button"
            onClick={() => {
              setPresetName(portions.slice(0, 3).map((p) => p.ingredient.name).join(" + "));
              setShowSavePrompt(true);
            }}
            className="ghost"
          >
            Save preset
          </button>
        )}
        <button type="button" onClick={onCancel} className="link">
          Cancel
        </button>
      </div>
    </div>
  );
}
