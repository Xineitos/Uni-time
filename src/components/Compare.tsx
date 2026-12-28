"use client";
import { useState } from "react";
import type { Friend } from "@/lib/cloud";
import { personColor } from "@/lib/colors";
import { useNow } from "@/lib/now";
import { clock, freeSlots, label, openingDate, weekStart } from "@/lib/schedule";
import { duration } from "@/lib/status";
import type { ClassSession } from "@/lib/types";
import { DayStrip, WeekBar } from "./DayPicker";
import { Avatar } from "./Status";
import { TimeGrid } from "./TimeGrid";

export function Compare({ uid, mine, friends, only }: { uid: string; mine: ClassSession[]; friends: Friend[]; only?: string }) {
  const now = useNow();
  const [chosen, setChosen] = useState<string[]>(() => (only ? [only] : friends.slice(0, 4).map((f) => f.id)));
  const people = [{ id: uid, name: "You", sessions: mine as ClassSession[] | null }, ...friends.filter((f) => chosen.includes(f.id))];
  const [picked, setPicked] = useState<string | null>(null);
  const date = picked ?? openingDate(people.flatMap((p) => p.sessions ?? []), now.date);
  const monday = weekStart(date);
  const short = (name: string) => { const first = name.split(" ")[0]; return friends.filter((f) => f.name.split(" ")[0] === first).length > 1 ? name : first; };

  // An empty week usually means it wasn't imported, not that the person is free all week, so leave them out.
  const known = people.filter((p) => p.sessions?.some((s) => weekStart(s.date) === monday));
  const missing = people.filter((p) => !known.includes(p)).map((p) => (p.id === uid ? "you" : p.name));
  const on = (d: string) => known.flatMap((p) => p.sessions!.filter((s) => s.date === d));
  const from = date === now.date ? Math.max(8 * 60, now.minute) : 8 * 60;
  const free = known.length > 1 && date >= now.date ? freeSlots(on(date), from) : [];

  return (
    <div className="schedule">
      <fieldset className="chips">
        <legend>Who&apos;s meeting up?</legend>
        {friends.map((f) => (
          <label key={f.id}>
            <input type="checkbox" checked={chosen.includes(f.id)} onChange={(e) => setChosen(e.target.checked ? [...chosen, f.id] : chosen.filter((c) => c !== f.id))} />
            <Avatar id={f.id} name={f.name} />{short(f.name)}
          </label>
        ))}
      </fieldset>
      {people.length < 2 ? <p className="empty">Choose at least one friend.</p> : (
        <>
          <WeekBar date={date} today={now.date} onPick={setPicked} />
          <DayStrip date={date} today={now.date} onPick={setPicked} count={(d) => on(d).length} />
          <section className="slots">
            <h2>{label(date, { weekday: "long", day: "numeric", month: "long" })}</h2>
            {known.length < 2 ? <p className="empty">Not enough classes saved this week to compare.</p>
              : date < now.date ? <p className="empty">This day has passed.</p>
              : free.length ? (
                <>
                  <p>Everyone&apos;s free, between 08:00 and 20:00:</p>
                  <ul>{free.map((f) => <li key={f.start}><strong>{clock(f.start)}–{clock(f.end)}</strong><span>{duration(f.end - f.start)}</span></li>)}</ul>
                </>
              ) : <p className="empty">No shared gaps of 30 minutes or more{date === now.date ? " left today" : ""}.</p>}
            {missing.length > 0 && known.length > 1 && <p className="hint">Doesn&apos;t include {missing.join(", ")}: no classes saved this week.</p>}
          </section>
          {known.length > 0 && (
            <TimeGrid
              label="Timetables side by side"
              now={now}
              free={free}
              columns={known.map((p) => ({ key: p.id, date, head: short(p.name), colorOf: () => personColor(p.id), sessions: p.sessions!.filter((s) => s.date === date) }))}
            />
          )}
        </>
      )}
    </div>
  );
}
