"use client";

import { useEffect, useState } from "react";
import type { WeeklyWrapup } from "@/lib/weekly-wrapup";
import { Facts, Part } from "./look/parts";

interface Payload {
  wrapup: WeeklyWrapup;
  takeaway: string;
}

const GRADE_TONE: Record<string, string> = { A: "text-green", B: "text-green", C: "text-hot", D: "text-hot", F: "text-alarm" };

function formatRange(start: string | null, end: string | null): string {
  if (!start || !end) return "This week";
  const s = new Date(start + "T00:00:00Z");
  const e = new Date(end + "T00:00:00Z");
  const fmt = (d: Date) =>
    d.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
  return `${fmt(s)} to ${fmt(e)}`;
}

export function WeeklyWrapupCard() {
  const [data, setData] = useState<Payload | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    fetch("/api/nutrition/wrapup", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (alive && !d.error) setData(d);
      })
      .catch(() => {})
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, []);

  if (loading || !data) {
    return (
      <Part title="Weekly wrap-up" data-testid="weekly-wrapup-card">
        <p className="text-soft">{loading ? "Loading…" : "Nothing to show yet."}</p>
      </Part>
    );
  }

  const w = data.wrapup;
  const change = w.weightDeltaKg;

  return (
    <Part
      title="Weekly wrap-up"
      data-testid="weekly-wrapup-card"
      under={
        <>
          {formatRange(w.weekStart, w.weekEnd)}. {data.takeaway}
        </>
      }
    >
      <Facts
        className="md:gap-x-14"
        facts={[
          { name: "Grade", value: <span data-testid="wrapup-grade" className={GRADE_TONE[w.grade] ?? GRADE_TONE.F}>{w.grade}</span> },
          { name: "Adherence", value: `${w.adherencePct}%`, under: `${w.daysClosed} / ${w.daysTotal} days closed` },
          { name: "Average", value: w.avgKcal, unit: "kcal" },
          { name: "Protein", value: w.avgProteinGPerKg.toFixed(1), unit: "g/kg" },
          { name: "Training days", value: w.trainingDays },
          {
            name: "Weight",
            value: change === null ? "–" : `${change < 0 ? "−" : change > 0 ? "+" : ""}${Math.abs(change).toFixed(1)}`,
            unit: change === null ? undefined : "kg",
          },
        ]}
      />
    </Part>
  );
}
