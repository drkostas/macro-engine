"use client";

import { InfoTip } from "./info-tip";
import { number } from "@/lib/look/day";
import { Part } from "./look/parts";

interface TrendDay {
  date: string;
  target_calories: number;
  actual_calories: number | null;
  tdee_used: number | null;
  deficit_used: number | null;
  status: string;
  training_day_type?: string;
}

interface TrendTableProps {
  days: TrendDay[];
  currentDate: string;
}

const DAY_TYPE_SHORT: Record<string, string> = {
  rest: "Rest", easy_run: "Easy", hard_run: "Hard", long_run: "Long",
  gym: "Gym", gym_and_run: "Gym, run", race: "Race", race_eve: "Race eve",
};

function shortDate(d: string): string {
  const dateStr = d.includes("T") ? d : d + "T12:00:00";
  const date = new Date(dateStr);
  if (isNaN(date.getTime())) return d.substring(0, 10);
  return date.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
}

export function TrendTable({ days, currentDate }: TrendTableProps) {
  if (days.length === 0) return null;

  let totalAte = 0;
  let totalBurn = 0;
  let totalDeficit = 0;
  let totalGoal = 0;
  let closedDays = 0;

  for (const d of days) {
    if (d.status === "closed" && d.actual_calories != null) {
      totalAte += d.actual_calories;
      totalBurn += d.tdee_used ?? 0;
      totalDeficit += (d.tdee_used ?? 0) - d.actual_calories;
      totalGoal += d.deficit_used ?? 0;
      closedDays++;
    }
  }

  const num = "py-2.5 pl-3 text-right";
  return (
    <Part
      title={
        <>
          The last 7 days
          <InfoTip text="Daily nutrition summary. Green deficit = you hit your goal. Yellow = close. Coral = missed. Training type shows why targets differ day-to-day." />
        </>
      }
    >
      <table className="w-full text-[16px] tnum">
        <thead className="text-[15px] text-soft">
          <tr>
            <th className="text-left font-[450]">Day</th>
            <th className="pl-3 text-left font-[450] max-sm:hidden">Type</th>
            <th className="pl-3 text-right font-[450]">Ate</th>
            <th className="pl-3 text-right font-[450] max-md:hidden">Burn</th>
            <th className="pl-3 text-right font-[450]">Deficit</th>
            <th className="pl-3 text-right font-[450]">Goal</th>
          </tr>
        </thead>
        <tbody className="rows">
          {days.map((d) => {
            const isCurrentDay = d.date.substring(0, 10) === currentDate.substring(0, 10);
            const ate = d.actual_calories ?? 0;
            const burn = d.tdee_used ?? 0;
            const deficit = burn - ate;
            const goal = d.deficit_used ?? 0;
            const isClosed = d.status === "closed";
            const type = d.training_day_type ?? "rest";
            const tone = !isClosed || goal <= 0 ? "text-soft" : deficit >= goal ? "text-green" : deficit >= goal - 100 ? "text-hot" : "text-alarm";
            return (
              <tr key={d.date} className={isCurrentDay ? "font-[650]" : ""}>
                <td className="py-2.5">
                  {shortDate(d.date)}
                  <span className="block text-[15px] font-[450] text-soft sm:hidden">{DAY_TYPE_SHORT[type] ?? type}</span>
                </td>
                <td className="pl-3 font-[450] text-soft max-sm:hidden">{DAY_TYPE_SHORT[type] ?? type}</td>
                <td className={num}>{isClosed ? number(ate) : "–"}</td>
                <td className={`${num} max-md:hidden`}>{burn > 0 ? number(burn) : "–"}</td>
                <td className={`${num} ${tone}`}>{isClosed ? number(deficit) : "–"}</td>
                <td className={`${num} text-soft`}>{goal > 0 ? number(goal) : "–"}</td>
              </tr>
            );
          })}
          {closedDays > 0 && (
            <tr className="font-[650]">
              <td className="py-2.5">{closedDays} closed</td>
              <td className="max-sm:hidden" />
              <td className={num}>{number(totalAte)}</td>
              <td className={`${num} max-md:hidden`}>{number(totalBurn)}</td>
              <td className={`${num} ${totalDeficit >= totalGoal ? "text-green" : "text-hot"}`}>{number(totalDeficit)}</td>
              <td className={`${num} text-soft`}>{number(totalGoal)}</td>
            </tr>
          )}
        </tbody>
      </table>
    </Part>
  );
}
