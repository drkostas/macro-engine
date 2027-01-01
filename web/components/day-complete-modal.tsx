"use client";

export interface DayCompleteData {
  actualCalories: number;
  targetCalories: number;
  tdee: number;
  goalDeficit: number;
  actualProtein: number;
  proteinTarget: number;
  streak?: number;
}

interface Props {
  open: boolean;
  data: DayCompleteData | null;
  onDismiss: () => void;
}

function renderAdherence(d: DayCompleteData) {
  const actualDeficit = Math.round(d.tdee - d.actualCalories);
  const goal = Math.round(d.goalDeficit);
  if (goal <= 0) {
    return { tone: "neutral" as const, text: "Day logged." };
  }
  if (actualDeficit >= goal) {
    const margin = actualDeficit - goal;
    return {
      tone: "success" as const,
      text: margin > 50
        ? `Deficit hit with ${margin} kcal to spare.`
        : `Deficit hit on target (${actualDeficit} vs ${goal}).`,
    };
  }
  if (actualDeficit >= goal - 100) {
    return {
      tone: "warn" as const,
      text: `Close to target (${actualDeficit} vs ${goal}). Missed by ${goal - actualDeficit} kcal.`,
    };
  }
  if (actualDeficit < 0) {
    return {
      tone: "danger" as const,
      text: `Ate ${Math.abs(actualDeficit)} kcal over maintenance today.`,
    };
  }
  return {
    tone: "danger" as const,
    text: `Deficit short by ${goal - actualDeficit} kcal (${actualDeficit} vs ${goal}).`,
  };
}

function renderProtein(d: DayCompleteData) {
  if (d.proteinTarget <= 0) return null;
  const hit = d.actualProtein >= d.proteinTarget * 0.9;
  return {
    hit,
    text: hit
      ? `Protein hit (${Math.round(d.actualProtein)}g / ${d.proteinTarget}g).`
      : `Protein short (${Math.round(d.actualProtein)}g / ${d.proteinTarget}g).`,
  };
}

function isStreakMilestone(streak: number): "7" | "30" | "100" | null {
  if (streak === 100) return "100";
  if (streak === 30) return "30";
  if (streak === 7) return "7";
  return null;
}

export function DayCompleteModal({ open, data, onDismiss }: Props) {
  if (!open || !data) return null;

  const adherence = renderAdherence(data);
  const protein = renderProtein(data);
  const milestone = isStreakMilestone(data.streak ?? 0);

  const toneClass = { success: "text-green", warn: "text-hot", danger: "text-alarm", neutral: "" }[adherence.tone];
  const summary = [
    ["Ate", data.actualCalories],
    ["Target", data.targetCalories],
    ["Burn", data.tdee],
  ] as const;

  return (
    <div className="veil" role="dialog" aria-modal="true" aria-label="Day complete" onClick={onDismiss}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <h2 className="title">Day closed</h2>
        {milestone && (
          <p className="mt-2 text-[22px] font-[650] text-hot" aria-label="Streak milestone">
            {milestone}-day streak!
          </p>
        )}
        <p className={`mt-4 ${toneClass}`}>{adherence.text}</p>
        {protein && <p className={`mt-1 ${protein.hit ? "text-green" : "text-hot"}`}>{protein.text}</p>}
        {typeof data.streak === "number" && data.streak > 0 && !milestone && (
          <p className="mt-1">
            {data.streak} day{data.streak === 1 ? "" : "s"} on track.
          </p>
        )}

        <dl className="my-7 flex flex-wrap gap-x-9 gap-y-4">
          {summary.map(([name, kcal]) => (
            <div key={name}>
              <dt className="text-[15px] text-soft">{name}</dt>
              <dd className="big text-[26px]">{Math.round(kcal).toLocaleString("en-US")}</dd>
            </div>
          ))}
        </dl>

        <button type="button" onClick={onDismiss} className="btn w-full">
          Done
        </button>
      </div>
    </div>
  );
}
