"use client";

import { useState, useRef, useEffect, useLayoutEffect } from "react";

interface InfoTipProps {
  text: string;
  children?: React.ReactNode;
}

/**
 * A few words that open over an info sign, by hover or tap.
 */
export function InfoTip({ text, children }: InfoTipProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLSpanElement>(null);
  const [shift, setShift] = useState("50%");

  // The words stay on the screen, also when the sign stands at its edge.
  useLayoutEffect(() => {
    if (!open || !ref.current) return;
    const box = ref.current.getBoundingClientRect();
    const half = Math.min(300, window.innerWidth - 48) / 2;
    const middle = box.left + box.width / 2;
    const wanted = Math.min(Math.max(middle, half + 16), window.innerWidth - half - 16);
    setShift(`${wanted - box.left}px`);
  }, [open]);

  // Close on outside click (mobile)
  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [open]);

  return (
    <span className="relative inline-flex items-center align-middle" ref={ref}>
      {children ?? (
        <button
          type="button"
          onClick={() => setOpen(!open)}
          onMouseEnter={() => setOpen(true)}
          onMouseLeave={() => setOpen(false)}
          className="flex h-9 w-9 cursor-help items-center justify-center text-soft hover:text-on"
          aria-label="More info"
        >
          <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
            <circle cx="9" cy="9" r="7.8" fill="none" stroke="currentColor" strokeWidth="1.8" />
            <path d="M9 8v5M9 4.8v.4" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
          </svg>
        </button>
      )}
      {open && (
        <span role="tooltip" style={{ left: shift }} className="absolute bottom-full z-50 mb-1 w-[min(300px,calc(100vw-48px))] -translate-x-1/2 rounded-[10px] bg-on px-4 py-3 text-left text-[16px] font-[450] leading-snug tracking-normal text-ink">
          {text}
        </span>
      )}
    </span>
  );
}
