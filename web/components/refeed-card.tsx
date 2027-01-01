"use client";

import { useState } from "react";

import type { RefeedTargets } from "@/lib/refeed";
import { Facts, Fold } from "./look/parts";

interface Props {
  refeed: {
    detected: boolean;
    suggestedTargets: RefeedTargets | null;
  };
}

/**
 * Dashboard card surfacing M6 refeed signals.
 * - Celebration badge when today's logged macros match the implicit refeed rule
 *   (kcal ≥ 95% TDEE, carbs ≥ 5 g/kg, fat ≤ 1.0 g/kg)
 * - Expandable "Plan a refeed" block showing the suggested macro targets so
 *   users can build a refeed day proactively.
 */
export function RefeedCard({ refeed }: Props) {
  const [expanded, setExpanded] = useState(false);
  const { detected, suggestedTargets } = refeed;

  // Hide entirely when we have no data at all (e.g. onboarding state)
  if (!suggestedTargets && !detected) return null;

  return (
    <div data-testid="refeed-card">
      {detected && (
        <div role="status" data-testid="refeed-detection-badge" className="note good my-4">
          <p className="font-[650]">Refeed logged today</p>
          <p className="text-soft">Deficit-duration counter reduced by 3 days.</p>
        </div>
      )}
      {suggestedTargets && (
        <div data-testid="refeed-plan-block">
          <Fold title="Plan a refeed" open={expanded} onToggle={() => setExpanded((x) => !x)}>
            <p className="mb-4 text-soft">
              Carb-heavy, moderate protein, low fat. Logging one resets 3 days off the deficit-duration counter (6 for a
              2-day refeed).
            </p>
            <Facts
              facts={[
                { name: "Kcal", value: suggestedTargets.kcal },
                { name: "Protein", value: suggestedTargets.proteinG, unit: "g" },
                { name: "Carbs", value: suggestedTargets.carbsG, unit: "g" },
                { name: "Fat", value: suggestedTargets.fatG, unit: "g" },
              ]}
            />
          </Fold>
        </div>
      )}
    </div>
  );
}
