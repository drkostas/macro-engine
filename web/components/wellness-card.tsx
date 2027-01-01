"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

import { computeHooperScore, type HooperQuality } from "@/lib/subjective";
import { Answer, Fold, Slider } from "./look/parts";

type HooperKey = "fatigue" | "sleep" | "stress" | "soreness";

interface HooperValues {
  fatigue: number;
  sleep: number;
  stress: number;
  soreness: number;
}

interface Toast {
  tone: "success" | "error";
  text: string;
}

const LABELS: Record<HooperKey, string> = {
  fatigue: "Fatigue",
  sleep: "Sleep quality",
  stress: "Stress",
  soreness: "Muscle soreness",
};

const QUALITY_META: Record<HooperQuality, { label: string; tone: string }> = {
  good: { label: "Good", tone: "text-green" },
  moderate: { label: "Moderate", tone: "text-hot" },
  poor: { label: "Poor", tone: "text-alarm" },
};

const DEFAULT_VALUES: HooperValues = { fatigue: 4, sleep: 4, stress: 4, soreness: 4 };

/**
 * Morning wellness logger — 4 Hooper sliders with live quality preview.
 * Pre-fills from today's stored row if present; saves via POST to
 * /api/nutrition/subjective.
 */
export function WellnessCard() {
  const [expanded, setExpanded] = useState(false);
  const [values, setValues] = useState<HooperValues>(DEFAULT_VALUES);
  const [savedToday, setSavedToday] = useState(false);
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState<Toast | null>(null);

  useEffect(() => {
    const ctrl = new AbortController();
    (async () => {
      try {
        const r = await fetch("/api/nutrition/subjective", {
          cache: "no-store", signal: ctrl.signal,
        });
        if (!r.ok) return;
        const body = await r.json();
        if (body.today?.morning_hooper) {
          setValues(body.today.morning_hooper);
          setSavedToday(true);
        }
      } catch {
        // aborts during unmount; safe to ignore
      }
    })();
    return () => ctrl.abort();
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3000);
    return () => clearTimeout(t);
  }, [toast]);

  const score = useMemo(() => computeHooperScore(values), [values]);
  const qualityMeta = QUALITY_META[score.quality];

  const save = useCallback(async () => {
    setLoading(true);
    try {
      const r = await fetch("/api/nutrition/subjective", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ morning_hooper: values }),
      });
      if (!r.ok) {
        const b = await r.json();
        setToast({ tone: "error", text: b.error ?? "Failed to save" });
        return;
      }
      setToast({ tone: "success", text: `Saved, ${qualityMeta.label.toLowerCase()}` });
      setSavedToday(true);
    } finally {
      setLoading(false);
    }
  }, [values, qualityMeta.label]);

  return (
    <div data-testid="wellness-card">
      <Fold title="Log morning check-in" aside={savedToday && <span className="text-green">Logged</span>} open={expanded} onToggle={() => setExpanded((x) => !x)}>
        <p className="mb-5 flex flex-wrap justify-between gap-x-6">
          <span className="text-soft">Rate each from 1 (best) to 7 (worst)</span>
          <span data-testid="wellness-quality-badge" className={`font-[650] tnum ${qualityMeta.tone}`}>
            {qualityMeta.label}, {score.total}
          </span>
        </p>
        <div className="space-y-5">
          {(Object.keys(LABELS) as HooperKey[]).map((k) => (
            <Slider
              key={k}
              name={LABELS[k]}
              shown={values[k]}
              min={1}
              max={7}
              step={1}
              value={values[k]}
              onChange={(e) => setValues((prev) => ({ ...prev, [k]: Number(e.target.value) }))}
            />
          ))}
        </div>
        <button type="button" onClick={() => void save()} disabled={loading} className="btn mt-6">
          {loading ? "Submitting…" : savedToday ? "Update check-in" : "Submit check-in"}
        </button>
        {toast && <Answer tone={toast.tone}>{toast.text}</Answer>}
      </Fold>
    </div>
  );
}
