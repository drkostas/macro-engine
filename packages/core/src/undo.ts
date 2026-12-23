/**
 * Undo for the quick actions of a food log (a meal removed, a slot skipped, a day closed): each
 * action leaves an entry that can be taken back for a short while.
 *
 * It is a stack rather than a single slot, so two meals removed in a row can both come back. The
 * state is a plain value, each change returns a new one, and the time is always passed in, so the
 * same rules run in any app and in tests without a clock. What an entry undoes (`action`) is the
 * caller's own description; this module only keeps, expires and hands it back.
 */

export interface UndoEntry<A> {
  id: number;
  /** What happened, as the person reads it ("Lunch removed"). */
  label: string;
  action: A;
  /** Epoch milliseconds after which it can no longer be taken back. */
  expiresAt: number;
}

export interface UndoStack<A> {
  /** Oldest first. */
  entries: UndoEntry<A>[];
  nextId: number;
}

/** How long an action can be taken back, in milliseconds. */
export const UNDO_WINDOW_MS = 8000;
/** At most this many actions wait to be taken back; the oldest goes first. */
export const UNDO_MAX = 5;

export function emptyUndo<A>(): UndoStack<A> {
  return { entries: [], nextId: 1 };
}

/** The entries that can still be taken back at `now`, newest first. */
export function liveUndo<A>(stack: UndoStack<A>, now: number): UndoEntry<A>[] {
  return stack.entries.filter((e) => e.expiresAt > now).reverse();
}

/** The stack without the entries that expired by `now`. */
export function pruneUndo<A>(stack: UndoStack<A>, now: number): UndoStack<A> {
  const entries = stack.entries.filter((e) => e.expiresAt > now);
  return entries.length === stack.entries.length ? stack : { ...stack, entries };
}

/** Record an action that can be taken back until `now + windowMs`. Expired and surplus entries drop off. */
export function pushUndo<A>(stack: UndoStack<A>, label: string, action: A, now: number, windowMs = UNDO_WINDOW_MS, max = UNDO_MAX): UndoStack<A> {
  const entry: UndoEntry<A> = { id: stack.nextId, label, action, expiresAt: now + windowMs };
  const entries = [...pruneUndo(stack, now).entries, entry].slice(-Math.max(1, max));
  return { entries, nextId: stack.nextId + 1 };
}

/**
 * Take an entry off the stack to undo it: the newest live one, or the one with this id. The entry
 * comes back with the new stack, or null when it has expired or was already taken, so the same
 * action can never be undone twice.
 */
export function takeUndo<A>(stack: UndoStack<A>, now: number, id?: number): { stack: UndoStack<A>; entry: UndoEntry<A> | null } {
  const live = liveUndo(stack, now);
  const entry = id === undefined ? (live[0] ?? null) : (live.find((e) => e.id === id) ?? null);
  const pruned = pruneUndo(stack, now);
  if (!entry) return { stack: pruned, entry: null };
  return { stack: { ...pruned, entries: pruned.entries.filter((e) => e.id !== entry.id) }, entry };
}

/** Forget an entry without undoing it (the person dismissed it). */
export function dismissUndo<A>(stack: UndoStack<A>, id: number): UndoStack<A> {
  const entries = stack.entries.filter((e) => e.id !== id);
  return entries.length === stack.entries.length ? stack : { ...stack, entries };
}

/** Milliseconds from `now` until the next live entry expires, for a timer; null when none is live. */
export function msUntilNextExpiry<A>(stack: UndoStack<A>, now: number): number | null {
  const live = stack.entries.filter((e) => e.expiresAt > now);
  if (live.length === 0) return null;
  return Math.min(...live.map((e) => e.expiresAt)) - now;
}
