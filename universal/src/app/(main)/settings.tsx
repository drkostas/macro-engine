import { useState } from "react";
import { Linking, ScrollView, View } from "react-native";
import { API_BASE, updateProfile, useProfile, usePullRefresh, useWeightTrend, type WeightPoint } from "../../lib/api";
import { dayTitle } from "../../lib/day";
import { goalOf, toNumber } from "../../lib/profile";
import { LineChart } from "../../look/line-chart";
import { NoAnswer } from "../../look/no-answer";
import { Page, useMessage } from "../../look/page";
import { Button, Chip, Choice, Facts, Field, Part, Rows } from "../../look/parts";
import { Words } from "../../look/words";

type Setting =
  | { key: string; label: string; unit: string; under?: string }
  | { key: string; label: string; options: readonly (readonly [string, string])[] };

const SEX = [["male", "Male"], ["female", "Female"]] as const;
const GOALS = [["lose", "Lose fat"], ["maintain", "Maintain"], ["gain", "Gain muscle"]] as const;
const LEVELS = [["sedentary", "Sedentary"], ["light", "Lightly active"], ["active", "Active"], ["very_active", "Very active"]] as const;

/** The parts of the website's settings that stand in the profile, with the same names. */
const SECTIONS: { name: string; settings: Setting[] }[] = [
  {
    name: "Profile",
    settings: [
      { key: "weight_kg", label: "Weight", unit: "kg" },
      { key: "height_cm", label: "Height", unit: "cm" },
      { key: "age", label: "Age", unit: "yrs" },
      { key: "sex", label: "Sex", options: SEX },
      { key: "estimated_bf_pct", label: "Current BF%", unit: "%" },
    ],
  },
  { name: "Body comp", settings: [] },
  {
    name: "Macros & Deficit",
    settings: [
      { key: "daily_deficit", label: "Daily deficit", unit: "kcal", under: "Calories below maintenance. 500 is a slow loss, 800 a fast one." },
      { key: "protein_g_per_kg", label: "Protein", unit: "g/kg" },
      { key: "fat_g_per_kg", label: "Fat", unit: "g/kg" },
    ],
  },
  {
    name: "Goals",
    settings: [
      { key: "goal", label: "Goal", options: GOALS },
      { key: "target_bf_pct", label: "Target BF%", unit: "%" },
    ],
  },
  {
    name: "Activity",
    settings: [
      { key: "step_goal", label: "Daily step goal", unit: "" },
      { key: "activity_level", label: "Activity level", options: LEVELS },
    ],
  },
];
const ALL = SECTIONS.flatMap((s) => s.settings);

type Values = Record<string, string>;
const valuesOf = (profile: Record<string, unknown>): Values =>
  Object.fromEntries(ALL.map(({ key }) => [key, key === "goal" ? goalOf(profile[key]) : String(profile[key] ?? "")]));

export default function SettingsScreen() {
  const [name, setName] = useState(SECTIONS[0].name);
  const reading = useProfile();
  const { profile } = reading;
  const { data: weight, refetch: refetchWeight } = useWeightTrend(30);
  const refresh = usePullRefresh(reading.refetch, refetchWeight);
  const says = useMessage();
  const [saved, setSaved] = useState<Values>({});
  const [values, setValues] = useState<Values>({});
  const [saving, setSaving] = useState(false);

  // Seed the form from the profile when a new profile arrives: state adjusted during render
  // (React's derived-state pattern) instead of a setState inside an effect.
  const [seededFrom, setSeededFrom] = useState<typeof profile>(null);
  if (profile && profile !== seededFrom) {
    setSeededFrom(profile);
    setSaved(valuesOf(profile));
    setValues(valuesOf(profile));
  }

  if (!profile) return <NoAnswer here="/settings" what="The settings" reading={reading} />;

  const section = SECTIONS.find((s) => s.name === name) ?? SECTIONS[0];
  const changed = ALL.filter(({ key }) => values[key] !== saved[key]);

  /** Saves what was changed, in every part of the settings. An empty field keeps its old number. */
  async function save() {
    setSaving(true);
    const failed: string[] = [];
    for (const setting of changed) {
      const { key, label } = setting;
      const value = "options" in setting ? values[key] : toNumber(values[key]);
      if (value !== null && (await updateProfile(key, value))) setSaved((s) => ({ ...s, [key]: values[key] }));
      else failed.push(label);
    }
    setSaving(false);
    says.say(failed.length > 0 ? `Not saved: ${failed.join(", ")}` : "Saved");
  }

  return (
    <Page
      here="/settings"
      title="Settings"
      refresh={refresh}
      says={says}
      head={
        <ScrollView horizontal showsHorizontalScrollIndicator={false} className="-mx-6 mt-6" contentContainerClassName="gap-2 px-6">
          {SECTIONS.map((s) => (
            <Chip key={s.name} label={s.name} on={s === section} onPress={() => setName(s.name)} />
          ))}
        </ScrollView>
      }
    >
      <View className="px-6 pb-14 pt-10">
        {section.settings.length > 0 ? (
          <Part title={section.name}>
            <Rows>
              {section.settings.map((s) => {
                const set = (value: string) => setValues((v) => ({ ...v, [s.key]: value }));
                return "options" in s ? (
                  <View key={s.key} className="py-4">
                    <Choice name={s.label} options={s.options} value={values[s.key]} onChange={set} />
                  </View>
                ) : (
                  <View key={s.key} className="py-3">
                    <View className="flex-row items-center justify-between gap-4">
                      <Words className="flex-1">{s.label}</Words>
                      <View className="flex-row items-center gap-2.5">
                        <Field bare label={s.label} value={values[s.key]} onChangeText={set} keyboardType="numeric" style={{ width: 112, textAlign: "right" }} />
                        <Words tone="soft" className="min-w-[44px]">
                          {s.unit}
                        </Words>
                      </View>
                    </View>
                    {s.under ? <Words size={15} tone="soft" className="mt-1.5">{s.under}</Words> : null}
                  </View>
                );
              })}
            </Rows>
          </Part>
        ) : (
          <Weight weight={weight} now={values.weight_kg} bodyFat={values.estimated_bf_pct} />
        )}
        {section.settings.length > 0 || changed.length > 0 ? (
          <View className="mt-7">
            <Button kind="hot" label={saving ? "Saving..." : "Save changes"} disabled={saving || changed.length === 0} onPress={save} />
          </View>
        ) : null}

        <View className="mt-14 border-t-[1.5px] border-line pt-7">
          <Words size={22} strong accessibilityRole="header">
            Your data
          </Words>
          <Words tone="soft" className="mb-4 mt-1">
            Everything you logged, in one file for a spreadsheet. It opens in your browser.
          </Words>
          <Button kind="ghost" label="Export CSV" onPress={() => Linking.openURL(`${API_BASE}/api/nutrition/export`).catch(() => says.say("No browser opened the file."))} />
        </View>
      </View>
    </Page>
  );
}

function Weight({ weight, now, bodyFat }: { weight: WeightPoint[]; now: string; bodyFat: string }) {
  const [first, last] = [weight[0], weight[weight.length - 1]];
  const shortDay = (date: string) => dayTitle(date.slice(0, 10)).split(", ")[1];
  return (
    <Part title="Body comp">
      <Facts
        facts={[
          { name: "Now", value: last ? last.weight.toFixed(1) : now || "–", unit: "kg" },
          ...(bodyFat ? [{ name: "Body fat", value: bodyFat, unit: "%" }] : []),
        ]}
      />
      {weight.length >= 2 ? (
        <View className="mt-9">
          <Words strong>Weight</Words>
          <Words tone="soft" className="mb-4 mt-1">{`The last ${weight.length} weigh-ins as dots, and their average of 7 days as the line`}</Words>
          <LineChart
            values={weight.map((w) => w.avg7d || w.weight)}
            dots={weight.map((w) => w.weight)}
            from={shortDay(first.date)}
            to={shortDay(last.date)}
            says={`Weight from ${first.weight.toFixed(1)} to ${last.weight.toFixed(1)} kg`}
          />
        </View>
      ) : (
        <Words tone="soft" className="mt-7">
          No weigh-ins yet.
        </Words>
      )}
    </Part>
  );
}
