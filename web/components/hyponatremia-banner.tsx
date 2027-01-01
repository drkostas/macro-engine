"use client";

interface Props {
  active: boolean;
}

/**
 * Danger-tone warning shown when sustained high water intake without
 * electrolytes is detected. Copy steers the user toward adding sodium
 * rather than stopping water.
 */
export function HyponatremiaBanner({ active }: Props) {
  if (!active) return null;
  return (
    <div role="status" data-testid="hyponatremia-banner" className="note alarm max-w-[860px]">
      <p className="font-[650]">Hyponatremia risk</p>
      <p className="text-soft">
        High water intake without electrolytes for 3+ hours. Add sodium (~300 mg/hr of continued drinking) rather than
        reducing water.
      </p>
    </div>
  );
}
