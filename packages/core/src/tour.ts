/**
 * A guided tour: a short series of steps, each pointing at one part of a page with a box of text
 * next to it. This module places the box and moves between steps; the steps' words and the drawing
 * are the app's.
 *
 * The placement rule is the one that matters: the box, and the Next and Skip buttons in it, must
 * always be inside the window, whatever the size of the window and wherever the target is. A box
 * placed only from the target's position ends up off screen for a target near an edge.
 */

export type TourPlacement = "below" | "above";

export interface TourStep {
  /** The name the target carries in the page (for example a data-tour attribute). */
  target: string;
  title: string;
  body: string;
  /** Where the box goes when there is room; it flips when there is not. */
  placement: TourPlacement;
}

export interface TourRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

export interface TourBox {
  top: number;
  left: number;
  width: number;
  /** Where it ended up, or "center" when there was no target to point at. */
  placement: TourPlacement | "center";
}

/** Space kept between the box and the window's edge, and between the box and its target. */
export const TOUR_MARGIN = 16;

/**
 * Where to draw the box for a target (its rectangle in window coordinates, or null when the page has
 * no such target). The box is as wide as asked or as the window allows. It goes on the preferred
 * side when it fits there, on the other side when only that fits, and in either case is pushed back
 * inside the window, so its buttons can always be reached. With no target it is centred.
 */
export function tourBoxPosition(
  target: TourRect | null,
  viewport: { width: number; height: number },
  box: { width: number; height: number },
  preferred: TourPlacement,
  margin = TOUR_MARGIN,
): TourBox {
  const width = Math.max(0, Math.min(box.width, viewport.width - 2 * margin));
  const clampTop = (t: number) => Math.max(margin, Math.min(viewport.height - box.height - margin, t));
  const clampLeft = (l: number) => Math.max(margin, Math.min(viewport.width - width - margin, l));
  if (!target) {
    return { top: clampTop((viewport.height - box.height) / 2), left: clampLeft((viewport.width - width) / 2), width, placement: "center" };
  }
  const belowTop = target.top + target.height + margin;
  const aboveTop = target.top - box.height - margin;
  const fitsBelow = belowTop + box.height + margin <= viewport.height;
  const fitsAbove = aboveTop >= margin;
  let placement: TourPlacement = preferred;
  if (preferred === "below" && !fitsBelow && fitsAbove) placement = "above";
  if (preferred === "above" && !fitsAbove && fitsBelow) placement = "below";
  const top = clampTop(placement === "below" ? belowTop : aboveTop);
  const left = clampLeft(target.left + target.width / 2 - width / 2);
  return { top, left, width, placement };
}

export type TourMove = "next" | "back" | "skip";

/** The step after a move: Next past the last step and Skip both end the tour; Back stops at the first. */
export function tourMove(index: number, count: number, move: TourMove): { index: number; done: boolean } {
  if (move === "skip" || count <= 0) return { index, done: true };
  if (move === "back") return { index: Math.max(0, index - 1), done: false };
  if (index >= count - 1) return { index, done: true };
  return { index: index + 1, done: false };
}
