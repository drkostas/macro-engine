"use client";

import type { Band } from "@/lib/macro-targets";

interface Props {
  band: Band;
  weightKg?: number;
}

const BAND_META: Record<Band, { label: string; gPerKg: number }> = {
  rest: { label: "Rest", gPerKg: 3.0 },
  light: { label: "Light", gPerKg: 3.5 },
  moderate: { label: "Moderate", gPerKg: 5.0 },
  hard: { label: "Hard", gPerKg: 6.5 },
  very_hard: { label: "Very hard", gPerKg: 8.0 },
};

/**
 * Today's training band. Title attribute carries the
 * carb g/kg target so hovering explains the visual without opening a modal.
 */
export function BandPill({ band, weightKg }: Props) {
  const meta = BAND_META[band];
  const totalG = weightKg ? Math.round(meta.gPerKg * weightKg) : null;
  const tooltip = totalG
    ? `${meta.label} band — ${meta.gPerKg} g/kg carbs (${totalG}g today)`
    : `${meta.label} band — ${meta.gPerKg} g/kg carbs`;

  return (
    <span title={tooltip} data-testid={`band-pill-${band}`}>
      <span className="text-soft">Load </span>
      {meta.label}
      {totalG && <span className="text-soft tnum">, {totalG} g carbs</span>}
    </span>
  );
}
