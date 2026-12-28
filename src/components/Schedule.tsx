"use client";
import { useState } from "react";
import { moduleColors } from "@/lib/colors";
import { useNow } from "@/lib/now";
import { addDays, label, openingDate, weekStart } from "@/lib/schedule";
import type { ClassSession } from "@/lib/types";
import { Agenda } from "./Agenda";
import { DayStrip, WeekBar } from "./DayPicker";
import { TimeGrid } from "./TimeGrid";

export function Schedule({ sessions, title }: { sessions: ClassSession[]; title?: string }) {
  const colorOf = moduleColors(sessions);
  const now = useNow();
  const [date, setDate] = useState(() => openingDate(sessions, now.date));
  const [view, setView] = useState<"day" | "week">("day");
  const on = (d: string) => sessions.filter((s) => s.date === d);
  const monday = weekStart(date);
  const days = Array.from({ length: 7 }, (_, i) => addDays(monday, i)).filter((d, i) => i < 5 || on(d).length);

  return (
    <section className="schedule">
      <div className={title ? "band schedule" : "schedule"}>
        {title && <h1>{title}</h1>}
        <WeekBar date={date} today={now.date} onPick={setDate}>
          <div className="toggle" role="group" aria-label="View">
            <button aria-pressed={view === "day"} onClick={() => setView("day")}>Day</button>
            <button aria-pressed={view === "week"} onClick={() => setView("week")}>Week</button>
          </div>
        </WeekBar>
        {view === "day" && <DayStrip date={date} today={now.date} onPick={setDate} count={(d) => on(d).length} />}
      </div>
      {view === "day" ? (
        <>
          <h2>{label(date, { weekday: "long", day: "numeric", month: "long" })}</h2>
          <Agenda sessions={on(date)} now={now} colorOf={colorOf} />
        </>
      ) : (
        <>
          <p className="key"><span data-mode="in-person">In person</span><span data-mode="online">Online</span></p>
          <TimeGrid
            label="Week timetable"
            now={now}
            columns={days.map((d) => ({
              key: d,
              date: d,
              colorOf,
              sessions: on(d),
              head: (
                <button className="dayhead" aria-current={d === now.date ? "date" : undefined} onClick={() => { setDate(d); setView("day"); }}>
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
