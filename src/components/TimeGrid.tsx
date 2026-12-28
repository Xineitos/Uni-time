"use client";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { label as dateLabel, minutes, withLanes, type Moment, type Slot } from "@/lib/schedule";
import type { ClassSession } from "@/lib/types";

export const place = (s: ClassSession) =>
  s.mode === "online" ? "Online" : [s.mode === "in-person" ? "In person" : "Format not set", s.room].filter(Boolean).join(", ");

interface Column { key: string; date: string; head: ReactNode; sessions: ClassSession[]; colorOf: (s: ClassSession) => CSSProperties }

export function TimeGrid({ label, columns, now, free = [] }: { label: string; columns: Column[]; now: Moment; free?: Slot[] }) {
  const [open, setOpen] = useState<ClassSession | null>(null);
  const all = columns.flatMap((c) => c.sessions);
  const first = Math.floor(Math.min(8 * 60, ...all.map((s) => minutes(s.start))) / 60);
  const last = Math.ceil(Math.max(17 * 60, ...all.map((s) => minutes(s.end)), ...free.map((f) => f.end)) / 60);
  const hours = Array.from({ length: last - first }, (_, i) => first + i);
  const at = (m: number) => `calc(var(--hour) * ${(m - first * 60) / 60})`;
  const span = (start: number, end: number) => ({ top: at(start), height: `calc(var(--hour) * ${(end - start) / 60} - 2px)` });
  const nowShows = now.minute >= first * 60 && now.minute < last * 60;
  return (
    <>
      <div className="scroll" tabIndex={0} role="region" aria-label={label}>
        <div className="grid" style={{ "--days": columns.length, "--hours": hours.length } as CSSProperties}>
          <div className="corner" />
          {columns.map((c) => <div key={c.key} className="head">{c.head}</div>)}
          <div className="hours">{hours.map((h) => <span key={h}>{String(h).padStart(2, "0")}:00</span>)}</div>
          {columns.map((c) => (
            <div key={c.key} className="col">
              {free.map((f) => <div key={f.start} className="free" style={span(f.start, f.end)} />)}
              {c.date === now.date && nowShows && <div className="nowline" style={{ top: at(now.minute) }} />}
              {withLanes(c.sessions).map(({ session: s, lane, lanes }) => (
                <button
                  key={s.id}
                  className="block"
                  data-mode={s.mode}
                  data-on={s.date === now.date && minutes(s.start) <= now.minute && now.minute < minutes(s.end)}
                  aria-label={`${s.start} to ${s.end}, ${s.code} ${s.title}, ${place(s)}`}
                  onClick={() => setOpen(s)}
                  style={{ ...c.colorOf(s), ...span(minutes(s.start), minutes(s.end)), left: `${(lane / lanes) * 100}%`, width: `calc(${100 / lanes}% - 3px)` }}
                >
                  <strong>{s.code || s.title}</strong>
                  <span>{s.mode === "online" ? "Online" : s.room || "No room"}</span>
                  <span>{s.start}–{s.end}</span>
                </button>
              ))}
            </div>
          ))}
        </div>
      </div>
      {open && <Details session={open} onClose={() => setOpen(null)} />}
    </>
  );
}

function Details({ session: s, onClose }: { session: ClassSession; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { ref.current?.showModal(); }, []);
  const facts = [["When", `${dateLabel(s.date, { weekday: "long", day: "numeric", month: "long" })}, ${s.start}–${s.end}`], ["Where", place(s)], ["Module", s.code], ["Type", s.activity], ["Lecturer", s.lecturer]];
  return (
    <dialog ref={ref} className="sheet" aria-label="Class details" onClose={onClose} onClick={(e) => { if (e.target === e.currentTarget) e.currentTarget.close(); }}>
      <div>
        <h2>{s.title || s.code}</h2>
        <dl>{facts.filter(([, v]) => v).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
        <button className="secondary" onClick={() => ref.current?.close()}>Close</button>
      </div>
    </dialog>
  );
}
