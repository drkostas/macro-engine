"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { InfoTip } from "@/components/info-tip";
import { NotificationsSettings } from "@/components/notifications-settings";
import { DeficitModeSelector } from "@/components/deficit-mode-selector";
import { BodyCompEntry } from "@/components/body-comp-entry";
import { InjuryCard, type ActiveInjury } from "@/components/injury-card";
import { TaperCard, type TaperContext } from "@/components/taper-card";
import { ClimateCard, type ClimateContext } from "@/components/climate-card";

interface Profile {
  weight_kg: number;
  height_cm: number | null;
  age: number | null;
  sex: string | null;
  goal: string | null;
  daily_deficit: number;
  protein_g_per_kg: number;
  fat_g_per_kg: number;
  estimated_bf_pct: number | null;
  target_bf_pct: number | null;
  target_date: string | null;
  step_goal: number;
  tdee_estimate: number | null;
  activity_level: string | null;
}

const SECTIONS = [
  { id: "profile", label: "Profile" },
  { id: "mode", label: "Deficit mode" },
  { id: "body-comp", label: "Body comp" },
  { id: "macros", label: "Macros & Deficit" },
  { id: "goals", label: "Goals" },
  { id: "activity", label: "Activity" },
  { id: "context", label: "Injury & Race" },
  { id: "reminders", label: "Reminders" },
  { id: "milestones", label: "Milestones" },
  { id: "integrations", label: "Integrations" },
] as const;

interface MilestoneEntry {
  id: string;
  label: string;
  achieved: boolean;
  achieved_at: string | null;
}

// Module-level, not created inside the page's render: a component created during render is a new
// type every render and loses its state (macro-engine#259, M5).
function FieldRow({ label, tip, children }: { label: string; tip?: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-3">
      <span className="flex items-center">
        {label}
        {tip && <InfoTip text={tip} />}
      </span>
      <span className="flex items-center gap-2.5">{children}</span>
    </div>
  );
}

function NumberInput({
  label, value, onChange, step = 1, min, max, unit,
}: {
  label: string;
  value: number | null;
  onChange: (v: number) => void;
  step?: number;
  min?: number;
  max?: number;
  unit?: string;
}) {
  return (
    <>
      <input
        type="number"
        aria-label={label}
        value={value ?? ""}
        step={step}
        min={min}
        max={max}
        onChange={(e) => onChange(Number(e.target.value))}
        className="field !w-28 text-right tnum"
      />
      {unit && <span className="w-11 text-soft">{unit}</span>}
    </>
  );
}

export default function SettingsPage() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [section, setSection] = useState<typeof SECTIONS[number]["id"]>("profile");
  const [saving, setSaving] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/nutrition/profile")
      .then((r) => r.json())
      .then((d) => {
        if (d.profile) setProfile(d.profile);
      })
      .finally(() => setLoading(false));
  }, []);

  const update = async (field: keyof Profile, value: unknown, label: string) => {
    if (!profile) return;
    setSaving(label);
    setProfile({ ...profile, [field]: value as never });
    try {
      await fetch("/api/nutrition/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ [field]: value }),
      });
      setSaved(label);
      setTimeout(() => setSaved((s) => (s === label ? null : s)), 1500);
    } finally {
      setSaving(null);
    }
  };

  if (loading) {
    return (
      <main className="edge flex-1 pt-3 md:pt-9">
        <h1 className="title">Settings</h1>
        <p className="mt-3 text-soft">Loading…</p>
      </main>
    );
  }

  if (!profile) {
    return (
      <main className="edge flex-1 pt-3 md:pt-9">
        <h1 className="title">Settings</h1>
        <p className="mb-7 mt-3">No profile yet.</p>
        <Link href="/onboard" className="btn hot">
          Complete onboarding
        </Link>
      </main>
    );
  }

  const field = (key: keyof Profile, label: string, tip: string | undefined, input: Omit<React.ComponentProps<typeof NumberInput>, "label" | "value" | "onChange">) => (
    <FieldRow label={label} tip={tip}>
      <NumberInput label={label} value={profile[key] as number | null} onChange={(v) => update(key, v, label)} {...input} />
    </FieldRow>
  );
  const choice = (key: keyof Profile, label: string, tip: string | undefined, value: string, options: Array<[string, string]>) => (
    <FieldRow label={label} tip={tip}>
      <select aria-label={label} value={value} onChange={(e) => update(key, e.target.value, label)} className="field !w-[186px]">
        {options.map(([v, words]) => (
          <option key={v} value={v}>{words}</option>
        ))}
      </select>
    </FieldRow>
  );

  return (
    <main className="flex flex-1 flex-col">
      <div className="edge pb-8 pt-3 md:pt-9">
        <h1 className="title">Settings</h1>
        <div role="group" aria-label="Parts of the settings" className="-mx-6 mt-6 flex gap-2 overflow-x-auto px-6 pb-2 md:mx-0 md:flex-wrap md:px-0 md:pb-0">
          {SECTIONS.map((s) => (
            <button key={s.id} type="button" aria-pressed={section === s.id} onClick={() => setSection(s.id)} className="chip flex-none">
              {s.label}
            </button>
          ))}
        </div>
      </div>

      <div className="floor edge flex-1 pt-10">
        <div className="max-w-[760px]">
          <div className="mb-3 flex items-baseline justify-between gap-4">
            <h2 className="part">{SECTIONS.find((s) => s.id === section)?.label}</h2>
            <p role="status" className={saving ? "text-soft" : "text-green"}>
              {saving ? `Saving ${saving}…` : saved ? `${saved} saved` : ""}
            </p>
          </div>

          {section === "profile" && (
            <div className="rows">
              {field("weight_kg", "Weight", "Current bodyweight. Updates automatically when a new weigh-in is recorded.", { step: 0.1, min: 30, max: 300, unit: "kg" })}
              {field("height_cm", "Height", undefined, { min: 100, max: 250, unit: "cm" })}
              {field("age", "Age", undefined, { min: 10, max: 120, unit: "yrs" })}
              {choice("sex", "Sex", undefined, profile.sex ?? "", [["", "-"], ["male", "Male"], ["female", "Female"]])}
              {field("estimated_bf_pct", "Current BF%", "Body fat percentage. Used with weight to compute lean mass and goal weight.", { step: 0.1, min: 3, max: 60, unit: "%" })}
            </div>
          )}

          {section === "mode" && <DeficitModeSelector />}

          {section === "body-comp" && <BodyCompEntry />}

          {section === "macros" && (
            <div className="rows">
              {field("protein_g_per_kg", "Protein", "Grams of protein per kg of bodyweight. 2.0-2.4 g/kg is recommended for fat loss with training.", { step: 0.1, min: 0.5, max: 4, unit: "g/kg" })}
              {field("fat_g_per_kg", "Fat", "Minimum fat intake per kg of bodyweight. Carbs fill in the rest after protein and fat.", { step: 0.1, min: 0.4, max: 2.5, unit: "g/kg" })}
              {field("daily_deficit", "Daily deficit", "Calories below maintenance. 500 = slow loss, 800 = aggressive loss. Auto-adjusts based on weight trend.", { step: 50, min: 0, max: 1200, unit: "kcal" })}
              {field("tdee_estimate", "TDEE estimate", "Total Daily Energy Expenditure fallback. Used when no Garmin BMR is available. Overridden by real data when available.", { step: 50, min: 1000, max: 5000, unit: "kcal" })}
            </div>
          )}

          {section === "goals" && (
            <div className="rows">
              {choice("goal", "Goal", "Overall direction. Affects how aggressive the deficit is.", profile.goal ?? "lose", [["lose", "Lose fat"], ["maintain", "Maintain"], ["gain", "Gain muscle"]])}
              {field("target_bf_pct", "Target BF%", "Your goal body fat percentage. Combined with lean mass, this determines your target weight.", { step: 0.5, min: 5, max: 40, unit: "%" })}
              <FieldRow label="Target date" tip="When you want to reach the goal. Deficit auto-scales based on time remaining.">
                <input type="date" aria-label="Target date" value={profile.target_date ?? ""} onChange={(e) => update("target_date", e.target.value, "Target date")} className="field !w-[186px]" />
              </FieldRow>
            </div>
          )}

          {section === "activity" && (
            <div className="rows">
              {field("step_goal", "Daily step goal", "Expected daily steps. Used to estimate NEAT calories when actual Garmin data is not yet available for the day.", { step: 500, min: 0, max: 30000, unit: "" })}
              {choice("activity_level", "Activity level", "Baseline activity descriptor. Affects BMR multipliers when no Garmin data is available.", profile.activity_level ?? "active", [["sedentary", "Sedentary"], ["light", "Lightly active"], ["active", "Active"], ["very_active", "Very active"]])}
            </div>
          )}

          {section === "context" && <NutritionContextSection />}

          {section === "reminders" && <NotificationsSettings />}

          {section === "milestones" && <MilestonesSection />}

          {section === "integrations" && (
            <div className="rows">
              <Service name="Garmin Connect" what="Steps, BMR, runs, heart rate, body metrics">
                <Link href="/setup" className="ghost small">
                  Manage
                </Link>
              </Service>
              <Service name="Hevy" what="Gym workouts auto-synced via workout_enrichment">
                <span className="text-green">Active</span>
              </Service>
              <Service name="Strava" what="Not yet supported">
                <span className="text-soft">Coming soon</span>
              </Service>
            </div>
          )}

          <div className="mt-14 border-t-[1.5px] border-line pt-7">
            <h2 className="text-[22px]">Your data</h2>
            <p className="mb-4 mt-1 text-soft">Everything you logged, in one file for a spreadsheet.</p>
            <a href="/api/nutrition/export" download="macroengine-export.csv" className="ghost">
              Export CSV
            </a>
          </div>
        </div>
      </div>
    </main>
  );
}

function Service({ name, what, children }: { name: string; what: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-5 py-4">
      <div>
        <p className="font-[650]">{name}</p>
        <p className="text-soft">{what}</p>
      </div>
      <div className="flex-none">{children}</div>
    </div>
  );
}

interface PlanContextPayload {
  context?: {
    injury?: ActiveInjury | null;
    taper?: TaperContext | null;
    climate?: ClimateContext | null;
  };
}

function NutritionContextSection() {
  const [injury, setInjury] = useState<ActiveInjury | null>(null);
  const [taper, setTaper] = useState<TaperContext | null>(null);
  const [climate, setClimate] = useState<ClimateContext | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = () => {
    setLoading(true);
    fetch("/api/nutrition/plan", { cache: "no-store" })
      .then((r) => r.json())
      .then((d: PlanContextPayload) => {
        setInjury(d.context?.injury ?? null);
        setTaper(d.context?.taper ?? null);
        setClimate(d.context?.climate ?? null);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  };

    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch on mount; every setState runs after the response
  useEffect(() => { refresh(); }, []);

  if (loading) {
    return <p className="text-soft">Loading…</p>;
  }

  return (
    <div data-testid="nutrition-context-section" className="rows">
      <Topic title="Injury" tip="Protein target and EA floor adjust while active. Mark recovered when you return to normal training.">
        <InjuryCard injury={injury} onChange={refresh} />
      </Topic>
      <Topic title="Race taper" tip="Set a race date to shift carb targets through volume taper, glycogen loading and recovery.">
        <TaperCard taper={taper} onChange={refresh} />
      </Topic>
      <Topic title="Climate" tip="Altitude adds iron + fluid + carbs. Heat drives sweat-rate fluid + sodium. Cold bumps calories.">
        <ClimateCard climate={climate} onChange={refresh} />
      </Topic>
    </div>
  );
}

function Topic({ title, tip, children }: { title: string; tip: string; children: React.ReactNode }) {
  return (
    <section className="py-6">
      <h3 className="mb-1 flex items-center text-[20px]">
        {title}
        <InfoTip text={tip} />
      </h3>
      {children}
    </section>
  );
}

function MilestonesSection() {
  const [items, setItems] = useState<MilestoneEntry[] | null>(null);

  useEffect(() => {
    fetch("/api/nutrition/milestones", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => setItems(Array.isArray(d.all) ? d.all : []))
      .catch(() => setItems([]));
  }, []);

  if (items === null) {
    return <p className="text-soft">Loading…</p>;
  }

  const achieved = items.filter((m) => m.achieved);
  const locked = items.filter((m) => !m.achieved);

  return (
    <div>
      <p className="mb-2 text-soft">
        {achieved.length} of {items.length} unlocked
      </p>
      <ul className="rows">
        {[...achieved, ...locked].map((m) => (
          <li key={m.id} className="flex items-center justify-between gap-5 py-3">
            <span className="flex items-center gap-3">
              <span aria-hidden="true" className={`h-4 w-4 flex-none rounded-[4px] ${m.achieved ? "bg-green" : "border-2 border-soft"}`} />
              <span className={m.achieved ? "font-[650]" : "text-soft"}>{m.label}</span>
            </span>
            {m.achieved && m.achieved_at && <span className="flex-none text-soft tnum">{new Date(m.achieved_at).toLocaleDateString()}</span>}
          </li>
        ))}
      </ul>
    </div>
  );
}
