import type { CSSProperties } from "react";
import { minutes, type Moment } from "@/lib/schedule";
import type { ClassSession } from "@/lib/types";
import { nameOf } from "./Status";
import { place } from "./TimeGrid";

/** One day's classes in order, marking what is over and what is on. */
export function Agenda({ sessions, now, colorOf }: { sessions: ClassSession[]; now: Moment; colorOf: (s: ClassSession) => CSSProperties }) {
  const sorted = [...sessions].sort((a, b) => a.start.localeCompare(b.start));
  const phase = (s: ClassSession) => {
    if (s.date !== now.date) return s.date < now.date ? "past" : "later";
    return minutes(s.end) <= now.minute ? "past" : minutes(s.start) <= now.minute ? "on" : "later";
  };
  if (!sorted.length) return <p className="empty">No classes this day.</p>;
  return (
    <ol className="agenda">
      {sorted.map((s) => (
        <li key={s.id} style={colorOf(s)} data-mode={s.mode} data-phase={phase(s)}>
          <div className="time"><strong>{s.start}</strong><span>{s.end}</span></div>
          <div>
            <h3>{nameOf(s)}</h3>
            <p className="place">{place(s)}{phase(s) === "on" && <b className="tag live">Now</b>}{s.date === now.date && phase(s) === "past" && <span className="sr"> (finished)</span>}</p>
            <p className="meta">{[s.title && s.code, s.activity, s.lecturer].filter(Boolean).join(" · ")}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}
