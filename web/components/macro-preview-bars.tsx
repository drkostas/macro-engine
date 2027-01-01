"use client";

interface MacroPreviewBarsProps {
  current: { calories: number; protein: number; carbs: number; fat: number };
  budget: { calories: number; protein: number; carbs: number; fat: number };
}

const MACROS = [
  { key: "protein", label: "Protein", unit: " g" },
  { key: "carbs", label: "Carbs", unit: " g" },
  { key: "fat", label: "Fat", unit: " g" },
  { key: "calories", label: "Kcal", unit: "" },
] as const;

/** What the meal holds, each number over what the day leaves for this meal. Yellow is more than that. */
export function MacroPreviewBars({ current, budget }: MacroPreviewBarsProps) {
  return (
    <dl className="grid grid-cols-4 gap-x-3">
      {MACROS.map(({ key, label, unit }) => (
        <div key={key}>
          <dt className="text-[15px]">{label}</dt>
          <dd className={`big text-[22px] ${Math.round(current[key]) > Math.round(budget[key]) ? "text-hot" : ""}`}>
            {Math.round(current[key])}
            {unit}
          </dd>
          <dd className="text-[15px] text-soft tnum">
            of {Math.round(budget[key])}
            {unit}
          </dd>
        </div>
      ))}
    </dl>
  );
}
