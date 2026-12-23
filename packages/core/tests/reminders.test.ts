import { describe, expect, it } from "vitest";
import { DEFAULT_REMINDERS, applyReminderChanges, clockText, mergeReminders, parseClock, upcomingReminders } from "../src/reminders";

describe("parseClock", () => {
  it("reads HH:MM and H:MM in 24 hours", () => {
    expect(parseClock("07:05")).toEqual({ hour: 7, minute: 5 });
    expect(parseClock("7:05")).toEqual({ hour: 7, minute: 5 });
    expect(parseClock("23:59")).toEqual({ hour: 23, minute: 59 });
    expect(clockText(7, 5)).toBe("07:05");
  });

  it("refuses what is not a time of day", () => {
    for (const bad of ["24:00", "12:60", "1230", "12:3", "noon", "", null, 1230]) expect(parseClock(bad)).toBeNull();
  });
});

describe("mergeReminders", () => {
  it("is every reminder in the day's order, all off, when nothing was saved", () => {
    const list = mergeReminders(null);
    expect(list.map((r) => r.id)).toEqual(["weigh_in", "breakfast", "lunch", "dinner", "pre_sleep", "close_day"]);
    expect(list.every((r) => !r.enabled)).toBe(true);
  });

  it("takes the saved time and switch, and ignores an unknown id or a bad time", () => {
    const list = mergeReminders([
      { id: "lunch", time: "12:45", enabled: true },
      { id: "dinner", time: "25:00", enabled: "yes" },
      { id: "snack", time: "16:00", enabled: true },
    ]);
    expect(list.find((r) => r.id === "lunch")).toMatchObject({ time: "12:45", enabled: true, slot: "lunch" });
    expect(list.find((r) => r.id === "dinner")).toMatchObject({ time: "19:30", enabled: false });
    expect(list).toHaveLength(DEFAULT_REMINDERS.length);
  });
});

describe("applyReminderChanges", () => {
  it("applies valid changes on top of what was saved", () => {
    const r = applyReminderChanges([{ id: "lunch", time: "12:45", enabled: true }], [{ id: "dinner", enabled: true }, { id: "lunch", time: "13:15" }]);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.reminders.find((x) => x.id === "lunch")).toMatchObject({ time: "13:15", enabled: true });
      expect(r.reminders.find((x) => x.id === "dinner")).toMatchObject({ enabled: true });
    }
  });

  it("refuses an unknown id, a bad time or a switch that is not a boolean", () => {
    expect(applyReminderChanges(null, [{ id: "snack", enabled: true }])).toMatchObject({ ok: false });
    expect(applyReminderChanges(null, [{ id: "lunch", time: "1pm" }])).toMatchObject({ ok: false });
    expect(applyReminderChanges(null, [{ id: "lunch", enabled: "on" }])).toMatchObject({ ok: false });
    expect(applyReminderChanges(null, "lunch")).toMatchObject({ ok: false });
  });
});

describe("upcomingReminders", () => {
  const on = mergeReminders([
    { id: "lunch", time: "13:30", enabled: true },
    { id: "close_day", time: "22:30", enabled: true },
  ]);

  it("schedules each enabled reminder once a day, in time order, from the next one after now", () => {
    const now = new Date(2026, 11, 11, 14, 0); // local 14:00, lunch is past
    const out = upcomingReminders(on, now, { days: 2 });
    expect(out.map((r) => [r.id, r.at.getDate(), r.at.getHours(), r.at.getMinutes()])).toEqual([
      ["close_day", 11, 22, 30],
      ["lunch", 12, 13, 30],
      ["close_day", 12, 22, 30],
    ]);
    expect(out[0]).toMatchObject({ title: "Close the day" });
  });

  it("leaves out today's reminder for a slot already logged, and keeps tomorrow's", () => {
    const now = new Date(2026, 11, 11, 9, 0);
    const out = upcomingReminders(on, now, { days: 2, doneToday: ["lunch"] });
    expect(out.filter((r) => r.id === "lunch").map((r) => r.at.getDate())).toEqual([12]);
  });

  it("names the other reminders by their id when they are done", () => {
    const now = new Date(2026, 11, 11, 9, 0);
    const out = upcomingReminders(on, now, { days: 1, doneToday: ["close_day"] });
    expect(out.map((r) => r.id)).toEqual(["lunch"]);
  });

  it("schedules nothing when every reminder is off", () => {
    expect(upcomingReminders(mergeReminders([]), new Date(2026, 11, 11, 9, 0))).toEqual([]);
  });

  it("keeps the wall-clock time across the month's end", () => {
    const now = new Date(2026, 11, 31, 23, 0);
    const out = upcomingReminders(on, now, { days: 2 });
    expect(out[0].at.getFullYear()).toBe(2027);
    expect([out[0].at.getMonth(), out[0].at.getDate(), out[0].at.getHours(), out[0].at.getMinutes()]).toEqual([0, 1, 13, 30]);
  });
});
