"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

import {
  ALL_METHODS,
  navyTapeFfmKg,
  type Method,
  type Sex,
} from "@/lib/body-comp";
import { Answer } from "./look/parts";

interface AnchorRow {
  id: number;
  date: string;
  method: Method;
  ffm_kg: number;
  sigma_kg: number;
  effective_sigma_kg: number;
  notes: string | null;
}

interface GetResponse {
  current: AnchorRow;
  history: AnchorRow[];
}

interface Toast {
  tone: "success" | "error";
  text: string;
}

const METHOD_LABEL: Record<Method, string> = {
  dexa: "DEXA",
  caliper: "Caliper 3-site",
  navy: "Navy tape",
  bia: "BIA (e.g. Index S2)",
  nhanes: "NHANES estimate",
};

const SOFT_STALE_WEEKS = 8;
const HARD_STALE_WEEKS = 12;

function weeksSince(iso: string): number {
  const ms = Date.now() - new Date(iso + "T00:00:00Z").getTime();
  return ms / (7 * 24 * 60 * 60 * 1000);
}

/**
 * Settings section for logging body-composition anchors. Supports direct FFM
 * entry (DEXA/BIA/caliper) and Navy tape (neck/waist/height/weight → computed
 * FFM with a live preview). Includes a staleness banner when the current
 * anchor is past the 8-week reminder threshold.
 */
export function BodyCompEntry() {
  const [data, setData] = useState<GetResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState<Toast | null>(null);

  const [method, setMethod] = useState<Method>("navy");
  const [ffmDirect, setFfmDirect] = useState<string>("");
  const [notes, setNotes] = useState<string>("");
  const [date, setDate] = useState<string>(() => new Date().toISOString().split("T")[0]);

  // Navy tape inputs
  const [sex, setSex] = useState<Sex>("male");
  const [weightKg, setWeightKg] = useState<string>("");
  const [neckCm, setNeckCm] = useState<string>("");
  const [waistCm, setWaistCm] = useState<string>("");
  const [heightCm, setHeightCm] = useState<string>("");
  const [hipCm, setHipCm] = useState<string>("");

  const refresh = useCallback(async () => {
    try {
      const r = await fetch("/api/nutrition/ffm-anchor", { cache: "no-store" });
      if (r.status === 404) {
        setData(null);
        return;
      }
      if (!r.ok) {
        setToast({ tone: "error", text: `Failed to load anchors (${r.status})` });
        return;
      }
      const body = (await r.json()) as GetResponse;
      setData(body);
    } catch {
      setToast({ tone: "error", text: "Failed to load anchors" });
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch on mount; every setState runs after the response
    void refresh();
  }, [refresh]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  // Live Navy tape preview. Returns null if inputs are incomplete or invalid.
  const navyPreview = useMemo(() => {
    if (method !== "navy") return null;
    const weight = Number(weightKg);
    const neck = Number(neckCm);
    const waist = Number(waistCm);
    const height = Number(heightCm);
    const hip = Number(hipCm);
    if (!weight || !neck || !waist || !height) return null;
    if (sex === "female" && !hip) return null;
    try {
      return navyTapeFfmKg({
        weightKg: weight,
        neckCm: neck,
        waistCm: waist,
        heightCm: height,
        sex,
        hipCm: sex === "female" ? hip : null,
      });
    } catch {
      return null;
    }
  }, [method, sex, weightKg, neckCm, waistCm, heightCm, hipCm]);

  const submit = useCallback(async () => {
    let ffm: number;
    if (method === "navy") {
      if (navyPreview == null) {
        setToast({ tone: "error", text: "Fill in all Navy tape inputs first" });
        return;
      }
      ffm = navyPreview;
    } else {
      ffm = Number(ffmDirect);
      if (!Number.isFinite(ffm) || ffm <= 0) {
        setToast({ tone: "error", text: "Enter a positive FFM value" });
        return;
      }
    }

    setLoading(true);
    try {
      const r = await fetch("/api/nutrition/ffm-anchor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          date,
          method,
          ffm_kg: Number(ffm.toFixed(2)),
          notes: notes || undefined,
        }),
      });
      const body = await r.json();
      if (!r.ok) {
        setToast({ tone: "error", text: body.error ?? "Failed to log anchor" });
        return;
      }
      setToast({ tone: "success", text: `Logged ${METHOD_LABEL[method]} anchor` });
      setFfmDirect("");
      setNotes("");
      await refresh();
    } finally {
      setLoading(false);
    }
  }, [method, navyPreview, ffmDirect, date, notes, refresh]);

  const staleBanner = useMemo(() => {
    if (!data?.current) return null;
    const weeks = weeksSince(data.current.date);
    if (weeks >= HARD_STALE_WEEKS) {
      return {
        tone: "strong" as const,
        text: `Your last body-comp measurement is ${Math.floor(weeks)} weeks old. CI widening is active — log a fresh one to tighten your FFM estimate.`,
      };
    }
    if (weeks >= SOFT_STALE_WEEKS) {
      return {
        tone: "soft" as const,
        text: `Your last body-comp measurement is ${Math.floor(weeks)} weeks old. Logging a fresh one keeps your estimate sharp.`,
      };
    }
    return null;
  }, [data]);

  return (
    <div>
      <p className="mb-6 max-w-[66ch] text-soft">
        Log FFM anchors from DEXA, calipers, Navy tape, BIA, or NHANES. The most recent anchor drives your current FFM
        estimate (no blending).
      </p>

      {staleBanner && (
        <p role="status" data-testid="body-comp-stale-banner" className={`note mb-6 max-w-[66ch] ${staleBanner.tone === "strong" ? "alarm" : ""}`}>
          {staleBanner.text}
        </p>
      )}

      {data?.current && (
        <div className="mb-8">
          <p className="text-[15px] text-soft">Current anchor</p>
          <p className="big text-[26px]">
            <span>{data.current.ffm_kg.toFixed(1)} kg</span>
            <span className="text-soft"> ± {data.current.effective_sigma_kg.toFixed(1)}</span>
          </p>
          <p className="text-soft">
            {METHOD_LABEL[data.current.method]}, logged {data.current.date}
          </p>
        </div>
      )}

      <div className="grid max-w-[560px] gap-5 sm:grid-cols-2">
        <label>
          Method
          <select value={method} onChange={(e) => setMethod(e.target.value as Method)} className="field mt-1.5">
            {ALL_METHODS.filter((m) => m !== "nhanes").map((m) => (
              <option key={m} value={m}>{METHOD_LABEL[m]}</option>
            ))}
          </select>
        </label>
        <label>
          Measurement date
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="field mt-1.5" />
        </label>

        {method === "navy" ? (
          <>
            <div className="flex gap-7 sm:col-span-2">
              <label className="flex min-h-[40px] items-center gap-2.5">
                <input type="radio" checked={sex === "male"} onChange={() => setSex("male")} /> Male
              </label>
              <label className="flex min-h-[40px] items-center gap-2.5">
                <input type="radio" checked={sex === "female"} onChange={() => setSex("female")} /> Female
              </label>
            </div>
            <InputCm label="Weight" unit="kg" value={weightKg} onChange={setWeightKg} />
            <InputCm label="Height" value={heightCm} onChange={setHeightCm} />
            <InputCm label="Neck" value={neckCm} onChange={setNeckCm} />
            <InputCm label="Waist" value={waistCm} onChange={setWaistCm} />
            {sex === "female" && <InputCm label="Hip" value={hipCm} onChange={setHipCm} />}
            {navyPreview != null && (
              <p className="sm:col-span-2" data-testid="navy-preview">
                Estimated FFM: <span className="font-[650] tnum">{navyPreview.toFixed(1)} kg</span>
              </p>
            )}
          </>
        ) : (
          <label>
            FFM (kg)
            <input type="number" step="0.1" value={ffmDirect} onChange={(e) => setFfmDirect(e.target.value)} placeholder="e.g. 56.5" className="field mt-1.5" />
          </label>
        )}

        <input type="text" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Notes (optional)" aria-label="Notes" className="field sm:col-span-2" />
      </div>

      <button type="button" onClick={() => void submit()} disabled={loading} className="btn mt-6">
        {loading ? "Logging…" : "Log anchor"}
      </button>

      {toast && <Answer tone={toast.tone}>{toast.text}</Answer>}

      {data?.history && data.history.length > 1 && (
        <div className="mt-10 max-w-[560px]">
          <h3>History</h3>
          <ul className="rows">
            {data.history.slice(1).map((a) => (
              <li key={a.id} className="flex flex-wrap justify-between gap-x-5 py-2.5">
                <span>{METHOD_LABEL[a.method]}</span>
                <span className="tnum">{a.ffm_kg.toFixed(1)} ± {a.effective_sigma_kg.toFixed(1)} kg</span>
                <span className="w-full text-[16px] text-soft tnum">{a.date}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function InputCm({
  label, value, onChange, unit = "cm",
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  unit?: string;
}) {
  return (
    <label>
      {label} ({unit})
      <input type="number" step="0.1" value={value} onChange={(e) => onChange(e.target.value)} className="field mt-1.5" />
    </label>
  );
}
