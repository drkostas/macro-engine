"use client";

import { useCallback, useEffect, useState } from "react";
import type { YearReview } from "@/lib/year-review";
import { Facts, Part } from "./look/parts";

function deltaSign(n: number | null): string {
  if (n === null) return "–";
  if (n === 0) return "0";
  return (n > 0 ? "+" : "−") + Math.abs(n).toFixed(1);
}

export function YearReviewCard() {
  const [data, setData] = useState<YearReview | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    fetch("/api/nutrition/year-review", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (alive && !d.error) setData(d.review);
      })
      .catch(() => {})
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => { alive = false; };
  }, []);

  const downloadJson = useCallback(() => {
    if (!data) return;
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `macroengine-year-review-${data.year}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, [data]);

  if (loading || !data) {
    return (
      <Part title="Year in review" data-testid="year-review-card">
        <p className="text-soft">{loading ? "Loading…" : "Nothing to show yet."}</p>
      </Part>
    );
  }

  return (
    <Part
      title={
        <span>
          Year in review <span>{data.year}</span>
        </span>
      }
      data-testid="year-review-card"
      under={`${data.daysClosed} / ${data.totalDaysTracked} days closed`}
      action={
        <button type="button" onClick={downloadJson} className="ghost small">
          Download JSON
        </button>
      }
    >
      <Facts
        className="md:gap-x-14"
        facts={[
          { name: "Weight", value: deltaSign(data.weightDeltaKg), unit: data.weightDeltaKg !== null ? "kg" : undefined },
          { name: "Adherence", value: data.overallAdherencePct, unit: "%" },
          { name: "Best streak", value: data.bestStreak, unit: "days" },
          { name: "Training", value: data.trainingDaysTotal, unit: "days" },
        ]}
      />
    </Part>
  );
}
