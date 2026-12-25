/**
 * Which weigh-ins are the person, and which are a typing mistake.
 *
 * ⛔ THE TEST IS PLAUSIBILITY, NEVER PROVENANCE. A weigh-in that was typed in by hand is a real
 * measurement like any other. It is suspect only when the number cannot be this person.
 *
 * ## Where the threshold comes from
 *
 * It was measured on several years of weigh-ins typed in by hand. The median distance from the
 * weigh-ins of the two weeks before and after was about a third of a kilogram, and none was much
 * more than 2 kg away. Two weigh-ins one to three days apart, which is the fastest real change,
 * differed by less than 2.5 kg. So 3 kg leaves room above every real one, and it still catches the
 * mistakes that matter: two digits in the wrong order (81.5 as 18.5), a wrong digit (81.5 as 91.5),
 * pounds entered as kilograms (180), and a missing decimal point (815).
 *
 * The bounds in `weight-reading.ts` are a different job. They refuse 8 kg and 300 kg at the door,
 * which is a reading that cannot be any human. This refuses a reading that cannot be THIS person, and
 * it needs their history to say so, which is why it lives here and runs later.
 */

/** One weigh-in, as the trend reads it. */
export interface WeighIn {
  date: string;
  weightKg: number;
  /** Carried through when the caller needs it. The detector judges the weight only. */
  bodyFatPct?: number | null;
}

/** A weigh-in the detector rejected, with what it expected instead. */
export interface Discarded extends WeighIn {
  localMedianKg: number;
  offByKg: number;
}

/**
 * How far from its neighbours a weigh-in may sit before it is a typing mistake.
 *
 * 3 kg, against a measured maximum of a little over 2. Widening this admits typos; narrowing it starts
 * discarding real weigh-ins, and discarding a real one is worse, because the trend then reads a
 * change that did not happen.
 */
export const OUTLIER_KG = 3.0;

/** A fortnight either side. Long enough to hold several weigh-ins, short enough to track a cut. */
export const LOCAL_WINDOW_DAYS = 14;

function median(xs: number[]): number {
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

const DAY_MS = 86_400_000;

/**
 * The median of the OTHER weigh-ins near this one, or null when it has no neighbours.
 *
 * It excludes the weigh-in itself on purpose. Including it drags the median towards the very value
 * being judged, so a lone bad reading partly excuses itself.
 */
export function localMedian(
  rows: readonly WeighIn[],
  index: number,
  windowDays = LOCAL_WINDOW_DAYS,
): number | null {
  const at = Date.parse(rows[index].date);
  if (!Number.isFinite(at)) return null;
  const near: number[] = [];
  for (let i = 0; i < rows.length; i++) {
    if (i === index) continue;
    const t = Date.parse(rows[i].date);
    if (!Number.isFinite(t)) continue;
    if (Math.abs(t - at) <= windowDays * DAY_MS) near.push(rows[i].weightKg);
  }
  return near.length ? median(near) : null;
}

/**
 * Split weigh-ins into the ones to trust and the ones to discard.
 *
 * A weigh-in with no neighbours is KEPT. There is nothing to judge it against, and throwing away the
 * only reading in a fortnight because it stands alone would quietly empty a sparse stretch of the
 * history.
 */
export function flagOutliers(
  rows: readonly WeighIn[],
  thresholdKg = OUTLIER_KG,
  windowDays = LOCAL_WINDOW_DAYS,
): { kept: WeighIn[]; discarded: Discarded[] } {
  const kept: WeighIn[] = [];
  const discarded: Discarded[] = [];
  for (let i = 0; i < rows.length; i++) {
    const med = localMedian(rows, i, windowDays);
    const offBy = med === null ? 0 : Math.abs(rows[i].weightKg - med);
    if (med !== null && offBy > thresholdKg) {
      discarded.push({ ...rows[i], localMedianKg: med, offByKg: Math.round(offBy * 100) / 100 });
    } else {
      kept.push(rows[i]);
    }
  }
  return { kept, discarded };
}
