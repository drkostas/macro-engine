"use client";

import { useCallback, useState } from "react";
import type { InjuryPhase, InjuryType, InjuryNutritionModule } from "@/lib/injured";
import { ALL_INJURY_TYPES } from "@/lib/injured";
import { PhaseProgressBar } from "./phase-progress-bar";
import { InjuryModuleChecklist } from "./injury-module-checklist";
import { Facts, Slider } from "./look/parts";

export interface ActiveInjury {
  active: true;
  id: number;
  injuryDate: string;
  type: InjuryType;
  phase: InjuryPhase;
  proteinGPerKg: number;
  eaFloorKcal: number;
  module: InjuryNutritionModule;
}

interface Props {
  injury: ActiveInjury | null;
  onChange: () => void;
}

function daysSince(iso: string): number {
  const start = new Date(iso + "T00:00:00Z").getTime();
  const now = Date.now();
  return Math.max(0, Math.floor((now - start) / 86400000));
}

export function InjuryCard({ injury, onChange }: Props) {
  const [formOpen, setFormOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formType, setFormType] = useState<InjuryType>("default");
  const [formDate, setFormDate] = useState(() =>
    new Date().toISOString().split("T")[0],
  );
  const [formRehab, setFormRehab] = useState(0);
  const [formPreProtein, setFormPreProtein] = useState(2.0);

  const submit = useCallback(async () => {
    setSaving(true);
    try {
      await fetch("/api/nutrition/injury", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          injury_date: formDate,
          type: formType,
          rehab_kcal: formRehab,
          pre_injury_protein_g_per_kg: formPreProtein,
        }),
      });
      setFormOpen(false);
      onChange();
    } finally {
      setSaving(false);
    }
  }, [formDate, formType, formRehab, formPreProtein, onChange]);

  const markRecovered = useCallback(async () => {
    if (!injury) return;
    setSaving(true);
    try {
      await fetch("/api/nutrition/injury", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: injury.id }),
      });
      onChange();
    } finally {
      setSaving(false);
    }
  }, [injury, onChange]);

  if (!injury) {
    return (
      <div data-testid="injury-card">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <p className="text-soft">No active injury</p>
          <button type="button" onClick={() => setFormOpen((x) => !x)} className="ghost small">
            {formOpen ? "Cancel" : "Log injury"}
          </button>
        </div>
        {formOpen && (
          <div className="space-y-5 pt-4">
            <label className="block">
              Injury type
              <select value={formType} aria-label="Injury type" onChange={(e) => setFormType(e.target.value as InjuryType)} className="field mt-1.5">
                {ALL_INJURY_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              Date
              <input type="date" value={formDate} aria-label="Injury date" onChange={(e) => setFormDate(e.target.value)} className="field mt-1.5" />
            </label>
            <Slider name="Rehab kcal / day" label="Rehab kcal" shown={formRehab} min={0} max={800} step={50} value={formRehab} onChange={(e) => setFormRehab(Number(e.target.value))} />
            <Slider
              name="Pre-injury protein g/kg"
              label="Pre-injury protein"
              shown={formPreProtein.toFixed(1)}
              min={1.0}
              max={3.0}
              step={0.1}
              value={formPreProtein}
              onChange={(e) => setFormPreProtein(Number(e.target.value))}
            />
            <button type="button" onClick={() => void submit()} disabled={saving} className="btn">
              {saving ? "Logging…" : "Save injury"}
            </button>
          </div>
        )}
      </div>
    );
  }

  return (
    <div data-testid="injury-card" className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="font-[650]">
            Active injury, <span className="uppercase">{injury.type}</span>
          </p>
          <p className="text-soft">
            Since {injury.injuryDate}, {injury.phase} phase
          </p>
        </div>
        <button type="button" onClick={() => void markRecovered()} disabled={saving} className="ghost small">
          Mark recovered
        </button>
      </div>
      <PhaseProgressBar phase={injury.phase} daysSinceInjury={daysSince(injury.injuryDate)} />
      <Facts
        facts={[
          { name: "Protein", value: injury.proteinGPerKg.toFixed(1), unit: "g/kg" },
          { name: "EA floor", value: injury.eaFloorKcal, unit: "kcal" },
        ]}
      />
      <div data-testid="injury-module-checklist">
        <p className="mb-1">{injury.module.label}</p>
        <InjuryModuleChecklist module={injury.module} />
      </div>
    </div>
  );
}
