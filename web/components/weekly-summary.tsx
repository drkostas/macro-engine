"use client";

import { useEffect, useState } from "react";
import { InfoTip } from "./info-tip";
import { number } from "@/lib/look/day";
import { Choice, Part } from "./look/parts";

interface WeekData {
  week: string;
  daysClosed: number;
  daysHit: number;
  adherencePct: number;
  avgCalories: number;
  avgTarget: number;
  avgActualDeficit: number;
  avgGoalDeficit: number;
  trainingDays: number;
  avgWeight: number | null;
  weighIns: number;
}

interface WeeklyData {
  weeks: WeekData[];
  weightChange: number | null;
}

function weekLabel(dateStr: string): string {
  const d = new Date(dateStr + "T12:00:00");
  if (isNaN(d.getTime())) return dateStr.substring(0, 10);
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

const adherenceColor = (pct: number) => (pct >= 80 ? "text-green" : pct >= 50 ? "text-hot" : "text-alarm");

export function WeeklySummary() {
  const [data, setData] = useState<WeeklyData | null>(null);
  const [weeks, setWeeks] = useState(4);

  useEffect(() => {
    fetch(`/api/nutrition/weekly-summary?weeks=${weeks}`)
      .then((r) => r.json())
      .then((d) => { if (!d.error) setData(d); })
      .catch(() => {});
  }, [weeks]);

  if (!data || data.weeks.length === 0) {
    return (
      <Part title="Week by week">
        <p className="text-soft">No weekly data yet. Close more days to see your trends.</p>
      </Part>
    );
  }

  const num = "py-2.5 pl-3 text-right";
  const change = data.weightChange;
  return (
    <Part
      title={
        <>
          Week by week
          <InfoTip text="Adherence shows % of closed days you hit your deficit goal. Training days include any run/gym activity." />
        </>
      }
      under={
        change != null && (
          <>
            Weight change in {weeks} weeks{" "}
            <span className={`font-[650] tnum ${change < 0 ? "text-green" : change > 0.3 ? "text-hot" : "text-on"}`}>
              {change > 0 ? "+" : ""}{change} kg
            </span>
          </>
        )
      }
      action={<Choice name="Weeks" options={[4, 8, 12].map((w) => ({ key: w, label: `${w}w` }))} value={weeks} onChange={setWeeks} />}
    >
      <table className="w-full text-[16px] tnum">
        <thead className="text-[15px] text-soft">
          <tr>
            <th className="text-left font-[450]">Week</th>
            <th className="pl-3 text-right font-[450]">Hit</th>
            <th className="pl-3 text-right font-[450]">Kcal</th>
            <th className="pl-3 text-right font-[450]">Deficit</th>
            <th className="pl-3 text-right font-[450] max-sm:hidden">Training</th>
            <th className="pl-3 text-right font-[450]">Weight</th>
          </tr>
        </thead>
        <tbody className="rows">
          {data.weeks.map((w) => (
            <tr key={w.week}>
              <td className="py-2.5">
                {weekLabel(w.week)}
                <span className="block text-[15px] text-soft">
                  {w.daysClosed} days
                  {w.trainingDays > 0 && <span className="sm:hidden">, {w.trainingDays} training</span>}
                </span>
              </td>
              <td className={`${num} ${adherenceColor(w.adherencePct)}`}>{w.adherencePct}%</td>
              <td className={num}>{w.avgCalories > 0 ? number(w.avgCalories) : "–"}</td>
              <td className={`${num} ${w.avgActualDeficit >= w.avgGoalDeficit ? "text-green" : "text-hot"}`}>
                {w.avgActualDeficit > 0 ? w.avgActualDeficit : "–"}
              </td>
              <td className={`${num} max-sm:hidden`}>{w.trainingDays > 0 ? w.trainingDays : "–"}</td>
              <td className={num}>{w.avgWeight != null ? w.avgWeight.toFixed(1) : "–"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Part>
  );
}
