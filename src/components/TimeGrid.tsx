import type { CSSProperties, ReactNode } from "react";
import { minutes, withLanes, type Slot } from "@/lib/schedule";
import type { ClassSession } from "@/lib/types";

export const place = (s: ClassSession) =>
  s.mode === "online" ? "Online" : [s.mode === "in-person" ? "In person" : "Format not set", s.room].filter(Boolean).join(", ");

interface Column { key: string; head: ReactNode; sessions: ClassSession[] }

export function TimeGrid({ label, columns, free = [] }: { label: string; columns: Column[]; free?: Slot[] }) {
  const all = columns.flatMap((c) => c.sessions);
  const first = Math.floor(Math.min(8 * 60, ...all.map((s) => minutes(s.start))) / 60);
  const last = Math.ceil(Math.max(17 * 60, ...all.map((s) => minutes(s.end)), ...free.map((f) => f.end)) / 60);
  const hours = Array.from({ length: last - first }, (_, i) => first + i);
  const span = (start: number, end: number) => ({
    top: `calc(var(--hour) * ${(start - first * 60) / 60})`,
    height: `calc(var(--hour) * ${(end - start) / 60} - 2px)`,
  });
  return (
    <div className="scroll" tabIndex={0} role="region" aria-label={label}>
      <div className="grid" style={{ "--days": columns.length, "--hours": hours.length } as CSSProperties}>
        <div className="corner" />
        {columns.map((c) => <div key={c.key} className="head">{c.head}</div>)}
        <div className="hours">{hours.map((h) => <span key={h}>{String(h).padStart(2, "0")}:00</span>)}</div>
        {columns.map((c) => (
          <div key={c.key} className="col">
            {free.map((f) => <div key={f.start} className="free" style={span(f.start, f.end)} />)}
            {withLanes(c.sessions).map(({ session: s, lane, lanes }) => (
              <article
                key={s.id}
                data-mode={s.mode}
                title={`${s.start}–${s.end} ${s.code} ${s.title}, ${place(s)}`}
                style={{ ...span(minutes(s.start), minutes(s.end)), left: `${(lane / lanes) * 100}%`, width: `calc(${100 / lanes}% - 3px)` }}
              >
                <strong>{s.code || s.title}</strong>
                <span>{s.mode === "online" ? "Online" : s.room || "No room"}</span>
                <span>{s.start}–{s.end}</span>
              </article>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
