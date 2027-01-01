"use client";

import { useEffect, useState } from "react";
import { InfoTip } from "./info-tip";
import { useWide } from "@/lib/look/use-wide";
import { Choice, Facts, Part } from "./look/parts";

interface TrendPoint {
  date: string;
  weight: number;
  avg7d: number;
  bfPct: number | null;
}

interface ProjectionPoint {
  date: string;
  weight: number;
  bfPct: number | null;
}

interface GoalInfo {
  targetWeight: number | null;
  targetBf: number | null;
  targetDate: string | null;
  fatToLose: number | null;
  daysRemaining: number | null;
  weeklyRateLoss: number | null;
  progressPct: number | null;
}

interface CurrentInfo {
  weight: number;
  bfPct: number | null;
  deficit: number;
}

interface WeightTrendData {
  trend: TrendPoint[];
  projection: ProjectionPoint[];
  current: CurrentInfo;
  goal: GoalInfo;
}

export function WeightChart() {
  const [data, setData] = useState<WeightTrendData | null>(null);
  const [days, setDays] = useState(30);
  const [showWeight, setShowWeight] = useState(true);
  const [showBf, setShowBf] = useState(true);
  const wide = useWide();

  useEffect(() => {
    fetch(`/api/nutrition/weight-trend?days=${days}`)
      .then((r) => r.json())
      .then((d) => { if (!d.error) setData(d); })
      .catch(() => {});
  }, [days]);

  if (!data || data.trend.length === 0) {
    return (
      <Part title="Weight">
        <p className="text-soft">No weigh-in data yet. Close a day with a weigh-in to start tracking.</p>
      </Part>
    );
  }

  const { trend, projection, current, goal } = data;

  // One unit is about one pixel, so the letters keep their size on a phone.
  const [W, H] = wide ? [1200, 340] : [342, 260];
  const PAD_L = wide ? 50 : 36, PAD_R = wide ? 50 : 38, PAD_T = 18, PAD_B = 34;
  const LETTERS = wide ? 15 : 13;
  const chartW = W - PAD_L - PAD_R;
  const chartH = H - PAD_T - PAD_B;

  // Combine trend + projection for x-axis range
  const allDates = [...trend.map((t) => t.date), ...projection.map((p) => p.date)];
  const totalPoints = allDates.length;

  // Weight bounds
  const weights = trend.map((t) => t.weight);
  const avgs = trend.map((t) => t.avg7d).filter((v) => v > 0);
  const projWeights = projection.map((p) => p.weight);
  const allWeights = [...weights, ...avgs, ...projWeights];
  if (goal.targetWeight) allWeights.push(goal.targetWeight);

  const minW = Math.floor(Math.min(...allWeights) - 0.5);
  const maxW = Math.ceil(Math.max(...allWeights) + 0.5);
  const rangeW = maxW - minW || 1;

  // BF% bounds (right axis)
  const bfValues = trend.map((t) => t.bfPct).filter((v): v is number => v != null);
  const projBf = projection.map((p) => p.bfPct).filter((v): v is number => v != null);
  const allBf = [...bfValues, ...projBf];
  if (goal.targetBf) allBf.push(goal.targetBf);
  const hasBf = allBf.length > 0 && showBf;
  const minBf = hasBf ? Math.floor(Math.min(...allBf) - 1) : 0;
  const maxBf = hasBf ? Math.ceil(Math.max(...allBf) + 1) : 30;
  const rangeBf = maxBf - minBf || 1;

  const xScale = (i: number) => PAD_L + (i / Math.max(totalPoints - 1, 1)) * chartW;
  const yWeight = (v: number) => PAD_T + (1 - (v - minW) / rangeW) * chartH;
  const yBf = (v: number) => PAD_T + (1 - (v - minBf) / rangeBf) * chartH;

  // SVG paths
  const avgPoints = trend
    .map((t, i) => (t.avg7d > 0 ? `${xScale(i)},${yWeight(t.avg7d)}` : null))
    .filter(Boolean);
  const avgPath = avgPoints.length > 1 ? `M ${avgPoints.join(" L ")}` : "";

  // BF% line
  const bfPoints = trend
    .map((t, i) => (t.bfPct != null ? `${xScale(i)},${yBf(t.bfPct)}` : null))
    .filter(Boolean);
  const bfPath = bfPoints.length > 1 ? `M ${bfPoints.join(" L ")}` : "";

  // Projection line (dashed, continues from last trend point)
  const projStartIdx = trend.length;
  const projPathPoints = projection.map((p, i) => `${xScale(projStartIdx + i)},${yWeight(p.weight)}`);
  if (trend.length > 0) {
    const lastTrend = trend[trend.length - 1];
    projPathPoints.unshift(`${xScale(trend.length - 1)},${yWeight(lastTrend.avg7d || lastTrend.weight)}`);
  }
  const projPath = projPathPoints.length > 1 ? `M ${projPathPoints.join(" L ")}` : "";

  // BF projection line
  const bfProjPoints = projection
    .filter((p) => p.bfPct != null)
    .map((p, i) => `${xScale(projStartIdx + i)},${yBf(p.bfPct!)}`);
  if (trend.length > 0 && trend[trend.length - 1].bfPct != null) {
    bfProjPoints.unshift(`${xScale(trend.length - 1)},${yBf(trend[trend.length - 1].bfPct!)}`);
  }
  const bfProjPath = bfProjPoints.length > 1 ? `M ${bfProjPoints.join(" L ")}` : "";

  // Goal lines
  const goalWeightY = goal.targetWeight ? yWeight(goal.targetWeight) : null;
  const goalBfY = hasBf && goal.targetBf ? yBf(goal.targetBf) : null;

  // Y-axis ticks
  const yTicks: number[] = [];
  const step = rangeW <= 3 ? 0.5 : rangeW <= 6 ? 1 : 2;
  for (let v = Math.ceil(minW / step) * step; v <= maxW; v += step) yTicks.push(v);

  const bfTicks: number[] = [];
  if (hasBf) {
    const bfStep = rangeBf <= 5 ? 1 : 2;
    for (let v = Math.ceil(minBf / bfStep) * bfStep; v <= maxBf; v += bfStep) bfTicks.push(v);
  }

  // X-axis labels
  const xLabelInterval = Math.max(1, Math.ceil(totalPoints / (wide ? 8 : 3)));
  const shortDate = (d: string) => {
    // A day comes as "2026-04-14", or in words as "Tue Apr 14 2026".
    const dt = /^\d{4}-/.test(d) ? new Date(`${d.slice(0, 10)}T12:00:00`) : new Date(d.slice(0, 15));
    if (isNaN(dt.getTime())) return "";
    return dt.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  };

  const shown = trend.length + projection.length;
  // The last day is written when the one before it leaves room.
  const dated = allDates.map((_, i) => (i === shown - 1 ? (shown - 1) % xLabelInterval > xLabelInterval * 0.6 : i % xLabelInterval === 0));

  return (
    <Part
      title={
        <>
          Weight
          <InfoTip text="Track daily weigh-ins vs 7-day average. Dashed line shows projected weight if current rate continues. Goal line is your target." />
        </>
      }
      action={
        <div className="flex flex-wrap gap-x-6 gap-y-2">
          <div role="group" aria-label="Lines" className="flex gap-2">
            <button type="button" aria-pressed={showWeight} onClick={() => setShowWeight(!showWeight)} className="chip">
              Weight
            </button>
            <button type="button" aria-pressed={showBf} onClick={() => setShowBf(!showBf)} className="chip">
              Body fat
            </button>
          </div>
          <Choice name="Days" options={[30, 60, 90].map((d) => ({ key: d, label: `${d}d` }))} value={days} onChange={setDays} />
        </div>
      }
    >
      <Facts
        className="mb-6 md:gap-x-14"
        facts={[
          { name: "Now", value: current.weight.toFixed(1), unit: "kg", under: current.bfPct != null && `${current.bfPct.toFixed(1)}% body fat` },
          ...(goal.targetWeight ? [{ name: "Goal", value: goal.targetWeight.toFixed(1), unit: "kg", under: goal.targetBf && `${goal.targetBf}% body fat` }] : []),
          ...(goal.fatToLose != null && goal.fatToLose > 0 ? [{ name: "To go", value: goal.fatToLose.toFixed(1), unit: "kg" }] : []),
          ...(goal.weeklyRateLoss != null ? [{ name: "A week", value: goal.weeklyRateLoss, unit: "kg" }] : []),
          ...(goal.progressPct != null
            ? [{ name: "Progress", value: `${goal.progressPct}%`, under: goal.daysRemaining != null && goal.daysRemaining > 0 && `${goal.daysRemaining} days left` }]
            : []),
        ]}
      />

      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Weight over time" className="h-auto w-full tnum">
        {yTicks.map((v) => (
          <g key={`wt-${v}`}>
            <line x1={PAD_L} y1={yWeight(v)} x2={W - PAD_R} y2={yWeight(v)} stroke="var(--line)" strokeWidth={1} />
            {showWeight && (
              <text x={PAD_L - 8} y={yWeight(v) + LETTERS * 0.35} textAnchor="end" fill="var(--on)" fontSize={LETTERS}>
                {v.toFixed(step < 1 ? 1 : 0)}
              </text>
            )}
          </g>
        ))}

        {hasBf && bfTicks.map((v) => (
          <text key={`bf-${v}`} x={W - PAD_R + 8} y={yBf(v) + LETTERS * 0.35} fill="var(--soft)" fontSize={LETTERS}>
            {v}%
          </text>
        ))}

        {/* The goals */}
        {showWeight && goalWeightY != null && (
          <line x1={PAD_L} y1={goalWeightY} x2={W - PAD_R} y2={goalWeightY} stroke="var(--bread)" strokeWidth={2} strokeDasharray="2 6" strokeLinecap="round" />
        )}
        {goalBfY != null && (
          <line x1={PAD_L} y1={goalBfY} x2={W - PAD_R} y2={goalBfY} stroke="var(--soft)" strokeWidth={1.5} strokeDasharray="1 6" strokeLinecap="round" />
        )}

        {/* Where the measured days end */}
        {projection.length > 0 && (
          <line x1={xScale(trend.length - 1)} y1={PAD_T} x2={xScale(trend.length - 1)} y2={H - PAD_B} stroke="var(--line)" strokeWidth={1.5} strokeDasharray="3 4" />
        )}

        {/* What comes if nothing changes */}
        {hasBf && bfProjPath && <path d={bfProjPath} fill="none" stroke="var(--soft)" strokeWidth={2} strokeDasharray="7 6" />}
        {showWeight && projPath && <path d={projPath} fill="none" stroke="var(--green)" strokeWidth={3} strokeDasharray="8 7" />}

        {/* What was measured */}
        {hasBf && bfPath && <path d={bfPath} fill="none" stroke="var(--soft)" strokeWidth={2.5} strokeLinejoin="round" />}
        {showWeight && trend.map((t, i) => <circle key={i} cx={xScale(i)} cy={yWeight(t.weight)} r={wide ? 4 : 2.6} fill="var(--bread)" />)}
        {showWeight && avgPath && <path d={avgPath} fill="none" stroke="var(--green)" strokeWidth={4} strokeLinejoin="round" strokeLinecap="round" />}

        {allDates.map((d, i) =>
          dated[i] ? (
            <text
              key={i}
              x={xScale(i)}
              y={H - 8}
              textAnchor={i === 0 ? "start" : i === shown - 1 ? "end" : "middle"}
              fill="var(--on)"
              fontSize={LETTERS}
            >
              {shortDate(d)}
            </text>
          ) : null,
        )}
      </svg>

      <ul className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-[16px] text-soft">
        {showWeight && <Sign words="Each day"><circle cx="14" cy="6" r="4" fill="var(--bread)" /></Sign>}
        {showWeight && <Sign words="Average of 7 days"><path d="M2 6h24" stroke="var(--green)" strokeWidth="4" strokeLinecap="round" /></Sign>}
        {showWeight && projection.length > 0 && <Sign words="Projected"><path d="M1 6h26" stroke="var(--green)" strokeWidth="3" strokeDasharray="7 3" /></Sign>}
        {hasBf && <Sign words="Body fat"><path d="M2 6h24" stroke="var(--soft)" strokeWidth="2.5" /></Sign>}
        {showWeight && goalWeightY != null && <Sign words="Goal"><path d="M2 6h24" stroke="var(--bread)" strokeWidth="2" strokeDasharray="2 6" strokeLinecap="round" /></Sign>}
      </ul>
    </Part>
  );
}

function Sign({ words, children }: { words: string; children: React.ReactNode }) {
  return (
    <li className="flex items-center gap-2">
      <svg width="28" height="12" viewBox="0 0 28 12" aria-hidden="true">
        {children}
      </svg>
      {words}
    </li>
  );
}
