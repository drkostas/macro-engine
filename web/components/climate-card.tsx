"use client";

import { useCallback, useState } from "react";
import type { ClimateAdjustment, Environment } from "@/lib/climate";
import { Facts } from "./look/parts";

export interface ClimateContext {
  env: Environment;
  adjustment: ClimateAdjustment;
}

interface Props {
  climate: ClimateContext | null;
  onChange: () => void;
}

const ENVS: Array<{ key: Environment; label: string }> = [
  { key: "normal", label: "Normal" },
  { key: "altitude", label: "Altitude" },
  { key: "heat", label: "Heat" },
  { key: "cold", label: "Cold" },
];

export function ClimateCard({ climate, onChange }: Props) {
  const [saving, setSaving] = useState(false);
  const activeEnv: Environment = climate?.env ?? "normal";

  const setEnv = useCallback(
    async (env: Environment) => {
      if (env === activeEnv) return;
      setSaving(true);
      try {
        await fetch("/api/nutrition/climate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ env }),
        });
        onChange();
      } finally {
        setSaving(false);
      }
    },
    [activeEnv, onChange],
  );

  const adj = climate?.adjustment;
  const showAdjustments = climate !== null && activeEnv !== "normal";

  return (
    <div data-testid="climate-card" className="space-y-5">
      <div role="group" aria-label="Climate" className="flex flex-wrap gap-2">
        {ENVS.map((e) => (
          <button key={e.key} type="button" aria-pressed={e.key === activeEnv} onClick={() => void setEnv(e.key)} disabled={saving} className="chip">
            {e.label}
          </button>
        ))}
      </div>
      {showAdjustments && adj && (
        <>
          <Facts
            data-testid="climate-adjustments"
            facts={[
              ...(adj.extraFluidMl > 0 ? [{ name: "Fluid", value: `+${adj.extraFluidMl}`, unit: "mL" }] : []),
              ...(adj.extraSodiumMg > 0 ? [{ name: "Sodium", value: `+${adj.extraSodiumMg}`, unit: "mg" }] : []),
              ...(adj.extraCarbG > 0 ? [{ name: "Carbs", value: `+${adj.extraCarbG}`, unit: "g" }] : []),
              ...(adj.extraKcal > 0 ? [{ name: "Calories", value: `+${adj.extraKcal}`, unit: "kcal" }] : []),
              ...(adj.ironTargetMg != null ? [{ name: "Iron", value: adj.ironTargetMg, unit: "mg" }] : []),
            ]}
          />
          {adj.notes && <p className="text-soft">{adj.notes}</p>}
        </>
      )}
    </div>
  );
}
