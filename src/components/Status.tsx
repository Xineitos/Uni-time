import type { CSSProperties } from "react";
import { clock, type Moment } from "@/lib/schedule";
import { dayName, duration, type Status } from "@/lib/status";
import type { ClassSession } from "@/lib/types";
import { place } from "./TimeGrid";

export const nameOf = (s: ClassSession) => s.title || s.code;
const where = (s: ClassSession) => (s.mode === "online" ? "online" : s.room ? `in ${s.room}` : "(room not set)");
const nextUp = (s: ClassSession | null, now: Moment) => (s ? `Next class ${dayName(s.date, now.date)} at ${s.start}` : "No more classes saved");

export function Avatar({ id, name }: { id: string; name: string }) {
  const words = name.trim().split(/\s+/);
  const initials = (words[0]?.[0] ?? "") + (words.length > 1 ? words[words.length - 1][0] : "");
  const hue = [...id].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7);
  return <span className="avatar" aria-hidden="true" style={{ "--h": hue } as CSSProperties}>{initials.toUpperCase()}</span>;
}

export function Progress({ since, left }: { since: number; left: number }) {
  return <div className="progress" aria-hidden="true"><i style={{ width: `${(since / (since + left)) * 100}%` }} /></div>;
}

/** The big "what's happening" card, for you or for a friend. */
export function NowCard({ status, now }: { status: Status; now: Moment }) {
  if (status.kind === "class") {
    const { session: s, since, left, next } = status;
    return (
      <section className="now" data-kind="class">
        <p className="now-state">In class now</p>
        <h2>{nameOf(s)}</h2>
        <p className="now-place">{place(s)}</p>
        <Progress since={since} left={left} />
        <dl>
          <div><dt>Started {s.start}</dt><dd>{since ? `${duration(since)} ago` : "Just now"}</dd></div>
          <div><dt>Ends {s.end}</dt><dd>{duration(left)} left</dd></div>
        </dl>
        <p className="now-next">{next ? `Then ${nameOf(next)} at ${next.start} ${where(next)}` : "Last class today"}</p>
      </section>
    );
  }
  const text = {
    free: ["Free now", status.kind === "free" ? `Free until ${status.next.start}` : ""],
    done: ["Free now", "Done for today"],
    off: ["Free now", "No classes today"],
    unknown: ["No status", "No classes saved this week"],
  }[status.kind];
  return (
    <section className="now" data-kind={status.kind}>
      <p className="now-state">{text[0]}</p>
      <h2>{text[1]}</h2>
      {status.kind === "free" ? (
        <p className="now-next">{nameOf(status.next)} starts in {duration(status.wait)}, {where(status.next)}.</p>
      ) : <p className="now-next">{nextUp(status.next, now)}.</p>}
    </section>
  );
}

/** One friend's status as a row. */
export function StatusRow({ id, name, status, now, together, empty }: { id: string; name: string; status: Status; now: Moment; together: boolean; empty: boolean }) {
  const s = status.kind === "class" ? status.session : null;
  return (
    <a className="person" href={`#friends/${id}`}>
      <Avatar id={id} name={name} />
      <span className="who">
        <strong>{name}</strong>
        {status.kind === "class" && s ? (
          <>
            <span>{nameOf(s)}</span>
            <span><b className="tag" data-mode={s.mode}>{s.mode === "online" ? "Online" : s.room || "Room not set"}</b>{together && <b className="tag with">With you</b>}</span>
          </>
        ) : status.kind === "free" ? <span>{nameOf(status.next)} at {status.next.start}</span>
          : <span>{empty ? "Hasn't added a timetable yet" : nextUp(status.next, now)}</span>}
      </span>
      <span className="when">
        {status.kind === "class" ? <><strong>{duration(status.left)} left</strong><span>Ends {status.session.end}</span></>
          : status.kind === "free" ? <><strong>{duration(status.wait)}</strong><span>Until {clock(now.minute + status.wait)}</span></>
          : status.kind === "done" ? <span>Done today</span>
          : status.kind === "off" ? <span>No classes today</span> : null}
      </span>
      {status.kind === "class" && (
        <span className="ran"><Progress since={status.since} left={status.left} /><span>{status.since ? `In class for ${duration(status.since)}` : "Just started"}</span></span>
      )}
    </a>
  );
}
