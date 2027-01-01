/**
 * The day of a database date as YYYY-MM-DD. postgres.js gives a date column as a Date at midnight UTC,
 * and the HTTPS gateway gives the same column as text, with or without a time behind it.
 */
export function isoDay(v: string | Date): string {
  return v instanceof Date ? v.toISOString().slice(0, 10) : String(v).slice(0, 10);
}
