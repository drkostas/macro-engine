"use client";

import { useState } from "react";
import { InfoTip } from "./info-tip";
import { Slider } from "./look/parts";

interface QuickEstimateProps {
  date: string;
  currentEstimate?: number;
  targetCalories: number;
  onSaved: () => void;
}

const PRESETS = [
  { label: "Light", pct: 0.6, desc: "Skipped a meal or ate light" },
  { label: "Normal", pct: 1.0, desc: "Ate roughly on target" },
  { label: "Heavy", pct: 1.3, desc: "Social event or big meals" },
];

export function QuickEstimate({ date, currentEstimate, targetCalories, onSaved }: QuickEstimateProps) {
  const [calories, setCalories] = useState(currentEstimate ?? targetCalories);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(!!currentEstimate);

  const save = async (cals: number) => {
    setSaving(true);
    try {
      const resp = await fetch("/api/nutrition/quick-estimate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ date, estimated_calories: cals }),
      });
      if (resp.ok) {
        setSaved(true);
        onSaved();
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="note mb-6 max-w-[760px]">
      <p className="flex flex-wrap items-center gap-x-1">
        <span className="font-[650]">No meals logged</span>
        <InfoTip text="Set an estimated total for this day so your deficit and weight trend stay accurate. You can adjust this anytime." />
        {saved && <span className="ml-auto text-green">Saved</span>}
      </p>
      <p className="mb-4 text-soft">About how much did you eat?</p>
      <div className="mb-5 flex flex-wrap gap-2">
        {PRESETS.map(({ label, pct, desc }) => {
          const val = Math.round(targetCalories * pct);
          return (
            <button key={label} type="button" title={desc} aria-pressed={Math.abs(calories - val) < 50} onClick={() => { setCalories(val); save(val); }} className="chip">
              {label} <span className="font-[450] tnum">{val}</span>
            </button>
          );
        })}
      </div>
      <Slider
        name="Calories"
        shown={`${calories.toLocaleString("en-US")} kcal`}
        min={0}
        max={Math.round(targetCalories * 2)}
        step={50}
        value={calories}
        onChange={(e) => { setCalories(Number(e.target.value)); setSaved(false); }}
      />
      {!saved && (
        <button type="button" onClick={() => save(calories)} disabled={saving} className="btn mt-5">
          {saving ? "Saving..." : "Set estimate"}
        </button>
      )}
    </div>
  );
}
