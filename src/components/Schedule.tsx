"use client";
import { useState } from "react";
import { addDays, label, openingDate, today, weekStart } from "@/lib/schedule";
import type { ClassSession } from "@/lib/types";
import { place, TimeGrid } from "./TimeGrid";

export function Schedule({ sessions }: { sessions: ClassSession[] }) {
  const now = today();
  const [date, setDate] = useState(() => openingDate(sessions, now));
  const [view, setView] = useState<"day" | "week">("day");

  const monday = weekStart(date);
  const all = Array.from({ length: 7 }, (_, i) => addDays(monday, i));
  const on = (d: string) => sessions.filter((s) => s.date === d);
  const days = all.filter((d, i) => i < 5 || on(d).length);
  const today_ = on(date).sort((a, b) => a.start.localeCompare(b.start));

  return (
    <section className="schedule">
      <div className="bar">
        <h1>{label(monday, { day: "numeric", month: "short" })} – {label(addDays(monday, 6), { day: "numeric", month: "short", year: "numeric" })}</h1>
        <div className="nav">
          <button className="secondary" aria-label="Previous week" onClick={() => setDate(addDays(date, -7))}>←</button>
          <button className="secondary" onClick={() => setDate(now)}>Today</button>
          <button className="secondary" aria-label="Next week" onClick={() => setDate(addDays(date, 7))}>→</button>
        </div>
        <div className="toggle" role="group" aria-label="View">
          <button aria-pressed={view === "day"} onClick={() => setView("day")}>Day</button>
          <button aria-pressed={view === "week"} onClick={() => setView("week")}>Week</button>
        </div>
      </div>

      {view === "day" ? (
        <>
          <div className="strip" role="group" aria-label="Choose a day">
            {all.map((d) => (
              <button key={d} aria-pressed={d === date} aria-current={d === now ? "date" : undefined} onClick={() => setDate(d)}>
                <span>{label(d, { weekday: "short" })}</span>
                <strong>{label(d, { day: "numeric" })}</strong>
                <small>{on(d).length || "–"}<span className="sr"> classes</span></small>
              </button>
            ))}
          </div>
          <h2>{label(date, { weekday: "long", day: "numeric", month: "long" })}</h2>
          {today_.length ? (
            <ol className="agenda">
              {today_.map((s) => (
                <li key={s.id} data-mode={s.mode}>
                  <div className="time"><strong>{s.start}</strong><span>{s.end}</span></div>
                  <div>
                    <h3>{s.title || s.code}</h3>
                    <p className="place">{place(s)}</p>
                    <p className="meta">{[s.title && s.code, s.activity, s.lecturer].filter(Boolean).join(" · ")}</p>
                  </div>
                </li>
              ))}
            </ol>
          ) : <p className="empty">No classes this day.</p>}
        </>
      ) : (
        <>
          <p className="key"><span data-mode="in-person">In person</span><span data-mode="online">Online</span></p>
          <TimeGrid
            label="Week timetable"
            columns={days.map((d) => ({
              key: d,
              sessions: on(d),
              head: (
                <button className="dayhead" aria-current={d === now ? "date" : undefined} onClick={() => { setDate(d); setView("day"); }}>
                  {label(d, { weekday: "short", day: "numeric" })}
                </button>
              ),
            }))}
          />
        </>
      )}
    </section>
  );
}
