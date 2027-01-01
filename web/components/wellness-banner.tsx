"use client";

import { useEffect, useState } from "react";

import type { HooperAlert } from "@/lib/subjective";

/**
 * Top-of-hero banner when the 28-day Hooper Z-alert is elevated/high.
 * Fetches once on mount; re-fetch happens when user saves a check-in (by
 * re-mounting via key change from the parent).
 */
export function WellnessBanner() {
  const [alert, setAlert] = useState<HooperAlert | null>(null);

  useEffect(() => {
    const ctrl = new AbortController();
    (async () => {
      try {
        const r = await fetch("/api/nutrition/subjective", {
          cache: "no-store", signal: ctrl.signal,
        });
        if (!r.ok) return;
        const body = await r.json();
        setAlert(body.alert as HooperAlert);
      } catch {
        // ignore aborts
      }
    })();
    return () => ctrl.abort();
  }, []);

  if (!alert || alert.alertLevel === "normal") return null;

  const high = alert.alertLevel === "high";
  return (
    <div role="status" data-testid="wellness-banner" className={`note max-w-[860px] ${high ? "alarm" : ""}`}>
      <p className="font-[650]">{high ? "High" : "Elevated"} fatigue signal</p>
      <p className="text-soft">
        Hooper Z-score {alert.zScore.toFixed(1)} vs 28-day baseline. A refeed or rest day is usually the fastest reset.
      </p>
    </div>
  );
}
