"use client";

import { useEffect, useRef, useState } from "react";

interface WeighInWidgetProps {
  currentWeight: number;
  onSaved: (newWeight: number) => void;
}

export function WeighInWidget({ currentWeight, onSaved }: WeighInWidgetProps) {
  const [open, setOpen] = useState(false);
  const [val, setVal] = useState(currentWeight);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) inputRef.current?.select();
  }, [open]);

  // Keep val in sync when the prop updates (e.g. refetch after save): state adjusted during
  // render (React's derived-state pattern) instead of a setState inside an effect.
  const [syncedFrom, setSyncedFrom] = useState(currentWeight);
  if (currentWeight !== syncedFrom) {
    setSyncedFrom(currentWeight);
    setVal(currentWeight);
  }

  const save = async () => {
    setError(null);
    if (val < 20 || val > 400) {
      setError("20-400 kg");
      return;
    }
    setSaving(true);
    try {
      const resp = await fetch("/api/nutrition/weigh-in", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ weight_kg: val }),
      });
      if (!resp.ok) {
        setError("Save failed");
        return;
      }
      onSaved(val);
      setOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const cancel = () => {
    setVal(currentWeight);
    setError(null);
    setOpen(false);
  };

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => { setVal(currentWeight); setOpen(true); }}
        className="inline-flex min-h-[44px] items-center gap-2.5 tnum"
        aria-label="Update weight"
      >
        <span className="big text-[26px]">{currentWeight.toFixed(1)} kg</span>
        <span className="text-[16px] underline underline-offset-4">change</span>
      </button>
    );
  }

  return (
    <span className="flex flex-wrap items-center gap-3">
      <input
        ref={inputRef}
        type="number"
        aria-label="Weight in kilograms"
        step="0.1"
        min="20"
        max="400"
        value={val}
        onChange={(e) => setVal(Number(e.target.value))}
        onKeyDown={(e) => {
          if (e.key === "Enter") save();
          if (e.key === "Escape") cancel();
        }}
        className="field !w-24 text-right tnum"
      />
      <span>kg</span>
      <button type="button" onClick={save} disabled={saving} className="btn small">
        {saving ? "..." : "Save"}
      </button>
      <button type="button" onClick={cancel} className="link">
        Cancel
      </button>
      {error && <span className="text-alarm">{error}</span>}
    </span>
  );
}
