"use client";

import { useCallback, useState } from "react";
import type { TaperPhase } from "@/lib/taper";
import { Facts } from "./look/parts";

export interface TaperContext {
  raceDate: string;
  daysUntil: number;
  phase: TaperPhase;
  carbGPerKg: number;
  proteinGPerKg: number;
}

interface Props {
  taper: TaperContext | null;
  onChange: () => void;
}

const PHASE_LABEL: Record<TaperPhase, string> = {
  normal: "Normal training",
  volume_taper: "Volume taper",
  intensity_taper: "Intensity taper",
  glycogen_loading: "Glycogen loading",
  race_day: "Race day",
  recovery: "Recovery",
};

export function TaperCard({ taper, onChange }: Props) {
  const [formOpen, setFormOpen] = useState(false);
  const [formDate, setFormDate] = useState(() => {
    const d = new Date();
    d.setUTCDate(d.getUTCDate() + 14);
    return d.toISOString().split("T")[0];
  });
  const [saving, setSaving] = useState(false);

  const submit = useCallback(
    async (date: string | null) => {
      setSaving(true);
      try {
        await fetch("/api/nutrition/taper", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ race_date: date }),
        });
        setFormOpen(false);
        onChange();
      } finally {
        setSaving(false);
      }
    },
    [onChange],
  );

  if (!taper) {
    return (
      <div data-testid="taper-card">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <p className="text-soft">No upcoming race</p>
          <button type="button" onClick={() => setFormOpen((x) => !x)} className="ghost small">
            {formOpen ? "Cancel" : "Set race"}
          </button>
        </div>
        {formOpen && (
          <div className="flex flex-wrap items-end gap-4 pt-4">
            <label className="min-w-[200px] flex-1">
              Race date
              <input type="date" value={formDate} aria-label="Race date" onChange={(e) => setFormDate(e.target.value)} className="field mt-1.5" />
            </label>
            <button type="button" onClick={() => void submit(formDate)} disabled={saving} className="btn">
              {saving ? "Saving…" : "Save race date"}
            </button>
          </div>
        )}
      </div>
    );
  }

  const daysText =
    taper.daysUntil > 0
      ? `${taper.daysUntil} day${taper.daysUntil === 1 ? "" : "s"} to go`
      : taper.daysUntil === 0
      ? "Today"
      : `${Math.abs(taper.daysUntil)} day${taper.daysUntil === -1 ? "" : "s"} post-race`;

  return (
    <div data-testid="taper-card" className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="font-[650]">{PHASE_LABEL[taper.phase]}</p>
          <p className="text-soft tnum">
            {taper.raceDate}, {daysText}
          </p>
        </div>
        <button type="button" onClick={() => void submit(null)} disabled={saving} className="ghost small">
          Clear race
        </button>
      </div>
      <Facts
        facts={[
          { name: "Carbs", value: taper.carbGPerKg.toFixed(1), unit: "g/kg" },
          { name: "Protein", value: taper.proteinGPerKg.toFixed(1), unit: "g/kg" },
        ]}
      />
    </div>
  );
}
