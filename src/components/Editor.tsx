"use client";
import { useState } from "react";
import { mergeSessions } from "@/lib/parse";
import { addDays, label, problemsWith, repeatWeekly, today, weekStart } from "@/lib/schedule";
import type { ClassSession, DeliveryMode, Timetable } from "@/lib/types";

const blank = (date: string): ClassSession => ({
  id: crypto.randomUUID(), date, start: "", end: "", code: "", title: "", activity: "", room: "", lecturer: "", mode: "in-person",
});

export function Editor({ initial, unread, onSave, onCancel }: { initial: Timetable; unread: number; onSave: (t: Timetable) => Promise<void>; onCancel: () => void }) {
  const [profile, setProfile] = useState(initial.profile);
  const [rows, setRows] = useState(() => (initial.sessions.length ? initial.sessions : [blank(today())]));
  const [repeat, setRepeat] = useState(false);
  const lastDate = rows.reduce((m, r) => (r.date > m ? r.date : m), "") || today();
  // Defaults to a Sunday, twelve weeks on, so the final week is complete.
  const [until, setUntil] = useState(() => addDays(weekStart(lastDate), 90));
  const [tried, setTried] = useState(false);

  // A timetable repeated over a semester runs to hundreds of rows, so show one week at a time. A fresh import
  // stays in one list, where a misread class can't be missed. Rows keep the week and series they
  // opened with; otherwise they would jump around while being edited.
  const [origin, setOrigin] = useState(() => new Map(rows.map((r) => [r.id, {
    week: r.date && weekStart(r.date),
    date: r.date,
    series: r.date && [label(r.date, { weekday: "short" }), r.start, r.end, r.code, r.title, r.activity].join("|"),
  }])));
  const weeks = [...new Set(rows.map((r) => origin.get(r.id)!.week))].sort();
  const [picked, setPicked] = useState(() => weeks.find((w) => w >= weekStart(today())) ?? weeks[weeks.length - 1]);
  const week = weeks.includes(picked) ? picked : weeks[0];
  const [split] = useState(() => initial.sessions.length > 40);
  const [alone, setAlone] = useState<string[]>([]);

  /** Later copies of the same weekly class. */
  const laterCopies = (id: string) => {
    const o = origin.get(id)!;
    return o.series ? rows.filter((r) => { const x = origin.get(r.id)!; return x.series === o.series && x.date > o.date; }).map((r) => r.id) : [];
  };
  const reach = (id: string) => new Set(alone.includes(id) ? [id] : [id, ...laterCopies(id)]);
  function change(id: string, patch: Partial<ClassSession>) {
    // A new date is only ever for this one class.
    const ids = "date" in patch ? new Set([id]) : reach(id);
    setRows((rs) => rs.map((r) => (ids.has(r.id) ? { ...r, ...patch } : r)));
  }
  function remove(id: string) {
    const ids = reach(id);
    setRows((rs) => rs.filter((r) => !ids.has(r.id)));
  }
  function add() {
    const row = blank(week && week > weekStart(today()) ? week : week === weekStart(today()) ? today() : week || today());
    setOrigin(new Map(origin).set(row.id, { week: week ?? weekStart(row.date), date: row.date, series: "" }));
    setRows([...rows, row]);
  }
  const invalid = rows.filter((r) => problemsWith(r).length).length;

  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  async function save() {
    setTried(true);
    if (invalid) setPicked(origin.get(rows.find((r) => problemsWith(r).length)!.id)!.week);
    if (invalid || !rows.length || (repeat && !until)) return;
    setSaving(true);
    setFailed(false);
    try {
      await onSave({ profile, sessions: repeat ? repeatWeekly(rows, until) : mergeSessions(rows) });
    } catch {
      setFailed(true);
      setSaving(false);
    }
  }

  return (
    <section className="editor">
      <div className="band">
        <h1>Check your classes</h1>
        <p>Fix anything that looks wrong before saving.</p>
      </div>
      {unread > 0 && (
        <p className="error" role="alert">
          {unread} {unread === 1 ? "row" : "rows"} in your screenshot couldn&apos;t be read. Compare this list with your timetable and add what&apos;s missing.
        </p>
      )}

      <div className="fields">
        <label>Your name<input maxLength={100} value={profile.name} onChange={(e) => setProfile({ ...profile, name: e.target.value })} /></label>
        <label>
          Student ID (friends never see this)
          <input inputMode="numeric" maxLength={20} value={profile.studentId} onChange={(e) => setProfile({ ...profile, studentId: e.target.value })} />
        </label>
      </div>

      {split && weeks.length > 1 && (
        <label className="weekpick">
          Week
          <select value={week} onChange={(e) => setPicked(e.target.value)}>
            {weeks.map((w) => <option key={w} value={w}>{w ? `${label(w, { day: "numeric", month: "short" })} – ${label(addDays(w, 6), { day: "numeric", month: "short", year: "numeric" })}` : "No date"}</option>)}
          </select>
        </label>
      )}
      <ul className="rows">
        {rows.filter((r) => !split || origin.get(r.id)!.week === week).map((r) => {
          const later = laterCopies(r.id).length;
          const problems = problemsWith(r);
          const noRoom = !r.room && r.mode !== "online";
          return (
            <li key={r.id}>
              <details open={!r.title && !r.code ? true : undefined}>
                <summary>
                  <span className="when">{r.date ? label(r.date, { weekday: "short", day: "numeric", month: "short" }) : "No date"} {r.start}–{r.end}</span>
                  <span className="what">{r.code} {r.title}</span>
                  <span className="where">{r.mode === "online" ? "Online" : r.room || "No room"}</span>
                </summary>
                <div className="fields">
                  <label>Date<input type="date" value={r.date} onChange={(e) => change(r.id, { date: e.target.value })} /></label>
                  <label>Start<input type="time" value={r.start} onChange={(e) => change(r.id, { start: e.target.value })} /></label>
                  <label>End<input type="time" value={r.end} onChange={(e) => change(r.id, { end: e.target.value })} /></label>
                  <label>Module code<input value={r.code} onChange={(e) => change(r.id, { code: e.target.value.toUpperCase() })} /></label>
                  <label>Module name<input value={r.title} onChange={(e) => change(r.id, { title: e.target.value })} /></label>
                  <label>
                    Format
                    <select value={r.mode} onChange={(e) => change(r.id, { mode: e.target.value as DeliveryMode })}>
                      <option value="in-person">In person</option>
                      <option value="online">Online</option>
                      <option value="unknown">Not sure</option>
                    </select>
                  </label>
                  <label>Room<input value={r.room} onChange={(e) => change(r.id, { room: e.target.value })} /></label>
                  <label>Activity<input value={r.activity} onChange={(e) => change(r.id, { activity: e.target.value })} /></label>
                  <label>Lecturer<input value={r.lecturer} onChange={(e) => change(r.id, { lecturer: e.target.value })} /></label>
                </div>
                {later > 0 && (
                  <label className="check">
                    <input type="checkbox" checked={!alone.includes(r.id)} onChange={(e) => setAlone(e.target.checked ? alone.filter((a) => a !== r.id) : [...alone, r.id])} />
                    Make the same change in the {later} later {later === 1 ? "week" : "weeks"} (not the date)
                  </label>
                )}
                <button className="link danger" onClick={() => remove(r.id)}>{later > 0 && !alone.includes(r.id) ? `Remove this and ${later} later` : "Remove this class"}</button>
              </details>
              {tried && problems.length > 0 && <p className="error">{problems.join(". ")}.</p>}
              {!problems.length && noRoom && <p className="hint">No room was found. Check it against your timetable.</p>}
            </li>
          );
        })}
      </ul>
      <button className="secondary" onClick={add}>Add a class</button>

      <div className="repeat">
        <label className="check">
          <input type="checkbox" checked={repeat} onChange={(e) => setRepeat(e.target.checked)} />
          Repeat these classes every week
        </label>
        {repeat && <label>Until<input type="date" value={until} onChange={(e) => setUntil(e.target.value)} /></label>}
      </div>

      {tried && invalid > 0 && <p className="error" role="alert">{invalid} {invalid === 1 ? "class needs" : "classes need"} fixing before you can save.</p>}
      {failed && <p className="error" role="alert">Your timetable wasn&apos;t saved. Check your connection and try again.</p>}
      <div className="actions sticky">
        <button className="primary" onClick={save} disabled={!rows.length || saving}>{saving ? "Saving…" : "Save timetable"}</button>
        <button className="link" onClick={onCancel}>Cancel</button>
      </div>
    </section>
  );
}
