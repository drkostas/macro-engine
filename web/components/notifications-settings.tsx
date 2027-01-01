"use client";

import { useState, useSyncExternalStore } from "react";

interface Reminder {
  id: string;
  label: string;
  time: string; // HH:MM
  enabled: boolean;
}

const DEFAULT_REMINDERS: Reminder[] = [
  { id: "breakfast", label: "Log breakfast", time: "08:00", enabled: false },
  { id: "lunch", label: "Log lunch", time: "13:00", enabled: false },
  { id: "dinner", label: "Log dinner", time: "19:00", enabled: false },
  { id: "close_day", label: "Close today's day", time: "22:00", enabled: false },
  { id: "weigh_in", label: "Weigh in (morning)", time: "07:00", enabled: false },
];

const STORAGE_KEY = "macroengine_reminders";

// The browser's permission and the stored reminders are external values, read through
// useSyncExternalStore (the server snapshot is the default, the client snapshot the real thing)
// instead of copied into state inside an effect. The reminders snapshot is cached on the raw
// string so the store returns the same reference while nothing changed.
const subscribeNoop = () => () => {};
function readPermission(): NotificationPermission | "unsupported" {
  return typeof window !== "undefined" && "Notification" in window ? Notification.permission : "unsupported";
}
let remindersCache: { raw: string | null; value: Reminder[] } = { raw: null, value: DEFAULT_REMINDERS };
function readStoredReminders(): Reminder[] {
  const raw = typeof window !== "undefined" ? localStorage.getItem(STORAGE_KEY) : null;
  if (raw === remindersCache.raw) return remindersCache.value;
  let value = DEFAULT_REMINDERS;
  if (raw) {
    try {
      const parsed = JSON.parse(raw) as Reminder[];
      // Merge with defaults so new reminder types appear
      value = DEFAULT_REMINDERS.map((def) => {
        const saved = parsed.find((r) => r.id === def.id);
        return saved ? { ...def, ...saved } : def;
      });
    } catch { /* ignore */ }
  }
  remindersCache = { raw, value };
  return value;
}

export function NotificationsSettings() {
  const envPermission = useSyncExternalStore(subscribeNoop, readPermission, () => "default" as const);
  const [granted, setPermission] = useState<NotificationPermission | null>(null);
  const permission = granted ?? envPermission;
  const stored = useSyncExternalStore(subscribeNoop, readStoredReminders, () => DEFAULT_REMINDERS);
  const [edited, setReminders] = useState<Reminder[] | null>(null);
  const reminders = edited ?? stored;

  const requestPermission = async () => {
    if (!("Notification" in window)) return;
    const result = await Notification.requestPermission();
    setPermission(result);
    if (result === "granted") {
      new Notification("MacroEngine reminders enabled", {
        body: "You'll get pings at your configured times.",
        icon: "/icon-192.png",
      });
    }
  };

  const saveReminders = (next: Reminder[]) => {
    setReminders(next);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  };

  const toggleReminder = (id: string) => {
    saveReminders(reminders.map((r) => (r.id === id ? { ...r, enabled: !r.enabled } : r)));
  };

  const updateTime = (id: string, time: string) => {
    saveReminders(reminders.map((r) => (r.id === id ? { ...r, time } : r)));
  };

  const testNotification = () => {
    if (permission !== "granted") return;
    new Notification("Test from MacroEngine", {
      body: "Notifications are working. You'll be pinged at your set times.",
      icon: "/icon-192.png",
    });
  };

  return (
    <div>
      {permission === "unsupported" && <p className="note mb-5">Notifications not supported in this browser.</p>}
      {permission === "default" && (
        <div className="note mb-5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="font-[650]">Enable browser notifications</p>
            <p className="text-soft">Required for reminders to work.</p>
          </div>
          <button type="button" onClick={requestPermission} className="btn">
            Enable
          </button>
        </div>
      )}
      {permission === "denied" && (
        <p className="note alarm mb-5">Notifications blocked. Enable in your browser settings to use reminders.</p>
      )}
      {permission === "granted" && (
        <div className="mb-3 flex items-center justify-between gap-4">
          <span className="text-green">Permission granted</span>
          <button type="button" onClick={testNotification} className="link">
            Send test
          </button>
        </div>
      )}

      <div className="rows">
        {reminders.map((r) => (
          <div key={r.id} className="flex items-center justify-between gap-4 py-3">
            <span className="flex min-w-0 flex-1 items-center gap-4">
              <button
                type="button"
                role="switch"
                aria-checked={r.enabled}
                onClick={() => toggleReminder(r.id)}
                disabled={permission !== "granted"}
                className={`relative h-[30px] w-[54px] flex-none rounded-full disabled:opacity-50 ${r.enabled ? "bg-green" : "bg-line"}`}
                aria-label={`Toggle ${r.label}`}
              >
                <span className={`absolute left-1 top-1 h-[22px] w-[22px] rounded-full ${r.enabled ? "translate-x-6 bg-ink" : "bg-on"}`} />
              </button>
              <span>{r.label}</span>
            </span>
            <input
              type="time"
              aria-label={`Time for ${r.label}`}
              value={r.time}
              onChange={(e) => updateTime(r.id, e.target.value)}
              disabled={!r.enabled || permission !== "granted"}
              className="field !w-[152px]"
            />
          </div>
        ))}
      </div>

      <p className="mt-5 max-w-[66ch] text-soft">
        Reminders fire only while macro-engine is open in a browser tab or on your home screen. Reminders while the app is
        closed need push notifications, which are not there yet.
      </p>
    </div>
  );
}
