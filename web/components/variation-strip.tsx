"use client";

import type { Variation } from "@/lib/variation-state";
import { autoNameVariation } from "@/lib/variation-state";

interface Budget {
  calories: number; protein: number; carbs: number; fat: number;
}
interface Macros {
  calories: number;
}

interface Props {
  variations: Variation[];
  activeId: string;
  macros: Map<string, Macros>;
  budget: Budget;
  onSwitch: (id: string) => void;
  onLog: (id: string) => void;
  onAdd: () => void;
}

export function VariationStrip({ variations, activeId, macros, budget, onSwitch, onLog, onAdd }: Props) {
  return (
    <section aria-label="Variations">
      <h2 className="text-[20px] leading-tight">Variations</h2>
      <p className="mt-1 text-[16px] text-soft">Put two or three versions together and log the one you like.</p>
      <div className="rows mt-2">
        {variations.map((v, i) => {
          const isActive = v.id === activeId;
          const cal = Math.round(macros.get(v.id)?.calories ?? 0);
          const delta = cal - budget.calories;
          const label = autoNameVariation(v, i);
          return (
            <div
              key={v.id}
              role="button"
              tabIndex={0}
              data-active={isActive ? "true" : "false"}
              onClick={() => !isActive && onSwitch(v.id)}
              onKeyDown={(e) => { if (e.key === "Enter" && !isActive) onSwitch(v.id); }}
              className="flex min-h-[60px] cursor-pointer items-center gap-3 py-2"
            >
              <span aria-hidden="true" className={`h-4 w-4 flex-none rounded-[4px] ${isActive ? "bg-hot" : "border-2 border-soft"}`} />
              <span className={`flex-none ${isActive ? "font-[650]" : ""}`}>V{i + 1}</span>
              <span className="min-w-0 flex-1">
                {label !== `V${i + 1}` && <span className="block truncate">{label}</span>}
                <span className="block text-[15px] text-soft tnum">
                  <span>{cal} kcal</span>
                  {cal > 0 && <span>{delta === 0 ? ", on target" : `, ${Math.abs(delta)} ${delta > 0 ? "over" : "under"}`}</span>}
                </span>
              </span>
              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); onLog(v.id); }}
                disabled={cal === 0 && v.portions.length === 0}
                aria-label={`Log V${i + 1}`}
                className="ghost small"
              >
                Log
              </button>
            </div>
          );
        })}
      </div>
      <button type="button" onClick={onAdd} className="ghost small mt-3">
        + New variation
      </button>
    </section>
  );
}
