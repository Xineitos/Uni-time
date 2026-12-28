import { addDays, label, minutes, weekStart, type Moment } from "./schedule";
import type { ClassSession } from "./types";

/** What someone is doing at a given moment, going by their saved classes. */
export type Status =
  /** In a class: minutes since it started, minutes left, and any later class today. */
  | { kind: "class"; session: ClassSession; since: number; left: number; next: ClassSession | null }
  /** Between classes, or before the first one today. */
  | { kind: "free"; next: ClassSession; wait: number }
  /** Today's classes are over. */
  | { kind: "done"; next: ClassSession | null }
  /** Has classes this week, but not today. */
  | { kind: "off"; next: ClassSession | null }
  /** Nothing saved this week. That may mean it wasn't imported, so never call it free. */
  | { kind: "unknown"; next: ClassSession | null };

export function statusAt(sessions: ClassSession[] | null, now: Moment): Status {
  const sorted = [...(sessions ?? [])].sort((a, b) => a.date.localeCompare(b.date) || a.start.localeCompare(b.start));
  const today = sorted.filter((s) => s.date === now.date);
  const later = today.find((s) => minutes(s.start) > now.minute) ?? null;

  // If two classes clash, go by the one that keeps them longest.
  const session = today
    .filter((s) => minutes(s.start) <= now.minute && now.minute < minutes(s.end))
    .sort((a, b) => b.end.localeCompare(a.end))[0];
  if (session) return { kind: "class", session, since: now.minute - minutes(session.start), left: minutes(session.end) - now.minute, next: later };
  if (later) return { kind: "free", next: later, wait: minutes(later.start) - now.minute };

  const next = sorted.find((s) => s.date > now.date) ?? null;
  if (today.length) return { kind: "done", next };
  const week = weekStart(now.date);
  return { kind: sorted.some((s) => weekStart(s.date) === week) ? "off" : "unknown", next };
}

/** "45 min", "1 hr", "1 hr 20 min" */
export function duration(m: number) {
  const hours = Math.floor(m / 60);
  return [hours && `${hours} hr`, (m % 60 || !hours) && `${m % 60} min`].filter(Boolean).join(" ");
}

/** "today", "tomorrow" or "Mon 11 Jan" */
export function dayName(date: string, today: string) {
  if (date === today) return "today";
  if (date === addDays(today, 1)) return "tomorrow";
  return label(date, { weekday: "short", day: "numeric", month: "short" }).replace(",", "");
}

/** Those in class first, soonest out at the top; then free, those with longest left at the top. */
export function groupByStatus<T extends { sessions: ClassSession[] | null }>(people: T[], now: Moment) {
  const all = people.map((person) => ({ person, status: statusAt(person.sessions, now) }));
  const wait = (s: Status) => (s.kind === "free" ? s.wait : Infinity);
  return {
    inClass: all.filter((p) => p.status.kind === "class").sort((a, b) => (a.status as { left: number }).left - (b.status as { left: number }).left),
    free: all.filter((p) => ["free", "done", "off"].includes(p.status.kind)).sort((a, b) => (wait(a.status) === wait(b.status) ? 0 : wait(b.status) - wait(a.status))),
    unknown: all.filter((p) => p.status.kind === "unknown"),
  };
}
