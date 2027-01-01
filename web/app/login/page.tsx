"use client";
import { useState, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { Sandwich } from "@/components/look/sandwich";
import type { Shape } from "@/lib/look/sandwich";

const MEALS: Array<[string, number, Shape]> = [["Breakfast", 500, "slab"], ["Lunch", 700, "lettuce"], ["Dinner", 600, "cheese"]];

function LoginForm() {
  const search = useSearchParams();
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const r = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password }),
    });
    setLoading(false);
    if (r.ok) {
      router.push(search.get("next") || "/dashboard");
      router.refresh();
    } else {
      setError("Wrong password.");
    }
  };

  return (
    <main className="edge grid flex-1 content-center gap-x-16 gap-y-12 py-12 md:grid-cols-[minmax(0,400px)_minmax(0,1fr)] md:items-center">
      <form onSubmit={submit}>
        <h1 className="title">macro-engine</h1>
        <p className="mb-6 mt-2.5">Enter the shared password to continue.</p>
        <input
          type="password"
          autoFocus
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          aria-label="Password"
          className="field"
          placeholder="Password"
        />
        {error && <p role="alert" className="note alarm mt-4">{error}</p>}
        <button type="submit" disabled={loading || !password} className="btn hot mt-5 w-full">
          {loading ? "Signing in\u2026" : "Sign in"}
        </button>
      </form>
      <Sandwich
        name="Three meals between two pieces of bread"
        goal={2100}
        layers={MEALS.map(([name, kcal, shape], i) => ({ id: name, name, value: "", kcal, shape, state: i === 2 ? "next" : "eaten" }))}
      />
    </main>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginForm />
    </Suspense>
  );
}
