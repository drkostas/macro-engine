"use client";

import type { InjuryPhase } from "@/lib/injured";

interface Props {
  phase: InjuryPhase;
  daysSinceInjury: number;
}

const SEGMENTS: Array<{ key: InjuryPhase; label: string; range: string }> = [
  { key: "acute", label: "Acute", range: "0 to 10 days" },
  { key: "subacute", label: "Subacute", range: "11 to 42 days" },
  { key: "chronic", label: "Chronic", range: "from 42 days" },
];

export function PhaseProgressBar({ phase, daysSinceInjury }: Props) {
  return (
    <div data-testid="phase-progress-bar">
      <p className="mb-2 flex justify-between gap-4">
        <span className="text-soft">Recovery phase</span>
        <span className="tnum">Day {daysSinceInjury}</span>
      </p>
      <div className="grid grid-cols-3 gap-1.5">
        {SEGMENTS.map((s) => {
          const active = s.key === phase;
          return (
            <div key={s.key} data-testid={`phase-segment-${s.key}`} data-active={active ? "true" : "false"}>
              <div className={`h-3 ${active ? "bg-hot" : "bg-line"}`} />
              <p className={`mt-1.5 leading-tight ${active ? "font-[650]" : "text-soft"}`}>{s.label}</p>
              <p className="text-[15px] text-soft">{s.range}</p>
            </div>
          );
        })}
      </div>
    </div>
  );
}
