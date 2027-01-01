"use client";

import { useState } from "react";
import { WeeklyWrapupCard } from "./weekly-wrapup-card";
import { ProgressionCard } from "./progression-card";
import { YearReviewCard } from "./year-review-card";
import { Choice } from "./look/parts";

type TabKey = "week" | "progress" | "year";

const TABS: Array<{ key: TabKey; label: string }> = [
  { key: "week", label: "Week" },
  { key: "progress", label: "Progress" },
  { key: "year", label: "Year" },
];

export function TrackingTabs() {
  const [active, setActive] = useState<TabKey>("week");

  return (
    <div data-testid="tracking-tabs">
      <Choice name="How far to look back" options={TABS} value={active} onChange={setActive} />
      <div className="pt-7">
        {active === "week" && <WeeklyWrapupCard />}
        {active === "progress" && <ProgressionCard />}
        {active === "year" && <YearReviewCard />}
      </div>
    </div>
  );
}
