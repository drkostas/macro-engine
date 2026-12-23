import { describe, expect, it } from "vitest";
import { UNDO_MAX, UNDO_WINDOW_MS, dismissUndo, emptyUndo, liveUndo, msUntilNextExpiry, pruneUndo, pushUndo, takeUndo } from "../src/undo";

type A = { kind: string; id: number };

describe("undo stack", () => {
  it("hands back the newest action first, once", () => {
    let s = emptyUndo<A>();
    s = pushUndo(s, "Lunch removed", { kind: "meal", id: 1 }, 1000);
    s = pushUndo(s, "Dinner removed", { kind: "meal", id: 2 }, 2000);
    const first = takeUndo(s, 3000);
    expect(first.entry?.label).toBe("Dinner removed");
    const second = takeUndo(first.stack, 3000);
    expect(second.entry?.label).toBe("Lunch removed");
    expect(takeUndo(second.stack, 3000).entry).toBeNull();
  });

  it(`lets an action be taken back for ${UNDO_WINDOW_MS} ms and not after`, () => {
    const s = pushUndo(emptyUndo<A>(), "Day closed", { kind: "close", id: 0 }, 0);
    expect(takeUndo(s, UNDO_WINDOW_MS - 1).entry).not.toBeNull();
    const late = takeUndo(s, UNDO_WINDOW_MS);
    expect(late.entry).toBeNull();
    expect(late.stack.entries).toHaveLength(0);
  });

  it("takes a given entry by id, and never the same one twice", () => {
    let s = emptyUndo<A>();
    s = pushUndo(s, "a", { kind: "meal", id: 1 }, 0);
    s = pushUndo(s, "b", { kind: "meal", id: 2 }, 0);
    const firstId = s.entries[0].id;
    const t = takeUndo(s, 10, firstId);
    expect(t.entry?.label).toBe("a");
    expect(takeUndo(t.stack, 10, firstId).entry).toBeNull();
    expect(liveUndo(t.stack, 10).map((e) => e.label)).toEqual(["b"]);
  });

  it(`keeps at most ${UNDO_MAX}, dropping the oldest`, () => {
    let s = emptyUndo<A>();
    for (let i = 0; i < UNDO_MAX + 2; i++) s = pushUndo(s, `m${i}`, { kind: "meal", id: i }, i);
    expect(s.entries).toHaveLength(UNDO_MAX);
    expect(s.entries[0].label).toBe("m2");
  });

  it("forgets a dismissed entry, prunes expired ones, and says when the next one expires", () => {
    let s = emptyUndo<A>();
    s = pushUndo(s, "a", { kind: "meal", id: 1 }, 0, 1000);
    s = pushUndo(s, "b", { kind: "meal", id: 2 }, 500, 1000);
    expect(msUntilNextExpiry(s, 200)).toBe(800);
    expect(pruneUndo(s, 1200).entries.map((e) => e.label)).toEqual(["b"]);
    expect(msUntilNextExpiry(s, 2000)).toBeNull();
    s = dismissUndo(s, s.entries[1].id);
    expect(s.entries.map((e) => e.label)).toEqual(["a"]);
  });
});
