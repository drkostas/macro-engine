"use client";

import { useCallback, useEffect, useState } from "react";

import { ALL_MODES, type Mode, type ModeConfig, type TransitionReason } from "@/lib/mode-engine";
import { MODE_COPY, transitionReasonCopy } from "@/lib/mode-copy";
import { DeficitModeModal } from "./deficit-mode-modal";
import { Answer } from "./look/parts";

interface TransitionInfo {
  allowed: boolean;
  reason: TransitionReason | null;
  requiresBridge: Mode | null;
}

interface ModeResponse {
  current: Mode;
  config: ModeConfig;
  availableTransitions: Record<string, TransitionInfo>;
}

interface ToastState {
  tone: "success" | "error";
  text: string;
}

/**
 * Settings section that drives /api/nutrition/mode. Renders every mode as a
 * row; the current mode is highlighted, blocked modes show a muted state with
 * an inline reason, and an info button on each row opens the per-mode modal.
 */
export function DeficitModeSelector() {
  const [data, setData] = useState<ModeResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [infoMode, setInfoMode] = useState<Mode | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);

  const refresh = useCallback(async () => {
    try {
      const r = await fetch("/api/nutrition/mode", { cache: "no-store" });
      if (!r.ok) {
        setToast({ tone: "error", text: `Failed to load modes (${r.status})` });
        return;
      }
      const body = (await r.json()) as ModeResponse;
      setData(body);
    } catch {
      setToast({ tone: "error", text: "Failed to load modes" });
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch on mount; every setState runs after the response
    void refresh();
  }, [refresh]);

  // Auto-dismiss toasts after a short delay so they don't linger.
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  const switchMode = useCallback(
    async (mode: Mode) => {
      setLoading(true);
      try {
        const r = await fetch("/api/nutrition/mode", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ mode }),
        });
        const body = await r.json();
        if (!r.ok) {
          const reason = body.reason as TransitionReason | undefined;
          setToast({
            tone: "error",
            text: reason ? transitionReasonCopy(reason) : body.error ?? "Switch failed",
          });
          return;
        }
        setToast({ tone: "success", text: `Switched to ${MODE_COPY[mode].label}` });
        await refresh();
      } finally {
        setLoading(false);
      }
    },
    [refresh],
  );

  if (!data) {
    return <p className="text-soft">{toast ? toast.text : "Loading deficit modes…"}</p>;
  }

  return (
    <div>
      <p className="mb-3 max-w-[66ch] text-soft">
        Whether you lose, hold or gain weight. Some modes are gated by your BF% tier, and the row says why.
      </p>

      <div className="rows">
        {ALL_MODES.map((mode) => {
          const isCurrent = mode === data.current;
          const transition = data.availableTransitions[mode];
          const allowed = isCurrent || (transition?.allowed ?? false);
          const inlineReason =
            !isCurrent && transition && !transition.allowed && transition.reason
              ? transitionReasonCopy(transition.reason)
              : null;
          const copy = MODE_COPY[mode];

          return (
            <div key={mode} data-testid={`deficit-mode-row-${mode}`} className="flex flex-wrap items-center gap-x-5 gap-y-2 py-4">
              <span aria-hidden="true" className={`h-4 w-4 flex-none rounded-[4px] ${isCurrent ? "bg-green" : "border-2 border-soft"}`} />
              <div className="min-w-0 flex-1 basis-[220px]">
                <p>
                  <span className={allowed ? "font-[650]" : ""}>{copy.label}</span>
                  {isCurrent && <span className="text-green">, current</span>}
                </p>
                <p className={`text-[16px] ${inlineReason ? "text-hot" : "text-soft"}`}>{inlineReason ?? copy.tagline}</p>
              </div>
              <div className="flex items-center gap-5">
                <button type="button" onClick={() => setInfoMode(mode)} aria-label={`About ${copy.label}`} className="link">
                  About
                </button>
                <button
                  type="button"
                  disabled={loading || isCurrent || !allowed}
                  onClick={() => void switchMode(mode)}
                  className={`small min-w-[104px] ${isCurrent ? "btn" : "ghost"}`}
                >
                  {isCurrent ? "Active" : allowed ? "Switch" : "Blocked"}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {toast && <Answer tone={toast.tone}>{toast.text}</Answer>}

      <DeficitModeModal mode={infoMode} onClose={() => setInfoMode(null)} />
    </div>
  );
}
