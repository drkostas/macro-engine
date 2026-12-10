/**
 * Day-close recompute — ported from soma close_yesterday.py::compute_actual_target.
 * (The close_yesterday(conn) DB orchestration stays in the sync layer.)
 */
import { pyRound } from "./deficit";
import { neatSteps } from "./macro-engine";

export const KCAL_PER_STEP_PER_KG = 0.000423;

/** Recompute (targetCalories, tdeeUsed) from day-end actuals — strips predicted
 *  run/gym kcal baked into the in-day target when those activities never happened.
 *
 *  `runSteps` are the steps the day's runs already count. They are taken out of the walking
 *  steps by the same rule as the in-day target (`computeStepCalories`), so a run is not burned
 *  twice. Without them every step counts as walking, as before. */
export function computeActualTarget(opts: {
  bmr: number;
  actualSteps: number;
  weightKg: number;
  actualRunCal: number;
  actualGymCal: number;
  deficitUsed: number;
  runSteps?: number;
}): { target: number; tdee: number } {
  const { bmr, actualSteps, weightKg, actualRunCal, actualGymCal, deficitUsed, runSteps = 0 } = opts;
  const actualStepCal = pyRound(neatSteps(actualSteps, runSteps) * KCAL_PER_STEP_PER_KG * weightKg);
  const actualTotalBurn = pyRound(bmr + actualStepCal + actualRunCal + actualGymCal);
  const newTarget = pyRound(actualTotalBurn - deficitUsed);
  return { target: newTarget, tdee: actualTotalBurn };
}
