"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function OnboardPage() {
  const router = useRouter();
  const [weight, setWeight] = useState("80");
  const [height, setHeight] = useState("177");
  const [age, setAge] = useState("30");
  const [sex, setSex] = useState("male");
  const [goal, setGoal] = useState<"lose" | "maintain" | "gain">("lose");
  const [deficit, setDeficit] = useState("500");
  const [targetBf, setTargetBf] = useState("15");
  const [targetDate, setTargetDate] = useState("");
  const [activityLevel, setActivityLevel] = useState<"sedentary" | "light" | "active" | "very_active">("active");
  const [stepGoal, setStepGoal] = useState("10000");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit() {
    setSaving(true);
    setError(null);

    const weightKg = parseFloat(weight);
    const heightCm = parseFloat(height);
    const ageNum = parseInt(age);
    const deficitNum = parseInt(deficit);

    // Simple BMR estimate (Mifflin-St Jeor)
    const bmr = sex === "male"
      ? 10 * weightKg + 6.25 * heightCm - 5 * ageNum + 5
      : 10 * weightKg + 6.25 * heightCm - 5 * ageNum - 161;
    const activityMultipliers: Record<string, number> = {
      sedentary: 1.2, light: 1.375, active: 1.55, very_active: 1.725,
    };
    const activityMultiplier = activityMultipliers[activityLevel] ?? 1.55;
    const tdee = Math.round(bmr * activityMultiplier);

    // BF% estimate (rough)
    const bmi = weightKg / ((heightCm / 100) ** 2);
    const estimatedBf = sex === "male"
      ? Math.round((1.2 * bmi + 0.23 * ageNum - 16.2) * 10) / 10
      : Math.round((1.2 * bmi + 0.23 * ageNum - 5.4) * 10) / 10;

    const ffm = weightKg * (1 - estimatedBf / 100);

    try {
      const resp = await fetch("/api/nutrition/onboard", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          weight_kg: weightKg,
          height_cm: heightCm,
          age: ageNum,
          sex,
          goal,
          tdee_estimate: tdee,
          daily_deficit: goal === "maintain" ? 0 : deficitNum,
          estimated_bf_pct: estimatedBf,
          target_bf_pct: parseFloat(targetBf),
          estimated_ffm_kg: Math.round(ffm * 10) / 10,
          protein_g_per_kg: 2.2,
          fat_g_per_kg: 0.8,
          step_goal: parseInt(stepGoal) || 10000,
          activity_level: activityLevel,
          target_date: targetDate || null,
        }),
      });
      if (!resp.ok) {
        const data = await resp.json();
        throw new Error(data.error || "Failed to save");
      }
      router.push("/dashboard");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to save profile");
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="flex flex-1 flex-col">
      <div className="edge pb-8 pt-3 md:pt-9">
        <h1 className="title">Set Up Your Profile</h1>
        <p className="mt-2.5">Your targets are worked out from this, and you can change all of it later.</p>
      </div>

      <div className="floor edge flex-1 pb-16 pt-9">
        <div className="grid max-w-[1000px] gap-x-16 gap-y-12 md:grid-cols-2">
          <section aria-label="Body" className="space-y-6">
            <h2 className="part">Body</h2>
            <div className="grid grid-cols-3 gap-3">
              <Field label="Weight (kg)" type="number" value={weight} set={setWeight} />
              <Field label="Height (cm)" type="number" value={height} set={setHeight} />
              <Field label="Age" type="number" value={age} set={setAge} />
            </div>
            <Pick label="Sex" value={sex} set={setSex} options={[["male", "Male"], ["female", "Female"]]} />
            <Pick
              label="Activity level"
              value={activityLevel}
              set={setActivityLevel}
              options={[["sedentary", "Sedentary"], ["light", "Light"], ["active", "Active"], ["very_active", "Very active"]]}
            />
          </section>

          <section aria-label="Goal" className="space-y-6">
            <h2 className="part">Goal</h2>
            <Pick label="What you want" value={goal} set={setGoal} options={[["lose", "Lose fat"], ["maintain", "Maintain"], ["gain", "Build muscle"]]} />
            {goal !== "maintain" && (
              <Pick
                label={`Daily ${goal === "lose" ? "deficit" : "surplus"} (kcal)`}
                value={deficit}
                set={setDeficit}
                options={[["300", "300"], ["500", "500"], ["800", "800"]]}
              />
            )}
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Target body fat %" type="number" value={targetBf} set={setTargetBf} />
              <Field label="Daily step goal" type="number" value={stepGoal} set={setStepGoal} />
              <Field label="Target date (optional)" type="date" value={targetDate} set={setTargetDate} />
            </div>
          </section>
        </div>

        {error && <p className="note alarm mt-9">{error}</p>}

        <button type="button" onClick={handleSubmit} disabled={saving} className="btn hot mt-10 max-md:w-full">
          {saving ? "Saving..." : "Calculate My Targets"}
        </button>
      </div>
    </main>
  );
}

function Field({ label, type, value, set }: { label: string; type: "number" | "date"; value: string; set: (v: string) => void }) {
  return (
    <label className="flex flex-col justify-end">
      {label}
      <input type={type} value={value} onChange={(e) => set(e.target.value)} className="field mt-1.5 tnum" />
    </label>
  );
}

function Pick<T extends string>({ label, value, set, options }: { label: string; value: T; set: (v: T) => void; options: ReadonlyArray<readonly [T, string]> }) {
  return (
    <div role="group" aria-label={label}>
      <p className="mb-2">{label}</p>
      <div className="flex flex-wrap gap-2">
        {options.map(([key, words]) => (
          <button key={key} type="button" aria-pressed={key === value} onClick={() => set(key)} className="chip">
            {words}
          </button>
        ))}
      </div>
    </div>
  );
}
