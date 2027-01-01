import { useRouter } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { saveOnboard } from "../lib/api";
import { firstProfile, type FirstSteps } from "../lib/profile";
import { Page } from "../look/page";
import { Button, Choice, Field, Note, Part } from "../look/parts";
import { Words } from "../look/words";

/** The first steps: who somebody is and what they want, from which the targets are worked out. */
export default function OnboardScreen() {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [steps, setSteps] = useState<FirstSteps>({ weight: "80", height: "177", age: "30", sex: "male", activity: "active", goal: "lose", deficit: "500", targetBf: "15", steps: "10000" });
  const set = <K extends keyof FirstSteps>(key: K) => (value: FirstSteps[K]) => setSteps((s) => ({ ...s, [key]: value }));
  const field = (key: "weight" | "height" | "age" | "targetBf" | "steps", label: string) => (
    <Field label={label} value={steps[key]} onChangeText={set(key)} keyboardType="numeric" />
  );

  async function save() {
    const profile = firstProfile(steps);
    if (!profile) return setProblem("A number is missing. Every field needs one.");
    setSaving(true);
    setProblem(null);
    const ok = await saveOnboard(profile);
    setSaving(false);
    if (ok) router.replace("/dashboard");
    else setProblem("Your profile was not saved. Please try again.");
  }

  return (
    <Page title="Set Up Your Profile" head={<Words className="mt-2.5">Your targets are worked out from this, and you can change all of it later.</Words>}>
      <View className="gap-12 px-6 pb-14 pt-9">
        <Part title="Body">
          <View className="gap-6">
            <View className="flex-row items-end gap-3">
              {field("weight", "Weight (kg)")}
              {field("height", "Height (cm)")}
              {field("age", "Age")}
            </View>
            <Choice name="Sex" options={[["male", "Male"], ["female", "Female"]]} value={steps.sex} onChange={set("sex")} />
            <Choice name="Activity level" options={[["sedentary", "Sedentary"], ["light", "Light"], ["active", "Active"], ["very_active", "Very active"]]} value={steps.activity} onChange={set("activity")} />
          </View>
        </Part>
        <Part title="Goal">
          <View className="gap-6">
            <Choice name="What you want" options={[["lose", "Lose fat"], ["maintain", "Maintain"], ["gain", "Build muscle"]]} value={steps.goal} onChange={set("goal")} />
            {steps.goal === "maintain" ? null : (
              <Choice name={`Daily ${steps.goal === "lose" ? "deficit" : "surplus"} (kcal)`} options={[["300", "300"], ["500", "500"], ["800", "800"]]} value={steps.deficit} onChange={set("deficit")} />
            )}
            <View className="flex-row">{field("targetBf", "Target body fat %")}</View>
            <View className="flex-row">{field("steps", "Daily step goal")}</View>
          </View>
        </Part>
        {problem ? <Note tone="alarm">{problem}</Note> : null}
        <Button wide kind="hot" label={saving ? "Saving..." : "Calculate My Targets"} disabled={saving} onPress={save} />
      </View>
    </Page>
  );
}
