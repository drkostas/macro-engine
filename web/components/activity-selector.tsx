"use client";

import { useState, useEffect } from "react";
import { InfoTip } from "./info-tip";
import { Round } from "./look/parts";

interface Routine {
  hevy_title: string;
  avg_calories: number;
  avg_duration_s: number;
  session_count: number;
}

interface ActivitySelectorProps {
  date: string;
  trainingDayType: string;
  runEnabled?: boolean;
  selectedWorkouts?: string[];
  expectedSteps?: number;
  disabled?: boolean;
  onChanged: () => void;
  autoDetected?: { run: boolean; gym: string[] };
}

export function ActivitySelector({
  date, runEnabled = false, selectedWorkouts = [],
  expectedSteps, disabled = false, onChanged, autoDetected,
}: ActivitySelectorProps) {
  const [routines, setRoutines] = useState<Routine[]>([]);
  const [run, setRun] = useState(runEnabled);
  const [workouts, setWorkouts] = useState<Set<string>>(new Set(selectedWorkouts));
  const [steps, setSteps] = useState(expectedSteps ?? 10000);
  const [lastDelta, setLastDelta] = useState<{ label: string; cals: number } | null>(null);

  useEffect(() => {
    fetch("/api/nutrition/workout-calories")
      .then((r) => r.json())
      .then((d) => setRoutines(d.routines ?? []))
      .catch(() => {});
  }, []);

  // Clear delta after 3s
  useEffect(() => {
    if (!lastDelta) return;
    const t = setTimeout(() => setLastDelta(null), 3000);
    return () => clearTimeout(t);
  }, [lastDelta]);

  const save = async (updates: Record<string, unknown>) => {
    await fetch("/api/nutrition/activity-select", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ date, ...updates }),
    });
    onChanged();
  };

  const toggleRun = () => {
    const next = !run;
    setRun(next);
    setLastDelta({ label: "Run", cals: next ? 200 : -200 });
    save({ run_enabled: next, selected_workouts: [...workouts], expected_steps: steps });
  };

  const toggleWorkout = (title: string, avgCal: number) => {
    const next = new Set(workouts);
    const adding = !next.has(title);
    if (adding) next.add(title);
    else next.delete(title);
    setWorkouts(next);
    setLastDelta({ label: title.substring(0, 15), cals: adding ? avgCal : -avgCal });
    save({ run_enabled: run, selected_workouts: [...next], expected_steps: steps });
  };

  // Sum selected workout calories for display
  const selectedCals = routines
    .filter((r) => workouts.has(r.hevy_title))
    .reduce((s, r) => s + r.avg_calories, 0);
  const totalActivityCals = selectedCals + (run ? 200 : 0);

  const walk = (n: number) => {
    setSteps(n);
    save({ run_enabled: run, selected_workouts: [...workouts], expected_steps: n });
  };

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-x-5">
        <h3 className="flex items-center text-[20px]">
          Activity
          <InfoTip text="Toggle today's planned activities. Each adds its average calories to your daily target, giving you more food budget on training days." />
        </h3>
        <p role="status" className="tnum">
          {lastDelta && (
            <span className={lastDelta.cals > 0 ? "text-green" : "text-alarm"}>
              {lastDelta.cals > 0 ? "+" : ""}{lastDelta.cals} from {lastDelta.label}
            </span>
          )}
          {lastDelta && totalActivityCals > 0 && ", "}
          {totalActivityCals > 0 && <span className="text-green">+{totalActivityCals} kcal</span>}
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={toggleRun} disabled={disabled} aria-pressed={run} className="chip">
          Run {run ? "ON" : "OFF"}
          {autoDetected?.run && <span className="text-[15px] font-[450]">found by itself</span>}
        </button>
        {routines.map((r) => (
          <button key={r.hevy_title} type="button" onClick={() => toggleWorkout(r.hevy_title, r.avg_calories)} disabled={disabled} aria-pressed={workouts.has(r.hevy_title)} className="chip">
            {r.hevy_title}
            <span className="text-[15px] font-[450] tnum">
              ~{r.avg_calories} kcal{autoDetected?.gym.includes(r.hevy_title) && ", found by itself"}
            </span>
          </button>
        ))}
      </div>

      <div className="mt-5 flex items-center gap-3">
        <span>Steps</span>
        <Round sign="less" quiet aria-label="1,000 steps less" disabled={disabled} onClick={() => walk(steps - 1000)} />
        <span className="w-[72px] text-center text-[20px] font-[650] tnum">{steps.toLocaleString("en-US")}</span>
        <Round sign="more" quiet aria-label="1,000 steps more" disabled={disabled} onClick={() => walk(steps + 1000)} />
      </div>
    </div>
  );
}
