import { useState } from "react";
import { RefreshControl, ScrollView, View } from "react-native";
import {
  Text, Card, Badge, SegmentedControl, Ring, ProgressBar, MacroBar,
  Button, Pill, PillGroup, Stepper, Modal, Sparkline,
} from "soma-style";
import { usePlan, useWrapup, closeDay, useWeeklySummary, usePullRefresh, type MacroSet } from "../../lib/api";
import { ServerError } from "../../components/server-error";
import { dayTitle, today } from "../../lib/day";

const GRADE_TONE: Record<string, "success" | "teal" | "warm" | "danger"> = {
  A: "success", B: "teal", C: "warm", D: "danger", F: "danger",
};

const MACRO_KEYS = [
  { key: "calories", label: "Cal", color: "#77c8d1" },
  { key: "protein", label: "Pro", color: "#b17850" },
  { key: "carbs", label: "Carb", color: "#6366b0" },
  { key: "fat", label: "Fat", color: "#cbe896" },
  { key: "fiber", label: "Fiber", color: "#82d0c8" },
] as const;

// The words of the badges on the web page (band-pill.tsx and mode-copy.ts).
const BANDS: Record<string, string> = { rest: "Rest", light: "Light", moderate: "Moderate", hard: "Hard", very_hard: "Very hard" };
const MODES: Record<string, string> = { standard: "Standard cut", aggressive: "Aggressive cut", reverse: "Reverse diet", maintenance: "Maintenance", bulk: "Lean bulk", injured: "Injured" };

export default function DashboardScreen() {
  const date = today();
  const { data, loading, error, refetch } = usePlan(date);
  const { data: wrap, refetch: refetchWrap } = useWrapup(date);
  const { data: weekly, refetch: refetchWeekly } = useWeeklySummary(12);
  const { refreshing, onRefresh } = usePullRefresh(refetch, refetchWrap, refetchWeekly);
  const [tab, setTab] = useState<"Week" | "Progress" | "Year">("Week");
  const [band, setBand] = useState("Active");
  const [steps, setSteps] = useState(10000);
  const [refeed, setRefeed] = useState(false);
  const [closeOpen, setCloseOpen] = useState(false);
  const [closing, setClosing] = useState(false);
  const [closeStatus, setCloseStatus] = useState<string | null>(null);

  async function onCloseDay() {
    setClosing(true);
    const status = await closeDay(data?.date ?? date);
    setClosing(false);
    setCloseStatus(status);
    if (status) {
      setCloseOpen(false);
      refetch();
      refetchWrap();
    }
  }

  const lastWeek = weekly[weekly.length - 1];
  const context = data?.context;
  const targets = data?.targets;
  const eaten = data?.eaten;
  const remaining = data?.remaining;
  const pct = (k: keyof MacroSet) =>
    targets && targets[k] > 0 ? Math.min((eaten?.[k] ?? 0) / targets[k], 1) : 0;

  return (
    <ScrollView
      className="flex-1 bg-base"
      contentContainerClassName="items-center px-5 py-6"
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#77c8d1" />}
    >
      <View className="w-full max-w-2xl gap-4">
        <View className="flex-row items-center gap-2">
          <Text variant="title">{dayTitle(data?.date ?? date)}</Text>
          {context ? <Badge label={BANDS[context.band] ?? context.band} tone="neutral" /> : null}
          {context ? <Badge label={`${context.tier} · ${MODES[context.mode] ?? context.mode}`} tone="teal" /> : null}
        </View>

        <ServerError error={error} />

        {/* Hero */}
        <Card variant="glow" className="gap-4">
          <SegmentedControl options={["Week", "Progress", "Year"] as const} value={tab} onChange={setTab} />
          <View className="flex-row items-end gap-2">
            <Text variant="display">{loading ? "…" : (eaten?.calories ?? 0).toLocaleString()}</Text>
            <Text variant="title" className="text-text-muted">/ {(targets?.calories ?? 0).toLocaleString()} kcal</Text>
          </View>
          <Text variant="caption" className="text-danger">
            {(remaining?.calories ?? 0).toLocaleString()} remaining · {targets?.calories ? Math.round(((eaten?.calories ?? 0) / targets.calories) * 100) : 0}% complete
          </Text>
          <View className="mt-1 flex-row justify-between">
            {MACRO_KEYS.map((m) => (
              <View key={m.key} className="items-center gap-1">
                <Ring pct={pct(m.key as keyof MacroSet)} size={46} color={m.color} label={`${Math.round(pct(m.key as keyof MacroSet) * 100)}%`} />
                <Text variant="micro">{m.label}</Text>
              </View>
            ))}
          </View>
        </Card>

        {/* Calorie trend */}
        {weekly.length >= 2 ? (
          <Card className="gap-2">
            <View className="flex-row items-center justify-between">
              <Text variant="eyebrow">Calorie trend · {weekly.length}-wk avg</Text>
              <Text variant="caption" className="tabular-nums text-text-secondary">
                {Math.round(weekly[weekly.length - 1].avgCalories).toLocaleString()} kcal/wk
              </Text>
            </View>
            <Sparkline data={weekly.map((w) => w.avgCalories)} baseline color="#77c8d1" />
          </Card>
        ) : null}

        {/* Activity */}
        <Card className="gap-3">
          <Text variant="eyebrow">Activity · BMR {data?.tdee?.bmr ?? "—"} − Deficit {data?.tdee?.deficit ?? "—"}</Text>
          <View className="flex-row items-center justify-between">
            <Button label="Run OFF" variant="secondary" size="sm" />
            <Stepper value={steps} onChange={setSteps} step={1000} min={0} />
          </View>
          <PillGroup>
            {["Sedentary", "Light", "Active", "Very Active"].map((b) => (
              <Pill key={b} label={b} active={band === b} onPress={() => setBand(b)} />
            ))}
          </PillGroup>
        </Card>

        {/* Meals from real slot budgets */}
        {(data?.slotBudgets ?? [])
          .filter((s) => s.calories > 0)
          .map((slot) => (
            <Card key={slot.slot} className="gap-2">
              <View className="flex-row items-center justify-between">
                <Text variant="title" className="capitalize">{slot.slot.replace("_", " ")}</Text>
                <Text variant="caption" className="tabular-nums text-text-secondary">{Math.round(slot.calories)} kcal</Text>
              </View>
              <MacroBar
                segments={[
                  { macro: "protein", value: slot.protein },
                  { macro: "carbs", value: slot.carbs },
                  { macro: "fat", value: slot.fat },
                  { macro: "fiber", value: slot.fiber },
                ]}
                className="my-1"
              />
              <View className="flex-row items-center gap-2">
                <Button label={`Log ${slot.slot}`} variant="secondary" size="sm" className="flex-1" />
                <Button label="Skip" variant="ghost" size="sm" />
              </View>
            </Card>
          ))}

        {/* Weekly deficit */}
        <Card className="gap-3">
          <Text variant="eyebrow">Weekly deficit</Text>
          {lastWeek && lastWeek.daysClosed > 0 && lastWeek.avgGoalDeficit > 0 ? (
            <>
              <ProgressBar pct={Math.max(0, Math.min(lastWeek.avgActualDeficit / lastWeek.avgGoalDeficit, 1))} color="#6ad4a0" />
              <Text variant="caption" className="tabular-nums text-text-secondary">
                {lastWeek.avgActualDeficit} of {lastWeek.avgGoalDeficit} kcal a day
              </Text>
            </>
          ) : (
            <Text variant="caption" className="text-text-secondary">No closed day this week yet.</Text>
          )}
          <Button label="Plan a refeed" variant="primary" onPress={() => setRefeed(true)} />
        </Card>

        {/* Week wrap-up */}
        {wrap ? (
          <Card className="gap-3">
            <View className="flex-row items-center justify-between">
              <Text variant="eyebrow">Week wrap-up</Text>
              <Badge label={`Grade ${wrap.wrapup.grade}`} tone={GRADE_TONE[wrap.wrapup.grade] ?? "neutral"} />
            </View>
            <View className="flex-row justify-between">
              {[
                ["Adherence", `${Math.round(wrap.wrapup.adherencePct)}%`],
                ["Avg kcal", `${Math.round(wrap.wrapup.avgKcal)}`],
                ["Avg protein", `${Math.round(wrap.wrapup.avgProteinG)}g`],
                ["Closed", `${wrap.wrapup.daysClosed}/${wrap.wrapup.daysTotal}`],
              ].map(([label, val]) => (
                <View key={label} className="items-center gap-0.5">
                  <Text variant="micro" className="text-text-muted">{label}</Text>
                  <Text variant="caption" className="tabular-nums text-text">{val}</Text>
                </View>
              ))}
            </View>
            <Text variant="micro">{wrap.takeaway}</Text>
          </Card>
        ) : null}

        {closeStatus ? (
          <View className="flex-row items-center justify-center">
            <Badge label={closeStatus === "closed" ? "Day closed" : "Already closed"} tone="success" />
          </View>
        ) : null}
        <Button label="Close day" variant="secondary" onPress={() => setCloseOpen(true)} />
      </View>

      <Modal visible={closeOpen} onClose={() => setCloseOpen(false)} title="Close this day?">
        <Text variant="body" className="text-text-secondary">Finalizing locks in today&apos;s totals and adds the day to your wrap-up. You can reopen it later.</Text>
        <View className="mt-4 flex-row justify-end gap-2">
          <Button label="Cancel" variant="ghost" onPress={() => setCloseOpen(false)} />
          <Button label={closing ? "Closing…" : "Close day"} variant="primary" disabled={closing} onPress={onCloseDay} />
        </View>
      </Modal>

      <Modal visible={refeed} onClose={() => setRefeed(false)} title="Plan a refeed">
        <Text variant="body" className="text-text-secondary">
          A refeed raises carbs for a day to ease a long deficit. Your targets update instantly.
        </Text>
        <View className="mt-4 flex-row justify-end gap-2">
          <Button label="Cancel" variant="ghost" onPress={() => setRefeed(false)} />
          <Button label="Add refeed" variant="primary" onPress={() => setRefeed(false)} />
        </View>
      </Modal>
    </ScrollView>
  );
}
