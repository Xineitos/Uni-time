import { mergeSessions } from "./parse";
import type { ClassSession } from "./types";

// Dates are plain YYYY-MM-DD strings; UTC arithmetic keeps them free of timezone shifts.
const parse = (d: string) => new Date(`${d}T00:00:00Z`);
const format = (d: Date) => d.toISOString().slice(0, 10);

export function addDays(date: string, days: number) {
  const d = parse(date);
  d.setUTCDate(d.getUTCDate() + days);
  return format(d);
}

/** A point in time on campus: the date, and minutes since midnight. */
export interface Moment { date: string; minute: number }

// Class times are Jamaican times, so "now" has to be too, even on a device set to another timezone.
const campus = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/Jamaica", hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit",
});

export function campusTime(at = new Date()): Moment {
  const part = Object.fromEntries(campus.formatToParts(at).map((p) => [p.type, p.value]));
  return { date: `${part.year}-${part.month}-${part.day}`, minute: Number(part.hour) * 60 + Number(part.minute) };
}

export const today = () => campusTime().date;

/** Monday of the week containing `date`. */
export function weekStart(date: string) {
  return addDays(date, -((parse(date).getUTCDay() + 6) % 7));
}

export function label(date: string, options: Intl.DateTimeFormatOptions) {
  return parse(date).toLocaleDateString("en-GB", { ...options, timeZone: "UTC" });
}

export const minutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));

/** Today if it has classes this week, otherwise the next class day, otherwise the last one. */
export function openingDate(sessions: ClassSession[], now: string) {
  const dates = [...new Set(sessions.map((s) => s.date))].sort();
  if (!dates.length || dates.some((d) => weekStart(d) === weekStart(now))) return now;
  return dates.find((d) => d >= now) ?? weekStart(dates[dates.length - 1]);
}

/** Copies each class forward every 7 days, up to and including `until`. */
export function repeatWeekly(sessions: ClassSession[], until: string) {
  const copies: ClassSession[] = [];
  for (const s of sessions) {
    if (!s.date) continue;
    for (let d = addDays(s.date, 7); d <= until; d = addDays(d, 7)) copies.push({ ...s, date: d });
  }
  return mergeSessions(sessions, copies);
}

/** Places overlapping classes side by side. */
export function withLanes(sessions: ClassSession[]) {
  const sorted = [...sessions].sort((a, b) => a.start.localeCompare(b.start) || a.end.localeCompare(b.end));
  const placed: { session: ClassSession; lane: number; lanes: number }[] = [];
  let group: typeof placed = [];
  let ends: string[] = [];
  for (const session of sorted) {
    if (ends.length && ends.every((e) => e <= session.start)) {
      group = [];
      ends = [];
    }
    let lane = ends.findIndex((e) => e <= session.start);
    if (lane < 0) lane = ends.length;
    ends[lane] = session.end;
    const item = { session, lane, lanes: 1 };
    group.push(item);
    placed.push(item);
    for (const g of group) g.lanes = ends.length;
  }
  return placed;
}

export function problemsWith(s: ClassSession) {
  const p: string[] = [];
  if (!/^\d{4}-\d\d-\d\d$/.test(s.date)) p.push("Add the date");
  if (!s.start || !s.end) p.push("Add the start and end time");
  else if (s.end <= s.start) p.push("End time must be after the start");
  if (!s.code && !s.title) p.push("Add the module");
  return p;
}

export interface Slot { start: number; end: number }

/** Gaps, in minutes since midnight, when none of the given classes are on. */
export function freeSlots(sessions: ClassSession[], from = 8 * 60, to = 20 * 60, shortest = 30): Slot[] {
  const busy = sessions.map((s) => ({ start: minutes(s.start), end: minutes(s.end) })).sort((a, b) => a.start - b.start);
  const free: Slot[] = [];
  let at = from;
  for (const b of [...busy, { start: to, end: to }]) {
    const end = Math.min(b.start, to);
    if (end - at >= shortest) free.push({ start: at, end });
    at = Math.max(at, b.end);
  }
  return free;
}

export const clock = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
