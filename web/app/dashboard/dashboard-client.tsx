"use client";

import { useEffect, useRef, useState, useCallback, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { Sandwich } from "@/components/look/sandwich";
import { Fold, Part } from "@/components/look/parts";
import { MealPage } from "@/components/meal-page";
import { MealRow } from "@/components/meal-row";
import type { MealItem } from "@/components/meal-foods";
import { DateNavigator } from "@/components/date-navigator";
import { BandPill } from "@/components/band-pill";
import { TierPill } from "@/components/tier-pill";
import { AdaptiveBanner } from "@/components/adaptive-banner";
import { RefeedCard } from "@/components/refeed-card";
import { WellnessCard } from "@/components/wellness-card";
import { WellnessBanner } from "@/components/wellness-banner";
import { HydrationCard } from "@/components/hydration-card";
import { HyponatremiaBanner } from "@/components/hyponatremia-banner";
import { InjuryCard, type ActiveInjury } from "@/components/injury-card";
import { TaperCard, type TaperContext } from "@/components/taper-card";
import { ClimateCard, type ClimateContext } from "@/components/climate-card";
import { StatusRow, type StatusKey } from "@/components/status-row";
import { TrackingTabs } from "@/components/tracking-tabs";
import { ActivitySelector } from "@/components/activity-selector";
import { DrinkLogger } from "@/components/drink-logger";
import { TrendTable } from "@/components/trend-table";
import { WeightChart } from "@/components/weight-chart";
import { QuickEstimate } from "@/components/quick-estimate";
import { WeeklySummary } from "@/components/weekly-summary";
import { OnboardingTour } from "@/components/onboarding-tour";
import { WeighInWidget } from "@/components/weigh-in-widget";
import { StreakBadge } from "@/components/streak-badge";
import { MilestoneToast } from "@/components/milestone-toast";
import { DayCompleteModal, type DayCompleteData } from "@/components/day-complete-modal";
import { useReminders } from "@/lib/use-reminders";
import { useUndoToast } from "@/lib/use-undo-toast";
import { DEFAULT_SLOTS, type MacroTargets } from "@/lib/macro-engine";
import { dayLayers, leftWords, nextSlot as slotAfter, number, SLOT_LABELS, type DayFacts } from "@/lib/look/day";
import { InfoTip } from "@/components/info-tip";
import type { Ingredient } from "@/lib/portion-solver";
import type { PresetMeal } from "@/components/ingredient-picker";

interface SlotBudget extends MacroTargets {
  slot: string;
}

interface PlanData {
  date: string;
  weightKg: number;
  tdee: {
    bmr: number;
    stepCalories: number;
    runCalories: number;
    gymCalories: number;
    deficit: number;
    total: number;
    targetCalories: number;
  };
  targets: MacroTargets;
  context?: {
    band: import("@/lib/macro-targets").Band;
    tier: import("@/lib/safety-rails").Tier;
    mode: import("@/lib/mode-engine").Mode;
    adaptive?: {
      tdee: import("@/lib/adaptive").AdaptiveTdeeResult | null;
      refeedPressureScore: number;
      dietBreakLevel: import("@/lib/adaptive").DietBreakLevel;
      plateau: import("@/lib/adaptive").PlateauResult | null;
    };
    refeed?: {
      detected: boolean;
      suggestedTargets: import("@/lib/refeed").RefeedTargets | null;
    };
    hydration?: {
      water: { targetMl: number; effectiveMl: number };
      sodium: { targetMg: number; currentMg: number };
      hyponatremiaRisk: boolean;
    };
    injury?: ActiveInjury | null;
    taper?: TaperContext | null;
    climate?: ClimateContext | null;
  };
  eaten: MacroTargets;
  remaining: MacroTargets;
  slotBudgets: SlotBudget[];
  mealsBySlot: Record<string, Array<Record<string, unknown>>>;
  plannedBySlot?: Record<string, Array<Record<string, unknown>>>;
  drinkCalories: number;
  drinks: Array<{
    id: number; name: string; quantity_ml: number; calories: number;
    alcohol_grams: number; fat_oxidation_pause_hours: number;
  }>;
  trainingDayType: string;
  skippedSlots: string[];
  dayStatus: string;
  runEnabled: boolean;
  selectedWorkouts: string[];
  expectedSteps: number | null;
  trend: Array<{
    date: string; target_calories: number; actual_calories: number | null;
    tdee_used: number | null; deficit_used: number | null; status: string;
    training_day_type?: string;
  }>;
  pctComplete: number;
  autoDetected?: { run: boolean; gym: string[] };
  error?: string;
  needsOnboarding?: boolean;
}

export function DashboardClient() {
  return (
    <Suspense fallback={<Waiting />}>
      <DashboardInner />
    </Suspense>
  );
}

function DashboardInner() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const [plan, setPlan] = useState<PlanData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [presets, setPresets] = useState<PresetMeal[]>([]);
  const today = new Date().toISOString().split("T")[0];
  // The address says which day and which meal is open, so the back button of the browser works.
  const currentDate = searchParams.get("date") || today;
  const openSlot = DEFAULT_SLOTS.find((s) => s === searchParams.get("meal")) ?? null;
  // The meals whose page was opened. A page stays until its meal is logged, so a half-made one is kept.
  const [started, setStarted] = useState<string[]>([]);
  const cameFromDay = useRef(false);
  const dayScroll = useRef(0);
  const [previewTotals, setPreviewTotals] = useState<Record<string, MacroTargets>>({});
  const [tdeeExpanded, setTdeeExpanded] = useState(false);
  const [statusExpanded, setStatusExpanded] = useState<StatusKey | null>(null);
  const [recentIds, setRecentIds] = useState<string[]>([]);
  const [recentMeals, setRecentMeals] = useState<Record<string, Array<Record<string, unknown>>>>({});
  const [dayComplete, setDayComplete] = useState<DayCompleteData | null>(null);

  // Fire scheduled reminders when browser tab is open
  useReminders();
  const undoToast = useUndoToast();
  const [isCompact, setIsCompact] = useState(false);

  // The strip with the numbers comes when the picture is out of sight
  useEffect(() => {
    const onScroll = () => setIsCompact(window.scrollY > 420);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Fetch ingredients, presets, and recent data once
  useEffect(() => {
    fetch("/api/nutrition/presets")
      .then((r) => r.json())
      .then((data) => {
        setIngredients(data.ingredients ?? []);
        setPresets(data.presets ?? []);
      })
      .catch(() => {});
    fetch("/api/food/recent")
      .then((r) => r.json())
      .then((data) => setRecentIds(data.recentIds ?? []))
      .catch(() => {});
    // Fetch recent meals for each slot
    for (const slot of DEFAULT_SLOTS) {
      fetch(`/api/nutrition/recent-meals?slot=${slot}`)
        .then((r) => r.json())
        .then((data) => {
          setRecentMeals((prev) => ({ ...prev, [slot]: data.meals ?? [] }));
        })
        .catch(() => {});
    }
  }, []);

  const fetchPlan = useCallback(async (dateOverride?: string) => {
    const d = dateOverride ?? currentDate;
    try {
      const resp = await fetch(`/api/nutrition/plan?date=${d}`, { cache: "no-store" });
      const data = await resp.json();
      if (data.error) {
        if (data.needsOnboarding) {
          setError("onboarding");
        } else {
          setError(data.error);
        }
      } else {
        setPlan(data);
        setError(null);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load");
    } finally {
      setLoading(false);
    }
  }, [currentDate]);

  const syncGarmin = useCallback(async () => {
    setSyncing(true);
    try {
      const resp = await fetch("/api/garmin/sync");
      if (resp.ok) {
        const data = await resp.json();
        setToast(`Garmin synced: ${data.synced.days} days, ${data.synced.latestWeight?.toFixed(1) ?? "—"} kg`);
        setTimeout(() => setToast(null), 4000);
        fetchPlan();
      } else {
        const data = await resp.json().catch(() => ({}));
        setToast(data.error ?? "Garmin sync failed");
        setTimeout(() => setToast(null), 4000);
      }
    } catch {
      setToast("Garmin sync failed");
      setTimeout(() => setToast(null), 4000);
    } finally {
      setSyncing(false);
    }
  }, [fetchPlan]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch on mount; every setState runs after the response
    fetchPlan();
    const interval = setInterval(() => fetchPlan(), 60000);
    return () => clearInterval(interval);
  }, [fetchPlan]);

  const openMeal = (slot: string) => {
    dayScroll.current = window.scrollY;
    cameFromDay.current = true;
    window.history.pushState(null, "", `/dashboard?date=${currentDate}&meal=${slot}`);
  };
  const closeMeal = () => {
    if (cameFromDay.current) window.history.back();
    else window.history.replaceState(null, "", `/dashboard?date=${currentDate}`);
    cameFromDay.current = false;
  };
  if (openSlot && !started.includes(openSlot)) setStarted([...started, openSlot]);
  // Another day starts clean.
  const [shownDate, setShownDate] = useState(currentDate);
  if (shownDate !== currentDate) {
    setShownDate(currentDate);
    setStarted([]);
    setPreviewTotals({});
    setLoading(true);
  }

  // A meal opens at its top, and the day is where it was left.
  useEffect(() => {
    window.scrollTo(0, openSlot ? 0 : dayScroll.current);
  }, [openSlot]);

  if (loading) return <Waiting />;

  if (error === "onboarding") {
    return (
      <main className="edge flex flex-1 flex-col items-start justify-center pb-24">
        <h1 className="title">Welcome to macro-engine</h1>
        <p className="mb-7 mt-3">Set up your profile, and it works out your targets.</p>
        <a href="/onboard" className="btn hot">
          Get started
        </a>
      </main>
    );
  }

  if (error || !plan) {
    return (
      <main className="edge flex flex-1 flex-col items-start justify-center pb-24">
        <h1 className="title">The day did not load</h1>
        <p className="mb-7 mt-3 max-w-[66ch] text-alarm">{error}</p>
        <button type="button" onClick={() => fetchPlan()} className="btn">
          Retry
        </button>
      </main>
    );
  }

  const isClosed = plan.dayStatus === "closed";
  const hasMeals = Object.values(plan.mealsBySlot).some((m) => (m as unknown[]).length > 0);
  const exerciseCals = plan.tdee.runCalories + plan.tdee.gymCalories;
  const isFutureDay = plan.date > today;
  const showQuickEstimate = plan.date < today && !hasMeals;

  const mealsIn = (slot: string) => (plan.mealsBySlot[slot] ?? []) as unknown as MealItem[];
  const plannedIn = (slot: string) => (plan.plannedBySlot?.[slot] ?? []) as unknown as MealItem[];
  const budgetOf = (slot: string) => plan.slotBudgets.find((b) => b.slot === slot) ?? { slot, calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 };
  const kcalOf = (meals: MealItem[]) => meals.reduce((n, m) => n + (m.calories ?? 0), 0);
  const withMeals = (pick: (slot: string) => MealItem[]) =>
    Object.fromEntries(DEFAULT_SLOTS.filter((s) => pick(s).length > 0).map((s) => [s, kcalOf(pick(s))]));

  const day: DayFacts = {
    slots: DEFAULT_SLOTS,
    eaten: withMeals(mealsIn),
    planned: withMeals(plannedIn),
    drafts: Object.fromEntries(Object.entries(previewTotals).map(([slot, t]) => [slot, t.calories])),
    budgets: Object.fromEntries(plan.slotBudgets.map((b) => [b.slot, b.calories])),
    skipped: plan.skippedSlots,
    closed: isClosed,
  };
  const layers = dayLayers(day);
  const next = slotAfter(day);
  const nextLayer = layers.find((l) => l.slot === next);

  const preview = Object.values(previewTotals).reduce(
    (acc, t) => ({
      calories: acc.calories + (t.calories ?? 0),
      protein: acc.protein + (t.protein ?? 0),
      carbs: acc.carbs + (t.carbs ?? 0),
      fat: acc.fat + (t.fat ?? 0),
      fiber: acc.fiber + (t.fiber ?? 0),
    }),
    { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 },
  );
  const hasPreview = preview.calories > 0;
  const projected = {
    calories: plan.eaten.calories + preview.calories,
    protein: plan.eaten.protein + preview.protein,
    carbs: plan.eaten.carbs + preview.carbs,
    fat: plan.eaten.fat + preview.fat,
    fiber: (plan.eaten.fiber ?? 0) + preview.fiber,
  };
  const percent = plan.targets.calories > 0 ? Math.round((projected.calories / plan.targets.calories) * 100) : 0;
  const left = plan.targets.calories - projected.calories;

  const clearPreview = (slot: string) =>
    setPreviewTotals((prev) => {
      const rest = { ...prev };
      delete rest[slot];
      return rest;
    });

  const deleteMeal = async (slot: string, id: number) => {
    const date = plan.date;
    // Keep the meal before it goes, so that it can come back.
    const gone = (plan.mealsBySlot[slot] ?? []).find((m) => (m as { id: number }).id === id) as
      | { items?: Array<Record<string, unknown>>; notes?: string | null; weigh_method?: string | null }
      | undefined;
    await fetch(`/api/nutrition/log-meal?id=${id}`, { method: "DELETE" });
    fetchPlan();
    if (!gone?.items?.length) return;
    undoToast.show({
      label: "Meal removed",
      onUndo: async () => {
        await fetch("/api/nutrition/log-meal", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            date,
            meal_slot: slot,
            source: "undo_delete",
            items: gone.items,
            notes: gone.notes,
            weigh_method: gone.weigh_method,
          }),
        });
        fetchPlan();
      },
    });
  };

  const skipSlot = async (slot: string) => {
    const date = plan.date;
    const wasSkipped = plan.skippedSlots.includes(slot);
    // The same call skips a slot and opens it again.
    const toggle = () =>
      fetch("/api/nutrition/skip-slot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ date, slot }),
      });
    await toggle();
    fetchPlan();
    undoToast.show({
      label: `${SLOT_LABELS[slot] ?? slot} ${wasSkipped ? "reopened" : "skipped"}`,
      onUndo: async () => {
        await toggle();
        fetchPlan();
      },
    });
  };

  const closeDay = async () => {
    const closeDate = plan.date;
    await fetch("/api/nutrition/close-day", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ date: closeDate }),
    });
    let streak = 0;
    try {
      const sr = await fetch("/api/nutrition/streak");
      if (sr.ok) streak = Number((await sr.json()).streak) || 0;
    } catch { /* an older database has no streak */ }

    setDayComplete({
      actualCalories: plan.eaten.calories,
      targetCalories: plan.targets.calories,
      tdee: plan.tdee.total,
      goalDeficit: plan.tdee.deficit,
      actualProtein: plan.eaten.protein,
      proteinTarget: plan.targets.protein,
      streak,
    });
    fetchPlan();
    undoToast.show({ label: "Day closed", onUndo: () => reopenDay(closeDate) });
  };

  const reopenDay = async (date: string) => {
    await fetch("/api/nutrition/reopen-day", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ date }),
    });
    fetchPlan();
  };

  const copyYesterday = async () => {
    if (!confirm("Copy all meals from yesterday? This will replace any meals already logged today.")) return;
    const yesterday = new Date(plan.date + "T12:00:00");
    yesterday.setDate(yesterday.getDate() - 1);
    await fetch("/api/nutrition/copy-day", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ from_date: yesterday.toISOString().split("T")[0], to_date: plan.date }),
    });
    setToast("Meals copied from yesterday");
    setTimeout(() => setToast(null), 3000);
    fetchPlan();
  };

  const whose = plan.date === today ? "today" : "this day";
  const nextWords = nextLayer && nextLayer.kcal > 0 ? `${nextLayer.name} is next, about ${number(nextLayer.kcal)}` : nextLayer ? `${nextLayer.name} is next` : null;
  const stillWords = isClosed ? "This day is closed" : (nextWords ?? "Every meal is done");

  const facts = [
    { name: "Protein", value: projected.protein, target: plan.targets.protein, unit: " g", place: "col-span-2 md:col-span-1" },
    { name: "Carbs", value: projected.carbs, target: plan.targets.carbs, unit: " g", place: "max-md:order-2" },
    { name: "Fat", value: projected.fat, target: plan.targets.fat, unit: " g", place: "max-md:order-2" },
    { name: "Fiber", value: projected.fiber, target: plan.targets.fiber ?? 0, unit: " g", place: "max-md:order-1" },
    { name: "Eaten", value: projected.calories, target: plan.targets.calories, unit: "", place: "max-md:order-2" },
  ];

  const sums = [
    { label: "BMR", value: plan.tdee.bmr, op: "", tip: "Basal Metabolic Rate. The calories your body burns at rest." },
    ...(plan.tdee.stepCalories > 0
      ? [{ label: "Steps", value: plan.tdee.stepCalories, op: "+", tip: "NEAT. Calories burned from daily walking and movement." }]
      : []),
    ...(plan.tdee.runCalories > 0
      ? [{ label: "Run", value: plan.tdee.runCalories, op: "+", tip: "Running calories from your training plan or Garmin data." }]
      : []),
    ...(plan.tdee.gymCalories > 0
      ? [{ label: "Gym", value: plan.tdee.gymCalories, op: "+", tip: "Average calories for your selected gym workouts." }]
      : []),
    { label: "Deficit", value: plan.tdee.deficit, op: "−", tip: "How much below maintenance you eat. Adapts to your weight trend." },
  ];

  return (
    <main className="flex flex-1 flex-col">
      {/* The numbers of the day, while the picture is out of sight */}
      <div
        data-testid="day-strip"
        aria-hidden={!isCompact}
        className={`edge fixed inset-x-0 top-[var(--bar)] z-30 bg-plum pb-3 transition-transform duration-200 ${
          isCompact ? "translate-y-0" : "invisible -translate-y-[200%]"
        }`}
      >
        <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
          <p className="tnum">
            <span className={`font-[700] ${left < 0 ? "text-alarm" : ""}`}>{leftWords(left)}</span>
            <span className="text-soft">
              , {number(projected.calories)} of {number(plan.targets.calories)}, {percent}%
            </span>
            {hasPreview && <span className="text-hot"> +{number(preview.calories)}</span>}
          </p>
          <p className="flex gap-4 text-[16px] text-soft tnum">
            {facts.slice(0, 4).map((f) => (
              <span key={f.name}>
                <span className="text-on">{Math.round(f.value)}</span> <span>{f.name === "Fiber" ? "Fi" : f.name[0]}</span>
              </span>
            ))}
          </p>
        </div>
      </div>

      {started.map((slot) => (
        <MealPage
          key={`${plan.date}-${slot}`}
          slot={slot}
          hidden={openSlot !== slot}
          budget={budgetOf(slot)}
          left={left + (previewTotals[slot]?.calories ?? 0)}
          meals={mealsIn(slot)}
          planned={plannedIn(slot)}
          date={plan.date}
          back={plan.date === today ? "Today" : "The day"}
          isFuture={isFutureDay}
          ingredients={ingredients}
          presets={presets}
          recentIds={recentIds}
          onBack={closeMeal}
          onDone={() => {
            clearPreview(slot);
            setStarted((all) => all.filter((s) => s !== slot));
            closeMeal();
          }}
          onLogged={() => fetchPlan()}
          onDelete={(id) => deleteMeal(slot, id)}
          onTotalsPreview={(totals) => setPreviewTotals((prev) => ({ ...prev, [slot]: { ...totals, fiber: totals.fiber ?? 0 } }))}
          onRebalanced={(changes) => {
            const msg = changes.map((c) => `${c.ingredient} ${c.from}g -> ${c.to}g`).join(", ");
            setToast(`Rebalanced: ${msg}`);
            setTimeout(() => setToast(null), 5000);
          }}
        />
      ))}

      <div hidden={openSlot !== null}>
        <section data-tour="hero" aria-label="The day" className="edge grid pb-7 md:grid-cols-[minmax(0,420px)_minmax(0,1fr)] md:gap-x-10 md:pb-6">
          <div className="pt-3 md:pt-9">
            <h1 data-testid="day-title" className={`title tnum ${left < 0 ? "text-alarm" : ""}`}>
              {leftWords(left)}
            </h1>
            <p className="mt-2.5">
              <span className="max-md:hidden">kilocalories for {whose}. </span>
              {stillWords}
            </p>
            {hasPreview && <p className="text-hot tnum">{number(preview.calories)} of it is not logged yet</p>}
            <div className="mt-2 md:mt-7">
              <DateNavigator
                date={plan.date}
                status={plan.dayStatus}
                trainingDayType={plan.trainingDayType}
                onDateChange={(d) => router.push(`/dashboard?date=${d}`, { scroll: false })}
                onCloseDay={closeDay}
                onReopenDay={() => reopenDay(plan.date)}
                onCopyYesterday={copyYesterday}
                hasMeals={hasMeals}
              />
            </div>
            {nextLayer && (
              <div className="mt-6 max-md:hidden">
                <button type="button" onClick={() => openMeal(nextLayer.slot)} className="btn hot">
                  Log {nextLayer.name}
                </button>
              </div>
            )}
          </div>
          <div className="pt-5 md:pt-8">
            <Sandwich
              name={`The meals of ${whose}`}
              goal={plan.targets.calories}
              onOpen={openMeal}
              empty="Nothing was logged"
              layers={layers.map((l) => ({
                id: l.slot,
                name: l.name,
                value: l.kcal > 0 ? number(l.kcal) : "",
                kcal: l.kcal,
                shape: l.shape,
                state: l.state,
                says: `${l.name}, ${l.state === "eaten" ? "eaten" : l.state === "next" ? "next, about" : "later, about"} ${number(l.kcal)} kilocalories`,
              }))}
            />
          </div>
        </section>

        <div className="floor pb-14">
          <dl className="edge grid grid-cols-[1.15fr_1fr_1.5fr] gap-x-4 gap-y-6 pt-8 md:grid-cols-[1.45fr_1fr_1fr_1fr_1.6fr] md:gap-x-8 md:pt-9">
            {facts.map((f) => {
              const wide = f.name === "Protein" || f.name === "Eaten";
              const over = f.target > 0 && f.value > f.target * 1.1;
              return (
                <div key={f.name} className={f.place}>
                  <dt className="text-[15px] md:text-[17px]">{f.name}</dt>
                  <dd className={`big whitespace-nowrap ${f.name === "Protein" ? "text-[26px]" : "text-[clamp(18px,5.6vw,22px)]"} md:text-[clamp(22px,2.3vw,33px)] ${over ? "text-hot" : ""}`}>
                    {number(f.value)}
                    {wide ? ` of ${number(f.target)}` : ""}
                    {f.unit}
                  </dd>
                  <dd className="text-[15px] text-soft tnum">
                    {!wide && f.target > 0 && `of ${number(f.target)}${f.unit}`}
                    <span className={wide ? "" : "block"}>{f.target > 0 ? Math.round((f.value / f.target) * 100) : 0}%</span>
                  </dd>
                </div>
              );
            })}
          </dl>

          <div className="edge space-y-5 pt-8 empty:hidden">
            <WellnessBanner />
            {plan.context?.hydration && <HyponatremiaBanner active={plan.context.hydration.hyponatremiaRisk} />}
            {plan.context?.adaptive && <AdaptiveBanner adaptive={plan.context.adaptive} />}
          </div>

          <div className="edge pt-12">
            <Part
              title="Meals"
              data-tour="meal-cards"
              under={
                next && !isClosed && plan.remaining.calories > 0
                  ? `Left for ${whose} are ${number(plan.remaining.protein)} g protein, ${number(plan.remaining.carbs)} g carbs and ${number(plan.remaining.fat)} g fat.`
                  : undefined
              }
            >
              {showQuickEstimate && (
                <QuickEstimate
                  date={plan.date}
                  currentEstimate={plan.eaten.calories > 0 ? plan.eaten.calories : undefined}
                  targetCalories={plan.tdee.targetCalories}
                  onSaved={fetchPlan}
                />
              )}
              <div className="rows">
                {DEFAULT_SLOTS.map((slot) => (
                  <MealRow
                    key={`${plan.date}-${slot}`}
                    slot={slot}
                    state={mealsIn(slot).length > 0 ? "eaten" : slot === next ? "next" : "later"}
                    budget={budgetOf(slot)}
                    meals={mealsIn(slot)}
                    planned={plannedIn(slot)}
                    skipped={plan.skippedSlots.includes(slot)}
                    draft={Math.round(previewTotals[slot]?.calories ?? 0)}
                    date={plan.date}
                    ingredients={ingredients}
                    recent={recentMeals[slot] ?? []}
                    onOpen={() => openMeal(slot)}
                    onLogged={() => fetchPlan()}
                    onDelete={(id) => deleteMeal(slot, id)}
                    onSkip={() => skipSlot(slot)}
                  />
                ))}
                <DrinkLogger
                  date={plan.date}
                  drinks={plan.drinks ?? []}
                  totalDrinkCalories={plan.drinkCalories}
                  disabled={isClosed}
                  onChanged={fetchPlan}
                />
              </div>
            </Part>
          </div>
        </div>

        <div className="edge py-14">
          <Part
            title={
              <>
                Body and training
                <InfoTip text="Your daily macro targets adapt based on weight, training day type, and activity selection. Carbs adjust by training intensity." />
              </>
            }
            action={
              <button type="button" onClick={syncGarmin} disabled={syncing} className="ghost small" aria-label="Sync Garmin data" title="Sync weight and steps from Garmin">
                {syncing ? "Syncing..." : "Sync Garmin"}
              </button>
            }
          >
            <div className="mb-3 flex flex-wrap items-center gap-x-9 gap-y-2">
              <WeighInWidget currentWeight={plan.weightKg} onSaved={() => fetchPlan()} />
              {plan.context && (
                <>
                  <BandPill band={plan.context.band} weightKg={plan.weightKg} />
                  <TierPill tier={plan.context.tier} mode={plan.context.mode} />
                </>
              )}
              <StreakBadge />
            </div>

            <StatusRow
              injury={plan.context?.injury ?? null}
              taper={plan.context?.taper ?? null}
              climate={plan.context?.climate ?? null}
              expanded={statusExpanded}
              onToggleExpanded={(k) => setStatusExpanded((cur) => (cur === k ? null : k))}
              onRefresh={() => fetchPlan()}
            />
            {statusExpanded && (
              <div className="max-w-[760px] pb-8 pt-4">
                {statusExpanded === "injury" && <InjuryCard injury={plan.context?.injury ?? null} onChange={() => fetchPlan()} />}
                {statusExpanded === "taper" && <TaperCard taper={plan.context?.taper ?? null} onChange={() => fetchPlan()} />}
                {statusExpanded === "climate" && <ClimateCard climate={plan.context?.climate ?? null} onChange={() => fetchPlan()} />}
              </div>
            )}

            <div className="mt-6 grid gap-x-16 gap-y-10 lg:grid-cols-2">
              <div data-tour="activity">
                <ActivitySelector
                  date={plan.date}
                  trainingDayType={plan.trainingDayType}
                  runEnabled={plan.runEnabled}
                  selectedWorkouts={plan.selectedWorkouts}
                  expectedSteps={plan.expectedSteps ?? undefined}
                  disabled={isClosed}
                  onChanged={fetchPlan}
                  autoDetected={plan.autoDetected}
                />
              </div>

              <div className="rows lg:-mt-3">
                <div>
                  <Fold
                    title={`Why ${number(plan.tdee.targetCalories)} kilocalories`}
                    open={tdeeExpanded}
                    onToggle={() => setTdeeExpanded(!tdeeExpanded)}
                    aside={
                      <span className="tnum max-sm:hidden">
                        {number(plan.tdee.bmr + plan.tdee.stepCalories + exerciseCals)} − {number(plan.tdee.deficit)}
                      </span>
                    }
                  >
                    <dl>
                      {sums.map(({ label, value, op, tip }) => (
                        <div key={label} className="flex items-center justify-between py-1">
                          <dt className="flex items-center">
                            {label}
                            <InfoTip text={tip} />
                          </dt>
                          <dd className="tnum">
                            {op} {number(value)}
                          </dd>
                        </div>
                      ))}
                      <div className="mt-2 flex items-center justify-between border-t-[1.5px] border-line pt-2.5 font-[650]">
                        <dt>Daily target</dt>
                        <dd className="tnum">{number(plan.tdee.targetCalories)}</dd>
                      </div>
                      {plan.drinkCalories > 0 && (
                        <div className="flex items-center justify-between pt-1 text-hot">
                          <dt>Alcohol offset</dt>
                          <dd className="tnum">− {number(plan.drinkCalories)}</dd>
                        </div>
                      )}
                    </dl>
                  </Fold>
                </div>
                <HydrationCard />
                <WellnessCard />
                {plan.context?.refeed && <RefeedCard refeed={plan.context.refeed} />}
              </div>
            </div>
          </Part>
        </div>

        <div className="floor edge space-y-16 pt-14">
          <div data-tour="tracking-tabs">
            <TrackingTabs />
          </div>
          <div data-tour="weight-chart">
            <WeightChart />
          </div>
          <div className="grid gap-x-16 gap-y-16 xl:grid-cols-2">
            <WeeklySummary />
            <TrendTable days={plan.trend ?? []} currentDate={plan.date} />
          </div>
        </div>
      </div>

      {toast && (
        <div role="status" className="toast">
          {toast}
        </div>
      )}

      {/* Milestone achievement toast */}
      <MilestoneToast />

      {/* First-visit onboarding tour */}
      <OnboardingTour />

      {/* Day-close celebration modal */}
      <DayCompleteModal open={dayComplete !== null} data={dayComplete} onDismiss={() => setDayComplete(null)} />
    </main>
  );
}

/** The bread is there before the day is. */
function Waiting() {
  return (
    <main className="edge flex flex-1 flex-col pb-10">
      <p className="title pt-3 text-soft md:pt-9">Loading...</p>
      <div className="pt-14 md:ml-auto md:w-[68%] md:pt-0">
        <Sandwich name="The day is loading" goal={1} layers={[]} empty="" />
      </div>
    </main>
  );
}
