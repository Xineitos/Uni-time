import type { ReactNode } from "react";
import { addDays, label, weekStart } from "@/lib/schedule";

/** The week's heading and arrows, for any view that shows a date. */
export function WeekBar({ date, today, onPick, children }: { date: string; today: string; onPick: (d: string) => void; children?: ReactNode }) {
  const monday = weekStart(date);
  return (
    <div className="bar">
      <p className="range">{label(monday, { day: "numeric", month: "short" })} – {label(addDays(monday, 6), { day: "numeric", month: "short", year: "numeric" })}</p>
      <div className="nav">
        <button className="secondary" aria-label="Previous week" onClick={() => onPick(addDays(date, -7))}>←</button>
        <button className="secondary" onClick={() => onPick(today)}>Today</button>
        <button className="secondary" aria-label="Next week" onClick={() => onPick(addDays(date, 7))}>→</button>
      </div>
      {children}
    </div>
  );
}

export function DayStrip({ date, today, onPick, count }: { date: string; today: string; onPick: (d: string) => void; count: (d: string) => number }) {
  const monday = weekStart(date);
  return (
    <div className="strip" role="group" aria-label="Choose a day">
      {Array.from({ length: 7 }, (_, i) => addDays(monday, i)).map((d) => (
        <button key={d} aria-pressed={d === date} aria-current={d === today ? "date" : undefined} onClick={() => onPick(d)}>
          <span>{label(d, { weekday: "short" })}</span>
          <strong>{label(d, { day: "numeric" })}</strong>
          <span className="dots" aria-hidden="true">{Array.from({ length: Math.min(count(d), 4) }, (_, i) => <i key={i} />)}</span>
          <span className="sr">{count(d)} classes</span>
        </button>
      ))}
    </div>
  );
}
