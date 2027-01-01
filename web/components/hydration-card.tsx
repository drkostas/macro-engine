"use client";

import { useCallback, useEffect, useState } from "react";
import { Choice, Slider } from "./look/parts";

interface HydrationState {
  logs: Array<{ ts: string; volume_ml: number; ethanol_g: number; caffeine_mg: number }>;
  effectiveMl: number;
  sodiumMg: number;
  targets: {
    waterBeverageMl: number;
    waterTotalMl: number;
    sodiumMg: number;
  };
}

type Beverage = "water" | "coffee" | "tea" | "beer" | "wine" | "spirits";

const BEVERAGE_META: Record<
  Beverage,
  { label: string; defaultVolume: number; caffeineMg: number; ethanolG: (ml: number) => number }
> = {
  water:   { label: "Water",   defaultVolume: 500, caffeineMg:   0, ethanolG: () => 0 },
  coffee:  { label: "Coffee",  defaultVolume: 250, caffeineMg:  95, ethanolG: () => 0 },
  tea:     { label: "Tea",     defaultVolume: 250, caffeineMg:  47, ethanolG: () => 0 },
  beer:    { label: "Beer",    defaultVolume: 355, caffeineMg:   0, ethanolG: (ml) => Math.round(ml * 0.05 * 0.789) },
  wine:    { label: "Wine",    defaultVolume: 150, caffeineMg:   0, ethanolG: (ml) => Math.round(ml * 0.12 * 0.789) },
  spirits: { label: "Spirits", defaultVolume:  44, caffeineMg:   0, ethanolG: (ml) => Math.round(ml * 0.40 * 0.789) },
};

/**
 * Water and sodium of today. The bar shows current vs target; an expandable
 * quick-log lets the user pick a beverage, tweak volume, and log it.
 */
export function HydrationCard() {
  const [state, setState] = useState<HydrationState | null>(null);
  const [open, setOpen] = useState(false);
  const [beverage, setBeverage] = useState<Beverage>("water");
  const [volumeMl, setVolumeMl] = useState<number>(BEVERAGE_META.water.defaultVolume);
  const [sodiumMg, setSodiumMg] = useState<number>(0);
  const [saving, setSaving] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const r = await fetch("/api/nutrition/hydration", { cache: "no-store" });
      if (r.ok) setState(await r.json());
    } catch { /* ignore */ }
  }, []);

  // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch on mount; every setState runs after the response
  useEffect(() => { void refresh(); }, [refresh]);

  const meta = BEVERAGE_META[beverage];
  const ethanolG = meta.ethanolG(volumeMl);
  const caffeineMg = meta.caffeineMg;

  const logDrink = useCallback(async () => {
    setSaving(true);
    try {
      await fetch("/api/nutrition/hydration", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ volume_ml: volumeMl, ethanol_g: ethanolG, caffeine_mg: caffeineMg, sodium_mg: sodiumMg }),
      });
      setOpen(false);
      setSodiumMg(0);
      await refresh();
    } finally {
      setSaving(false);
    }
  }, [volumeMl, ethanolG, caffeineMg, sodiumMg, refresh]);

  if (!state) return null;

  const pct = Math.min(100, Math.round((state.effectiveMl / Math.max(1, state.targets.waterBeverageMl)) * 100));
  const sodiumPct = Math.min(
    100,
    Math.round((state.sodiumMg / Math.max(1, state.targets.sodiumMg)) * 100),
  );

  return (
    <div data-testid="hydration-card" className="py-4">
      <div className="flex items-center justify-between gap-5">
        <div className="min-w-0 flex-1">
          <p className="flex justify-between gap-4">
            <span className="font-[650]">Water</span>
            <span className="tnum">{pct}%</span>
          </p>
          <div data-testid="hydration-ring" className="my-2 h-3 overflow-hidden rounded-[6px] bg-line">
            <div className="h-full bg-green" style={{ width: `${pct}%` }} />
          </div>
          <p className="text-[16px] text-soft tnum">
            {state.effectiveMl} / {state.targets.waterBeverageMl} mL
          </p>
          <p className="text-[16px] text-soft tnum">
            Na {state.sodiumMg} / {state.targets.sodiumMg} mg, {sodiumPct}%
          </p>
        </div>
        <button type="button" onClick={() => setOpen((x) => !x)} aria-label="Toggle drink logger" aria-expanded={open} data-testid="hydration-toggle" className="ghost small">
          {open ? "Close" : "+ Log"}
        </button>
      </div>

      {open && (
        <div className="space-y-5 pt-5">
          <Choice
            name="Beverage"
            value={beverage}
            onChange={(b) => { setBeverage(b); setVolumeMl(BEVERAGE_META[b].defaultVolume); }}
            options={(Object.keys(BEVERAGE_META) as Beverage[]).map((b) => ({ key: b, label: BEVERAGE_META[b].label }))}
          />
          <Slider name="Volume" shown={`${volumeMl} mL`} min={50} max={1000} step={25} value={volumeMl} onChange={(e) => setVolumeMl(Number(e.target.value))} />
          <Slider name="Added sodium" shown={`${sodiumMg} mg`} min={0} max={800} step={100} value={sodiumMg} onChange={(e) => setSodiumMg(Number(e.target.value))} />
          {(ethanolG > 0 || caffeineMg > 0) && (
            <p className="text-soft">
              {ethanolG > 0 && <>Ethanol ~{ethanolG} g </>}
              {caffeineMg > 0 && <>Caffeine ~{caffeineMg} mg</>}
            </p>
          )}
          <button type="button" onClick={() => void logDrink()} disabled={saving} data-testid="hydration-submit" className="btn">
            {saving ? "Logging…" : "Submit drink"}
          </button>
        </div>
      )}
    </div>
  );
}
