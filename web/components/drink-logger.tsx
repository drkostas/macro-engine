"use client";

import { useState, useEffect } from "react";
import { InfoTip } from "./info-tip";
import { Arrow, Round } from "./look/parts";

interface DrinkType {
  name: string;
  calories_per_100ml: number;
  carbs_per_100ml: number;
  alcohol_pct: number;
  default_ml: number;
}

interface LoggedDrink {
  id: number;
  name: string;
  quantity_ml: number;
  calories: number;
  alcohol_grams: number;
  fat_oxidation_pause_hours: number;
}

interface DrinkLoggerProps {
  date: string;
  drinks: LoggedDrink[];
  totalDrinkCalories: number;
  disabled?: boolean;
  onChanged: () => void;
}

export function DrinkLogger({ date, drinks, totalDrinkCalories, disabled, onChanged }: DrinkLoggerProps) {
  const [expanded, setExpanded] = useState(false);
  const [drinkTypes, setDrinkTypes] = useState<Record<string, DrinkType>>({});
  const [selectedType, setSelectedType] = useState("beer_regular");
  const [quantity, setQuantity] = useState(1);
  const [logging, setLogging] = useState(false);

  useEffect(() => {
    fetch("/api/nutrition/log-drink")
      .then((r) => r.json())
      .then((d) => setDrinkTypes(d.drinks ?? {}))
      .catch(() => {});
  }, []);

  const totalPauseHours = drinks.reduce((s, d) => Math.max(s, d.fat_oxidation_pause_hours), 0);

  const logDrink = async () => {
    setLogging(true);
    try {
      const resp = await fetch("/api/nutrition/log-drink", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ date, drink_type: selectedType, quantity }),
      });
      if (resp.ok) onChanged();
    } finally {
      setLogging(false);
    }
  };

  const deleteDrink = async (id: number) => {
    await fetch(`/api/nutrition/log-drink?id=${id}`, { method: "DELETE" });
    onChanged();
  };

  return (
    <div className="py-5">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <button type="button" onClick={() => setExpanded(!expanded)} aria-expanded={expanded} className="flex min-h-[44px] items-center gap-3">
          <span className="text-[22px] font-[650] leading-tight">Drinks</span>
          <Arrow down={expanded} />
        </button>
        <InfoTip text="Alcohol calories are offset from carbs and fat targets. Alcohol also pauses fat oxidation for several hours per drink." />
        <p className="ml-auto text-right tnum">
          {totalDrinkCalories > 0 && <span>{Math.round(totalDrinkCalories)} kcal</span>}
          {totalPauseHours > 0 && <span className="text-hot"> Fat burn paused ~{totalPauseHours}h</span>}
        </p>
      </div>

      {expanded && (
        <div className="max-w-[760px] pt-2">
          {drinks.map((d) => (
            <div key={d.id} className="flex min-h-[46px] items-center justify-between gap-4">
              <span>
                {d.name} <span className="text-soft tnum">{d.quantity_ml} ml</span>
              </span>
              <span className="flex items-center gap-5">
                <span className="text-soft tnum">{d.calories} kcal</span>
                {!disabled && (
                  <button type="button" onClick={() => deleteDrink(d.id)} className="link">
                    Remove
                  </button>
                )}
              </span>
            </div>
          ))}

          {!disabled && (
            <div className="flex flex-wrap items-end gap-x-6 gap-y-4 pt-3">
              <label className="min-w-[220px] flex-1">
                Type
                <select value={selectedType} onChange={(e) => setSelectedType(e.target.value)} className="field mt-1.5">
                  {Object.entries(drinkTypes).map(([key, dt]) => (
                    <option key={key} value={key}>{dt.name} ({dt.default_ml}ml)</option>
                  ))}
                </select>
              </label>
              <div className="flex items-center gap-3">
                <Round sign="less" quiet aria-label="One drink less" onClick={() => setQuantity(Math.max(1, quantity - 1))} />
                <span className="w-6 text-center font-[650] tnum">{quantity}</span>
                <Round sign="more" quiet aria-label="One drink more" onClick={() => setQuantity(quantity + 1)} />
              </div>
              <button type="button" onClick={logDrink} disabled={logging} className="btn">
                Log
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
