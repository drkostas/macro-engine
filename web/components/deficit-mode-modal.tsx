"use client";

import { useEffect } from "react";

import type { Mode } from "@/lib/mode-engine";
import { MODE_COPY } from "@/lib/mode-copy";

interface Props {
  mode: Mode | null;
  onClose: () => void;
}

/**
 * Per-mode info modal. Purely presentational — receives a mode, pulls copy
 * from MODE_COPY, and renders purpose + rules + citations. Closes on Escape
 * or background click.
 */
export function DeficitModeModal({ mode, onClose }: Props) {
  useEffect(() => {
    if (!mode) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [mode, onClose]);

  if (!mode) return null;

  const copy = MODE_COPY[mode];

  return (
    <div role="dialog" aria-modal="true" aria-labelledby="deficit-mode-modal-title" onClick={onClose} className="veil">
      <div onClick={(e) => e.stopPropagation()} className="sheet">
        <div className="flex items-start justify-between gap-5">
          <h2 id="deficit-mode-modal-title" className="part">
            {copy.label}
          </h2>
          <button type="button" onClick={onClose} aria-label="Close" className="link flex-none">
            Close
          </button>
        </div>
        <p className="mt-1 text-soft">{copy.tagline}</p>
        <p className="mt-5">{copy.description}</p>

        <h3 className="mb-1.5 mt-6">Rules</h3>
        <ul className="list-disc space-y-1 pl-5 marker:text-green">
          {copy.rules.map((rule) => (
            <li key={rule}>{rule}</li>
          ))}
        </ul>

        <h3 className="mb-1.5 mt-6">Research basis</h3>
        <ul className="text-[16px] text-soft">
          {copy.citations.map((cite) => (
            <li key={cite}>{cite}</li>
          ))}
        </ul>
      </div>
    </div>
  );
}
