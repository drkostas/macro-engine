"use client";

import { useCallback, useEffect, useState } from "react";
import type { ProgressionWindow } from "@/lib/progression";
import { Choice, Facts, Part } from "./look/parts";

type Window = 30 | 60 | 90;
const WINDOWS: readonly Window[] = [30, 60, 90] as const;

export function ProgressionCard() {
  const [window, setWindow] = useState<Window>(30);
  const [data, setData] = useState<ProgressionWindow | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchWindow = useCallback(async (w: Window) => {
    setLoading(true);
    try {
      const r = await fetch(`/api/nutrition/progression?window=${w}`, { cache: "no-store" });
      if (r.ok) {
        const body = await r.json();
        if (!body.error) setData(body.progression);
      }
    } catch { /* ignore */ } finally {
      setLoading(false);
    }
  }, []);

  // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch on mount; every setState runs after the response
  useEffect(() => { void fetchWindow(window); }, [window, fetchWindow]);

  const deltaSign = (n: number | null): string => {
    if (n === null) return "–";
    if (n === 0) return "0";
    return (n > 0 ? "+" : "−") + Math.abs(n).toFixed(1);
  };

  const perWeek = data?.weightDeltaPerWeek ?? null;
  return (
    <Part
      title="Progression"
      data-testid="progression-card"
      under={data ? `${data.daysClosed} / ${data.daysTotal} days closed` : loading ? "Loading…" : "Nothing to show yet."}
      action={<Choice name="Days" options={WINDOWS.map((w) => ({ key: w, label: `${w}d` }))} value={window} onChange={setWindow} />}
    >
      <Facts
        className="md:gap-x-14"
        facts={[
          {
            name: "Weight",
            value: data ? deltaSign(data.weightDeltaKg) : "–",
            unit: data && data.weightDeltaKg !== null ? "kg" : undefined,
            under: perWeek !== null && `${deltaSign(perWeek)} kg/wk`,
          },
          { name: "Adherence", value: data ? data.adherenceAvgPct : "–", unit: "%" },
          { name: "Average deficit", value: data ? data.avgDailyDeficit : "–", unit: "kcal" },
          { name: "Training", value: data ? data.trainingDays : "–", unit: "days" },
        ]}
      />
    </Part>
  );
}
