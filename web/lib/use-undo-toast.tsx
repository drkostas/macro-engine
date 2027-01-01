"use client";

import { createContext, useCallback, useContext, useRef, useState } from "react";

export interface UndoAction {
  label: string;
  onUndo: () => Promise<void> | void;
  timeoutMs?: number;
}

interface UndoToastContextValue {
  show: (action: UndoAction) => void;
}

const UndoToastContext = createContext<UndoToastContextValue | null>(null);

export function UndoToastProvider({ children }: { children: React.ReactNode }) {
  const [current, setCurrent] = useState<UndoAction | null>(null);
  const [undoing, setUndoing] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clear = () => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setCurrent(null);
    setUndoing(false);
  };

  const show = useCallback((action: UndoAction) => {
    if (timerRef.current) clearTimeout(timerRef.current);
    setCurrent(action);
    setUndoing(false);
    timerRef.current = setTimeout(() => {
      setCurrent(null);
      timerRef.current = null;
    }, action.timeoutMs ?? 5000);
  }, []);

  const onUndoClick = async () => {
    if (!current || undoing) return;
    setUndoing(true);
    if (timerRef.current) clearTimeout(timerRef.current);
    try {
      await current.onUndo();
    } finally {
      clear();
    }
  };

  return (
    <UndoToastContext.Provider value={{ show }}>
      {children}
      {current && (
        <div className="toast" role="status" aria-live="polite" aria-label="Undo action">
          <span>{current.label}</span>
          <button type="button" onClick={onUndoClick} disabled={undoing} className="link font-[700]">
            {undoing ? "..." : "Undo"}
          </button>
          <button type="button" onClick={clear} aria-label="Dismiss" className="-mr-2 flex h-10 w-8 items-center justify-center">
            <svg width="13" height="13" viewBox="0 0 14 14" aria-hidden="true">
              <path d="M1.5 1.5l11 11M12.5 1.5l-11 11" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
            </svg>
          </button>
        </div>
      )}
    </UndoToastContext.Provider>
  );
}

export function useUndoToast() {
  const ctx = useContext(UndoToastContext);
  if (!ctx) throw new Error("useUndoToast must be used inside UndoToastProvider");
  return ctx;
}
