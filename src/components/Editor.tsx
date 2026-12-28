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

  const change = (id: string, patch: Partial<ClassSession>) => setRows((rs) => rs.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  const invalid = rows.filter((r) => problemsWith(r).length).length;

  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  async function save() {
    setTried(true);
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
      <h1>Check your classes</h1>
      <p>Fix anything that looks wrong before saving.</p>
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

      <ul className="rows">
        {rows.map((r) => {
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
                <button className="link danger" onClick={() => setRows((rs) => rs.filter((x) => x.id !== r.id))}>Remove this class</button>
              </details>
              {tried && problems.length > 0 && <p className="error">{problems.join(". ")}.</p>}
              {!problems.length && noRoom && <p className="hint">No room was found. Check it against your timetable.</p>}
            </li>
          );
        })}
      </ul>
      <button className="secondary" onClick={() => setRows((rs) => [...rs, blank(lastDate)])}>Add a class</button>

      <div className="repeat">
        <label className="check">
          <input type="checkbox" checked={repeat} onChange={(e) => setRepeat(e.target.checked)} />
          Repeat these classes every week
        </label>
        {repeat && <label>Until<input type="date" value={until} onChange={(e) => setUntil(e.target.value)} /></label>}
      </div>

      {tried && invalid > 0 && <p className="error" role="alert">{invalid} {invalid === 1 ? "class needs" : "classes need"} fixing before you can save.</p>}
      {failed && <p className="error" role="alert">Your timetable wasn&apos;t saved. Check your connection and try again.</p>}
      <div className="actions">
        <button className="primary" onClick={save} disabled={!rows.length || saving}>{saving ? "Saving…" : "Save timetable"}</button>
        <button className="link" onClick={onCancel}>Cancel</button>
      </div>
    </section>
  );
}
