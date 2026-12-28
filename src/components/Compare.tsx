"use client";
import { useState } from "react";
import { addDays, clock, freeSlots, label, openingDate, today, weekStart } from "@/lib/schedule";
import type { ClassSession } from "@/lib/types";
import { TimeGrid } from "./TimeGrid";

export function Compare({ people }: { people: { id: string; name: string; sessions: ClassSession[] | null }[] }) {
  const [picked, setPicked] = useState<string | null>(null);
  if (people.length < 2) return <p className="empty">Tick a friend to see your days side by side.</p>;

  const date = picked ?? openingDate(people.flatMap((p) => p.sessions ?? []), today());
  const monday = weekStart(date);
  const days = Array.from({ length: 7 }, (_, i) => addDays(monday, i));
  const inWeek = (p: (typeof people)[number]) => (p.sessions ?? []).filter((s) => weekStart(s.date) === monday);
  // An empty week usually means it wasn't imported, not that the person is free all week.
  const missing = people.filter((p) => !inWeek(p).length);
  const columns = people.map((p) => ({ key: p.id, head: p.name, sessions: (p.sessions ?? []).filter((s) => s.date === date) }));
  const free = missing.length ? [] : freeSlots(columns.flatMap((c) => c.sessions));

  return (
    <div className="schedule">
      <div className="bar">
        <h2>{label(date, { weekday: "long", day: "numeric", month: "long" })}</h2>
        <div className="nav">
          <button className="secondary" aria-label="Previous week" onClick={() => setPicked(addDays(date, -7))}>←</button>
          <button className="secondary" onClick={() => setPicked(today())}>Today</button>
          <button className="secondary" aria-label="Next week" onClick={() => setPicked(addDays(date, 7))}>→</button>
        </div>
      </div>
      <div className="strip" role="group" aria-label="Choose a day">
        {days.map((d) => (
          <button key={d} aria-pressed={d === date} onClick={() => setPicked(d)}>
            <span>{label(d, { weekday: "short" })}</span><strong>{label(d, { day: "numeric" })}</strong>
          </button>
        ))}
      </div>
      {missing.length ? (
        <p className="hint">
          No classes saved this week for {missing.map((p) => (p.id === people[0].id ? "you" : p.name)).join(", ")}, so shared free time can&apos;t be worked out.
        </p>
      ) : (
        <p className="freelist">
          <strong>Everyone&apos;s free:</strong> {free.length ? free.map((f) => `${clock(f.start)}–${clock(f.end)}`).join(", ") : "no shared gaps of 30 minutes or more"}
          <span className="hint"> (8 am to 8 pm)</span>
        </p>
      )}
      <TimeGrid label="Timetables side by side" columns={columns} free={free} />
    </div>
  );
}
