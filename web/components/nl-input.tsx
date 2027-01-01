"use client";

import { useState } from "react";

export interface ParsedItem {
  name: string;
  grams: number;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
}

interface Props {
  onItems: (items: ParsedItem[]) => void;
}

export function NLInput({ onItems }: Props) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [aiDisabled, setAiDisabled] = useState(false);

  const parse = async () => {
    const trimmed = text.trim();
    if (trimmed.length < 3) {
      setError("Describe the meal (min 3 chars)");
      return;
    }
    setError(null);
    setAiDisabled(false);
    setLoading(true);
    try {
      const resp = await fetch("/api/nutrition/parse-nl", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: trimmed }),
      });
      if (resp.status === 503) {
        setAiDisabled(true);
        setLoading(false);
        return;
      }
      const body = await resp.json();
      if (!resp.ok) {
        setError(body.error ?? "Parse failed");
        return;
      }
      if (Array.isArray(body.items) && body.items.length > 0) {
        onItems(body.items as ParsedItem[]);
        setOpen(false);
        setText("");
      } else {
        setError("Couldn't parse anything from that.");
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Network error");
    } finally {
      setLoading(false);
    }
  };

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="ghost mb-5">
        Describe a meal
      </button>
    );
  }

  return (
    <div className="mb-7">
      <textarea
        value={text}
        aria-label="The meal in your own words"
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) parse();
          if (e.key === "Escape") { setOpen(false); setText(""); }
        }}
        placeholder='e.g. "200g chicken and a cup of rice" or "2 eggs with toast and butter"'
        className="field resize-none"
        rows={3}
        autoFocus
      />
      {error && <p className="note alarm mt-3">{error}</p>}
      {aiDisabled && <p className="note mt-3">AI parsing disabled. Set AI_GATEWAY_API_KEY to enable it.</p>}
      <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2">
        <button type="button" onClick={parse} disabled={loading || text.trim().length < 3} className="btn">
          {loading ? "Parsing..." : "Add to meal"}
        </button>
        <button type="button" onClick={() => { setOpen(false); setText(""); setError(null); }} className="link">
          Cancel
        </button>
        <span className="text-[15px] text-soft max-md:hidden">Ctrl or ⌘ with Enter does the same</span>
      </div>
    </div>
  );
}
