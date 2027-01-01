"use client";

import { useCallback, useState } from "react";
import type { ActiveInjury } from "./injury-card";
import type { TaperContext } from "./taper-card";
import type { ClimateContext } from "./climate-card";

export type StatusKey = "injury" | "taper" | "climate";

interface Props {
  injury: ActiveInjury | null;
  taper: TaperContext | null;
  climate: ClimateContext | null;
  expanded: StatusKey | null;
  onToggleExpanded: (key: StatusKey) => void;
  onRefresh: () => void;
}

function isClimateActive(c: ClimateContext | null): boolean {
  return c !== null && c.env !== "normal";
}

function formatDaysUntil(n: number): string {
  if (n === 0) return "today";
  const days = `${Math.abs(n)} day${Math.abs(n) === 1 ? "" : "s"}`;
  return n > 0 ? `in ${days}` : `${days} ago`;
}

export function StatusRow({
  injury, taper, climate, expanded, onToggleExpanded, onRefresh,
}: Props) {
  const [setupOpen, setSetupOpen] = useState(false);

  const injuryActive = injury !== null;
  const taperActive = taper !== null;
  const climateActive = isClimateActive(climate);

  const anyActive = injuryActive || taperActive || climateActive;
  const anyInactive = !injuryActive || !taperActive || !climateActive;

  const setClimate = useCallback(async (env: "altitude" | "heat" | "cold") => {
    await fetch("/api/nutrition/climate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ env }),
    });
    setSetupOpen(false);
    onRefresh();
  }, [onRefresh]);

  if (!anyActive) return null;

  const pill = (key: StatusKey, title: string, words: React.ReactNode) => (
    <button
      type="button"
      data-testid={`status-pill-${key}`}
      data-expanded={expanded === key ? "true" : "false"}
      aria-expanded={expanded === key}
      onClick={() => onToggleExpanded(key)}
      className="chip"
    >
      <span className="font-[450]">{title}</span>
      {words}
    </button>
  );
  const start = (key: StatusKey, words: string) => (
    <button type="button" onClick={() => { setSetupOpen(false); onToggleExpanded(key); }} className="ghost small">
      {words}
    </button>
  );

  return (
    <div data-testid="status-row" className="flex flex-wrap items-center gap-2.5 py-3">
      {injury && pill("injury", "Injury", <span><span className="uppercase">{injury.type}</span>, {injury.phase}</span>)}
      {taper && pill("taper", "Race", <>{taper.phase.replace(/_/g, " ")}, {formatDaysUntil(taper.daysUntil)}</>)}
      {climateActive && climate && pill("climate", "Climate", climate.env)}
      {anyInactive && (
        <button type="button" data-testid="status-setup-button" aria-label="Add status" aria-expanded={setupOpen} onClick={() => setSetupOpen((x) => !x)} className="link">
          {setupOpen ? "Close" : "Add another"}
        </button>
      )}
      {setupOpen && (
        <div className="flex w-full flex-wrap items-center gap-2.5 pt-1">
          {!injuryActive && start("injury", "Log injury")}
          {!taperActive && start("taper", "Set race")}
          {!climateActive && (
            <>
              <span className="ml-1 text-soft">Climate</span>
              {([["altitude", "Altitude"], ["heat", "Heat"], ["cold", "Cold"]] as const).map(([env, words]) => (
                <button key={env} type="button" onClick={() => void setClimate(env)} className="ghost small">
                  {words}
                </button>
              ))}
            </>
          )}
        </div>
      )}
    </div>
  );
}
