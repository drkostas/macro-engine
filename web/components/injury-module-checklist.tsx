"use client";

import type { InjuryNutritionModule } from "@/lib/injured";

interface Props {
  module: InjuryNutritionModule;
}

export function InjuryModuleChecklist({ module }: Props) {
  if (module.supplements.length === 0) return null;
  return (
    <div>
      <p className="text-[15px] text-soft">
        Supplements{" "}
        <span data-testid="injury-rationale" title={module.rationale} aria-label={module.rationale} className="cursor-help">
          ⓘ
        </span>
      </p>
      <ul className="flex flex-wrap gap-x-5">
        {module.supplements.map((s) => (
          <li key={s}>{s}</li>
        ))}
      </ul>
    </div>
  );
}
