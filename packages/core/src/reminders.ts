/**
 * Reminders to log meals, weigh in and close the day, at times the person sets.
 *
 * The times are local wall-clock times ("13:00"), stored once and read by every app: a settings page
 * writes them, and a phone app turns them into notifications. A phone cannot ask a server at 13:00
 * whether lunch was already logged, so the app schedules the next few days ahead and schedules them
 * again whenever it opens or a meal is logged; `upcomingReminders` is that list, and it leaves out a
 * meal reminder for a slot that is already logged or skipped today.
 */

import type { DaySlot } from "./meal-slots";

export type ReminderId = "weigh_in" | "breakfast" | "lunch" | "dinner" | "pre_sleep" | "close_day";

export interface Reminder {
  id: ReminderId;
  /** The notification's title. */
  label: string;
  /** Local time of day, "HH:MM" in 24 hours. */
  time: string;
  enabled: boolean;
  /** The meal slot it asks about, for a meal reminder. */
  slot: DaySlot | null;
}

/** Every reminder there is, in the order of the day, all off until the person turns one on. */
export const DEFAULT_REMINDERS: readonly Reminder[] = [
  { id: "weigh_in", label: "Weigh in", time: "07:00", enabled: false, slot: null },
  { id: "breakfast", label: "Log breakfast", time: "08:30", enabled: false, slot: "breakfast" },
  { id: "lunch", label: "Log lunch", time: "13:30", enabled: false, slot: "lunch" },
  { id: "dinner", label: "Log dinner", time: "19:30", enabled: false, slot: "dinner" },
  { id: "pre_sleep", label: "Log your evening snack", time: "21:30", enabled: false, slot: "pre_sleep" },
  { id: "close_day", label: "Close the day", time: "22:30", enabled: false, slot: null },
];

const BODIES: Record<ReminderId, string> = {
  weigh_in: "Step on the scale before breakfast.",
  breakfast: "Add what you ate for breakfast.",
  lunch: "Add what you ate for lunch.",
  dinner: "Add what you ate for dinner.",
  pre_sleep: "Add anything you ate this evening.",
  close_day: "Check the day and close it.",
};

/** The hour and minute of a "HH:MM" (or "H:MM") time, or null when it is not a time of day. */
export function parseClock(text: unknown): { hour: number; minute: number } | null {
  if (typeof text !== "string") return null;
  const m = /^(\d{1,2}):(\d{2})$/.exec(text.trim());
  if (!m) return null;
  const hour = Number(m[1]);
  const minute = Number(m[2]);
  if (hour > 23 || minute > 59) return null;
  return { hour, minute };
}

/** "HH:MM" for an hour and minute. */
export function clockText(hour: number, minute: number): string {
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

/**
 * The full list from what was saved: every default reminder in the default order, with the saved
 * time and on/off where the saved entry is valid. An unknown id or a bad time is ignored rather than
 * kept, so a reminder added in a later version appears, and a corrupt row cannot break the list.
 */
export function mergeReminders(saved: unknown): Reminder[] {
  const byId = new Map<string, Record<string, unknown>>();
  if (Array.isArray(saved)) {
    for (const s of saved) {
      if (s && typeof s === "object" && typeof (s as { id?: unknown }).id === "string") byId.set((s as { id: string }).id, s as Record<string, unknown>);
    }
  }
  return DEFAULT_REMINDERS.map((def) => {
    const s = byId.get(def.id);
    if (!s) return { ...def };
    const clock = parseClock(s.time);
    return {
      ...def,
      time: clock ? clockText(clock.hour, clock.minute) : def.time,
      enabled: typeof s.enabled === "boolean" ? s.enabled : def.enabled,
    };
  });
}

export type ReminderChange = { id: string; time?: unknown; enabled?: unknown };

/**
 * Check a list of changes before it is saved. Each needs a known id, and a time when one is given
 * must be a time of day and `enabled` a boolean. Answers the merged list, or the first problem.
 */
export function applyReminderChanges(current: unknown, changes: unknown): { ok: true; reminders: Reminder[] } | { ok: false; error: string } {
  if (!Array.isArray(changes)) return { ok: false, error: "changes must be a list" };
  const list = mergeReminders(current);
  for (const c of changes as ReminderChange[]) {
    const r = list.find((x) => x && c && x.id === c.id);
    if (!r) return { ok: false, error: `unknown reminder: ${String(c?.id)}` };
    if (c.time !== undefined) {
      const clock = parseClock(c.time);
      if (!clock) return { ok: false, error: `${r.id}: the time must be HH:MM, 00:00 to 23:59` };
      r.time = clockText(clock.hour, clock.minute);
    }
    if (c.enabled !== undefined) {
      if (typeof c.enabled !== "boolean") return { ok: false, error: `${r.id}: enabled must be true or false` };
      r.enabled = c.enabled;
    }
  }
  return { ok: true, reminders: list };
}

export interface ScheduledReminder {
  id: ReminderId;
  /** When it fires, in the device's own zone. */
  at: Date;
  title: string;
  body: string;
}

export interface UpcomingOptions {
  /** How many days ahead, counting today (default 7). */
  days?: number;
  /** Reminders already answered today: a slot logged or skipped, a weigh-in, a closed day. Today's of these are left out. */
  doneToday?: readonly string[];
}

/**
 * The notifications to schedule from `now`: each enabled reminder once a day for `days` days, in
 * time order, without today's ones that are already past or already answered. A reminder answered
 * by a slot is named by that slot in `doneToday` ("lunch"), the others by their id ("weigh_in",
 * "close_day"). Days are calendar days in the zone `now` is read in, so a clock change moves
 * nothing: 13:30 stays 13:30.
 */
export function upcomingReminders(reminders: readonly Reminder[], now: Date, opts: UpcomingOptions = {}): ScheduledReminder[] {
  const days = Math.max(1, Math.floor(opts.days ?? 7));
  const done = new Set(opts.doneToday ?? []);
  const out: ScheduledReminder[] = [];
  for (let d = 0; d < days; d++) {
    for (const r of reminders) {
      if (!r.enabled) continue;
      const clock = parseClock(r.time);
      if (!clock) continue;
      const at = new Date(now.getFullYear(), now.getMonth(), now.getDate() + d, clock.hour, clock.minute, 0, 0);
      if (d === 0) {
        if (at.getTime() <= now.getTime()) continue;
        if (done.has(r.slot ?? r.id)) continue;
      }
      out.push({ id: r.id, at, title: r.label, body: BODIES[r.id] });
    }
  }
  return out.sort((a, b) => a.at.getTime() - b.at.getTime());
}
