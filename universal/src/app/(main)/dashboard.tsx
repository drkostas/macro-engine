import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { View } from "react-native";
import { closeDay, reopenDay, selectActivity, skipSlot, usePlan, usePullRefresh, useWeeklySummary, useWrapup, type Plan, type WeekSummary, type Wrapup } from "../../lib/api";
import { dayTitle, today } from "../../lib/day";
import { number, SLOT_LABELS } from "../../look/day";
import { LineChart } from "../../look/line-chart";
import { NoAnswer } from "../../look/no-answer";
import { Page, useMessage } from "../../look/page";
import { Button, Chip, Facts, Fold, Note, Part, Round, Rows, Sheet, TextLink, type Fact } from "../../look/parts";
import { bandWords, dayType, dayWords, modeWords, SLOTS, targetSum, type DayWords } from "../../look/plan";
import { SandwichPicture } from "../../look/sandwich-picture";
import { Words, type Tone } from "../../look/words";

const NOT_SAVED = "This was not saved. Please try again.";

export default function DashboardScreen() {
  const router = useRouter();
  const date = today();
  const reading = usePlan(date);
  const { data: wrap, refetch: refetchWrap } = useWrapup(date);
  const { data: weeks, refetch: refetchWeeks } = useWeeklySummary(12);
  const refresh = usePullRefresh(reading.refetch, refetchWrap, refetchWeeks);
  const says = useMessage();
  const [asks, setAsks] = useState(false);
  const [closing, setClosing] = useState(false);

  // Somebody who comes back from the foods sees what was logged there. The first visit reads by itself.
  const visited = useRef(false);
  const { refetch } = reading;
  useFocusEffect(
    useCallback(() => {
      if (visited.current) refetch();
      visited.current = true;
    }, [refetch]),
  );

  const plan = reading.data;
  if (!plan) return <NoAnswer here="/dashboard" what="The day" reading={reading} />;

  const day = dayWords(plan);
  const open = (slot: string) => router.navigate({ pathname: "/foods", params: { slot } });
  /** Sends a change and reads the day again, or says that it was not saved. */
  const change = async (sent: Promise<boolean>, words?: string, undo?: () => void) => {
    if (!(await sent)) return says.say(NOT_SAVED);
    if (words) says.say(words, undo);
    refetch();
    refetchWrap();
  };
  const skip = (slot: string, back = false) =>
    change(skipSlot(plan.date, slot), `${SLOT_LABELS[slot]} ${back ? "reopened" : "skipped"}`, () => void skip(slot, !back));
  const reopen = () => change(reopenDay(plan.date), "Day reopened");
  const close = async () => {
    setClosing(true);
    const status = await closeDay(plan.date);
    setClosing(false);
    setAsks(false);
    await change(Promise.resolve(status !== null), status === "already_closed" ? "Already closed" : "Day closed", () => void reopen());
  };

  return (
    <>
      <Page
        here="/dashboard"
        title={day.title}
        alarm={day.over}
        refresh={refresh}
        says={says}
        strip={
          <View testID="day-strip" className="flex-row flex-wrap justify-between gap-x-6 gap-y-1 px-6 pb-3">
            <Words>
              <Words strong tone={day.over ? "alarm" : "on"}>{day.title}</Words>
              <Words tone="soft">{`, ${number(plan.eaten.calories)} of ${number(plan.targets.calories)}, ${day.percent}%`}</Words>
            </Words>
            <Words size={16} tone="soft">
              {(["protein", "carbs", "fat"] as const).map((key) => `${Math.round(plan.eaten[key])} ${key[0].toUpperCase()}`).join("   ")}
            </Words>
          </View>
        }
        head={
          <>
            <Words className="mt-2.5">{day.still}</Words>
            <View className="mt-2 flex-row flex-wrap items-center justify-between gap-x-6">
              <Words>
                {dayTitle(plan.date)}
                <Words tone="soft">{`, ${dayType(plan.trainingDayType)}`}</Words>
              </Words>
              <TextLink label={day.closed ? "Reopen" : "Close day"} onPress={day.closed ? reopen : () => setAsks(true)} />
            </View>
            <View className="pt-5">
              <SandwichPicture
                name="The meals of today"
                goal={plan.targets.calories}
                empty="Nothing was logged"
                onOpen={day.closed ? undefined : open}
                layers={day.layers.map((l) => ({
                  ...l,
                  id: l.slot,
                  value: l.kcal > 0 ? number(l.kcal) : "",
                  says: `${l.name}, ${l.state === "eaten" ? "eaten" : `${l.state}, about`} ${number(l.kcal)} kilocalories`,
                }))}
              />
            </View>
          </>
        }
      >
        <View className="px-6 pb-14 pt-8">
          <Numbers facts={day.facts} />
          <View className="pt-12">
            <Part title="Meals" under={day.next ? `Left for today are ${number(plan.remaining.protein)} g protein, ${number(plan.remaining.carbs)} g carbs and ${number(plan.remaining.fat)} g fat.` : undefined}>
              <Rows>
                {SLOTS.map((slot) => (
                  <Meal key={slot} slot={slot} plan={plan} day={day} onOpen={() => open(slot)} onSkip={(back) => skip(slot, back)} />
                ))}
              </Rows>
            </Part>
          </View>
        </View>

        <View className="bg-plum px-6 py-14">
          <Part title="Body and training">
            <Words>
              <Words tone="soft">Load </Words>
              {bandWords(plan.context.band)}
            </Words>
            <Words className="mt-1">{modeWords(plan.context)}</Words>
            <Activity plan={plan} disabled={day.closed} onChange={(run, steps) => change(selectActivity(plan.date, run, plan.selectedWorkouts, steps))} />
            <Rows>
              <Fold title={`Why ${number(plan.tdee.targetCalories)} kilocalories`}>
                {targetSum(plan.tdee).map((s) => (
                  <Line key={s.name} {...s} />
                ))}
                <View className="mt-2 border-t-[1.5px] border-line pt-2">
                  <Line strong name="Daily target" value={number(plan.tdee.targetCalories)} />
                </View>
              </Fold>
              <Refeed refeed={plan.context.refeed} />
            </Rows>
          </Part>
        </View>

        <View className="gap-16 px-6 py-14">
          {wrap ? <WrapUp {...wrap} /> : null}
          <Weeks weeks={weeks} />
        </View>
      </Page>

      <Sheet title="Close this day?" open={asks} onClose={() => setAsks(false)}>
        <Words className="mt-3">Closing keeps today&apos;s totals and adds the day to your wrap-up. You can reopen it later.</Words>
        <View className="mt-7 flex-row flex-wrap items-center gap-5">
          <Button label={closing ? "Closing..." : "Close day"} disabled={closing} onPress={close} />
          <TextLink label="Cancel" onPress={() => setAsks(false)} />
        </View>
      </Sheet>
    </>
  );
}

/** The five numbers of the day. Protein is the one that people look for first. */
function Numbers({ facts }: { facts: Fact[] }) {
  const cell = ({ name, value, under, tone }: Fact, place: string, size = 22) => (
    <View key={name} accessible className={place}>
      <Words size={15}>{name}</Words>
      <Words size={size} strong tone={tone} className="mt-0.5">
        {value}
      </Words>
      {under ? <Words size={15} tone="soft">{under}</Words> : null}
    </View>
  );
  const [protein, fiber, ...rest] = facts;
  return (
    <View className="gap-6">
      <View className="flex-row flex-wrap gap-x-3 gap-y-6">
        {cell(protein, "min-w-[52%]", 26)}
        {cell(fiber, "")}
      </View>
      <View className="flex-row flex-wrap gap-x-3 gap-y-6">{rest.map((f, i) => cell(f, ["min-w-[26%]", "min-w-[23%]", ""][i]))}</View>
    </View>
  );
}

const MARKS = { eaten: "bg-green", next: "bg-hot", later: "border-2 border-soft" };

function Meal({ slot, plan, day, onOpen, onSkip }: { slot: string; plan: Plan; day: DayWords; onOpen: () => void; onSkip: (back: boolean) => void }) {
  const name = SLOT_LABELS[slot];
  const meals = plan.mealsBySlot[slot] ?? [];
  const planned = plan.plannedBySlot[slot] ?? [];
  const logged = meals.length > 0;
  if (!logged && plan.skippedSlots.includes(slot)) {
    return (
      <View className="flex-row items-center justify-between gap-4 py-4">
        <Words size={22} strong tone="soft">
          {name}
        </Words>
        <View className="flex-row items-center gap-5">
          <Words tone="soft">Skipped</Words>
          {day.closed ? null : <TextLink label="Undo" onPress={() => onSkip(true)} />}
        </View>
      </View>
    );
  }
  const budget = plan.slotBudgets.find((b) => b.slot === slot);
  const state = logged ? "eaten" : slot === day.next ? "next" : "later";
  const sum = (key: "calories" | "protein") => number(meals.reduce((n, m) => n + (m[key] ?? 0), 0));
  return (
    <View className="gap-2 py-6">
      <View className="flex-row items-center gap-2.5">
        <View className={`h-4 w-4 rounded ${MARKS[state]}`} />
        <Words size={22} strong accessibilityRole="header">
          {name}
        </Words>
      </View>
      <Words tone="soft">{logged ? `${sum("calories")} kcal, ${sum("protein")} g protein` : day.closed ? "Nothing logged" : `about ${number(budget?.calories ?? 0)} kcal`}</Words>
      {meals.map((m) => (
        <Words key={m.id}>{m.food_name}</Words>
      ))}
      {planned.map((m) => (
        <Words key={m.id}>
          <Words tone="soft">Planned </Words>
          {m.food_name}
        </Words>
      ))}
      {!logged && !day.closed && budget && budget.calories > 0 ? (
        <Words tone="soft">{`${number(budget.protein)} g protein, ${number(budget.carbs)} g carbs, ${number(budget.fat)} g fat${budget.fiber > 0 ? `, ${number(budget.fiber)} g fiber` : ""}`}</Words>
      ) : null}
      {day.closed ? null : (
        <View className="mt-2 flex-row flex-wrap items-center gap-5">
          <Button label={logged ? "+ Add more" : `Log ${name}`} kind={logged ? "ghost" : state === "next" ? "hot" : "plain"} onPress={onOpen} />
          {logged ? null : <TextLink label="Skip" onPress={() => onSkip(false)} />}
        </View>
      )}
    </View>
  );
}

/** Whether there is a run, and how many steps come. Both change the target. */
function Activity({ plan, disabled, onChange }: { plan: Plan; disabled: boolean; onChange: (run: boolean, steps: number | null) => void }) {
  // What was pressed counts at once, and the answer of the server comes later.
  const [pressed, setPressed] = useState<{ run?: boolean; steps?: number }>({});
  const run = pressed.run ?? plan.runEnabled;
  const steps = pressed.steps ?? plan.expectedSteps;
  const shown = steps ?? 10000;
  const press = (now: { run?: boolean; steps?: number }) => {
    setPressed({ ...pressed, ...now });
    onChange(now.run ?? run, now.steps ?? steps);
  };
  return (
    <View className="mb-6 mt-7">
      <Words size={20} strong accessibilityRole="header">
        Activity
      </Words>
      <View className="mt-3 flex-row">
        <Chip label={`Run ${run ? "ON" : "OFF"}`} on={run} disabled={disabled} onPress={() => press({ run: !run })} />
      </View>
      <View className="mt-5 flex-row items-center gap-3">
        <Words>Steps</Words>
        <Round sign="less" quiet says="1,000 steps less" disabled={disabled || shown === 0} onPress={() => press({ steps: Math.max(0, shown - 1000) })} />
        <Words size={20} strong className="min-w-[72px] text-center">
          {number(shown)}
        </Words>
        <Round sign="more" quiet says="1,000 steps more" disabled={disabled} onPress={() => press({ steps: shown + 1000 })} />
      </View>
    </View>
  );
}

const Line = ({ name, value, strong, tone }: { name: string; value: string; strong?: boolean; tone?: Tone }) => (
  <View className="flex-row justify-between gap-4 py-1">
    <Words strong={strong}>{name}</Words>
    <Words strong={strong} tone={tone}>
      {value}
    </Words>
  </View>
);

function Refeed({ refeed }: { refeed: Plan["context"]["refeed"] }) {
  const plan = refeed?.suggestedTargets;
  return (
    <>
      {refeed?.detected ? (
        <View className="my-4">
          <Note tone="green">Refeed logged today</Note>
        </View>
      ) : null}
      <Fold title="Plan a refeed">
        <Words tone="soft" className="mb-4">
          A refeed raises carbs for a day to ease a long deficit. Carb-heavy, moderate protein, low fat.
        </Words>
        {plan ? (
          <Facts
            facts={[
              { name: "Kcal", value: number(plan.kcal) },
              { name: "Protein", value: number(plan.proteinG), unit: "g" },
              { name: "Carbs", value: number(plan.carbsG), unit: "g" },
              { name: "Fat", value: number(plan.fatG), unit: "g" },
            ]}
          />
        ) : null}
      </Fold>
    </>
  );
}

const GRADES: Record<string, Tone> = { A: "green", B: "green", C: "hot", D: "hot", F: "alarm" };

/** "Jul 13" */
const shortDay = (date: string) => dayTitle(date).split(", ")[1];

function WrapUp({ wrapup: w, takeaway }: { wrapup: Wrapup; takeaway: string }) {
  const change = w.weightDeltaKg;
  return (
    <Part title="Weekly wrap-up" under={`${w.weekStart && w.weekEnd ? `${shortDay(w.weekStart)} to ${shortDay(w.weekEnd)}` : "This week"}. ${takeaway}`}>
      <Facts
        facts={[
          { name: "Grade", value: w.grade, tone: GRADES[w.grade] },
          { name: "Adherence", value: `${Math.round(w.adherencePct)}%`, under: `${w.daysClosed} / ${w.daysTotal} days closed` },
          { name: "Average", value: number(w.avgKcal), unit: "kcal" },
          { name: "Protein", value: number(w.avgProteinG), unit: "g", under: `${w.avgProteinGPerKg.toFixed(1)} g/kg` },
          { name: "Training days", value: String(w.trainingDays) },
          { name: "Weight", value: change === null ? "–" : `${change < 0 ? "−" : change > 0 ? "+" : ""}${Math.abs(change).toFixed(1)}`, unit: change === null ? undefined : "kg" },
        ]}
      />
    </Part>
  );
}

/** The calories and the deficit of the last weeks. */
function Weeks({ weeks }: { weeks: WeekSummary[] }) {
  const last = weeks[weeks.length - 1];
  if (!last) {
    return (
      <Part title="Week by week">
        <Words tone="soft">No weekly data yet. Close more days to see your trends.</Words>
      </Part>
    );
  }
  const counts = last.daysClosed > 0 && last.avgGoalDeficit > 0;
  const share = counts ? Math.max(0, Math.min(last.avgActualDeficit / last.avgGoalDeficit, 1)) : 0;
  const good = (w: WeekSummary): Tone => (w.avgActualDeficit >= w.avgGoalDeficit ? "green" : "hot");
  const cells = ["w-[28%]", "flex-1 text-right", "flex-1 text-right", "flex-1 text-right", "flex-1 text-right"];
  return (
    <Part title="Week by week">
      <Words strong>Deficit of this week</Words>
      <View className="mt-3 h-3 bg-line">
        <View className="h-3 bg-green" style={{ width: `${share * 100}%` }} />
      </View>
      <Words tone="soft" className="mt-2">
        {counts ? `${number(last.avgActualDeficit)} of ${number(last.avgGoalDeficit)} kcal a day` : "No closed day this week yet."}
      </Words>

      {weeks.length >= 2 ? (
        <View className="mt-9">
          <Words strong>Calories a day</Words>
          <Words tone="soft" className="mb-4 mt-1">
            {`The average of each of ${weeks.length} weeks, now ${number(last.avgCalories)}`}
          </Words>
          <LineChart
            values={weeks.map((w) => w.avgCalories)}
            from={shortDay(weeks[0].week)}
            to={shortDay(last.week)}
            says={`Calories a day over ${weeks.length} weeks, from ${number(weeks[0].avgCalories)} to ${number(last.avgCalories)}`}
          />
        </View>
      ) : null}

      <View className="mt-9 flex-row gap-2 pb-2">
        {["Week", "Hit", "Kcal", "Deficit", "Weight"].map((name, i) => (
          <Words key={name} size={15} tone="soft" className={cells[i]}>
            {name}
          </Words>
        ))}
      </View>
      <Rows>
        {weeks.slice(-4).reverse().map((w) => (
          <View key={w.week} accessible className="flex-row gap-2 py-2.5">
            <View className="w-[28%]">
              <Words size={16}>{shortDay(w.week)}</Words>
              <Words size={15} tone="soft">{`${w.daysClosed} days`}</Words>
            </View>
            <Words size={16} className={cells[1]} tone={w.adherencePct >= 80 ? "green" : w.adherencePct >= 50 ? "hot" : "alarm"}>{`${w.adherencePct}%`}</Words>
            <Words size={16} className={cells[2]}>{w.avgCalories > 0 ? number(w.avgCalories) : "–"}</Words>
            <Words size={16} className={cells[3]} tone={good(w)}>{w.avgActualDeficit > 0 ? number(w.avgActualDeficit) : "–"}</Words>
            <Words size={16} className={cells[4]}>{w.avgWeight === null ? "–" : w.avgWeight.toFixed(1)}</Words>
          </View>
        ))}
      </Rows>
    </Part>
  );
}
