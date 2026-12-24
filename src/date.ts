import { daysBetween } from "./engine/daily";

// Puzzle dates are YYYY-MM-DD strings in Oslo time. The clock is always passed in.

/** Puzzle number 1 in both modes. Never change it after release. */
export const EPOCH = "2026-12-01";

const HOUR_MS = 3_600_000;

const osloFormat = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Europe/Oslo",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** The calendar date in Oslo at a moment in time, whatever zone the device is in. */
export function osloDate(moment: Date): string {
  const parts = osloFormat.formatToParts(moment);
  const part = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}`;
}

export function addDays(date: string, days: number): string {
  const moment = new Date(`${date}T00:00:00Z`);
  moment.setUTCDate(moment.getUTCDate() + days);
  return moment.toISOString().slice(0, 10);
}

const longFormat = new Intl.DateTimeFormat("en-GB", { dateStyle: "long", timeZone: "UTC" });
const monthFormat = new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });

/** 2026-12-24 as "24 December 2026". */
export function longDate(date: string): string {
  return longFormat.format(new Date(`${date}T00:00:00Z`));
}

/** 2026-12 as "December 2026". */
export function monthName(month: string): string {
  return monthFormat.format(new Date(`${month}-01T00:00:00Z`));
}

export function puzzleNumber(date: string): number {
  return daysBetween(EPOCH, date) + 1;
}

/** True for real dates from EPOCH to today, so it can check a date from the address bar. */
export function isPlayable(date: string, today: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  if (Number.isNaN(Date.parse(`${date}T00:00:00Z`)) || addDays(date, 0) !== date) return false;
  return date >= EPOCH && date <= today;
}

/** Milliseconds until the next midnight in Oslo. */
export function msToNextPuzzle(now: Date): number {
  const tomorrow = addDays(osloDate(now), 1);
  const utcMidnight = Date.parse(`${tomorrow}T00:00:00Z`);
  // Oslo is two hours ahead of UTC in summer and one hour ahead in winter.
  const summer = utcMidnight - 2 * HOUR_MS;
  const midnight = osloDate(new Date(summer)) === tomorrow ? summer : utcMidnight - HOUR_MS;
  return midnight - now.getTime();
}
