"use client";
import type { Friend } from "@/lib/cloud";
import { useNow } from "@/lib/now";
import { label } from "@/lib/schedule";
import { dayName, groupByStatus, statusAt } from "@/lib/status";
import type { ClassSession } from "@/lib/types";
import { Agenda } from "./Agenda";
import { Avatar, NowCard } from "./Status";

export function Today({ sessions, friends }: { sessions: ClassSession[]; friends: Friend[] | null }) {
  const now = useNow();
  const status = statusAt(sessions, now);
  const todays = sessions.filter((s) => s.date === now.date);
  const last = sessions.reduce((d, s) => (s.date > d ? s.date : d), "");
  const ended = !todays.length && !status.next && status.kind === "unknown";
  const day = todays.length ? now.date : status.next?.date;
  return (
    <div className="stack today">
      <h1>{label(now.date, { weekday: "long", day: "numeric", month: "long" })}</h1>
      <div className="stack">
        {ended ? (
          <section className="now">
            <h2>This timetable has ended</h2>
            <p className="now-next">Your last saved class was on {label(last, { day: "numeric", month: "long", year: "numeric" })}.</p>
            <a className="primary as-button" href="#import">Add a new screenshot</a>
          </section>
        ) : <NowCard status={status} now={now} />}
        {friends && <FriendsStrip friends={friends} />}
      </div>
      {day && (
        <section>
          <h2>{day === now.date ? "Today's classes" : `Your next classes: ${dayName(day, now.date)}`}</h2>
          <Agenda sessions={sessions.filter((s) => s.date === day)} now={now} />
        </section>
      )}
    </div>
  );
}

function FriendsStrip({ friends }: { friends: Friend[] }) {
  const now = useNow();
  const accepted = friends.filter((f) => f.status === "accepted");
  if (!accepted.length) return <a className="strip-link" href="#friends/add"><strong>Add your friends</strong><span>See who&apos;s in class and who&apos;s free.</span></a>;
  const { inClass, free } = groupByStatus(accepted, now);
  const shown = [...free, ...inClass].slice(0, 4);
  return (
    <a className="strip-link" href="#friends">
      {shown.length > 0 && <span className="faces">{shown.map(({ person }) => <Avatar key={person.id} id={person.id} name={person.name} />)}</span>}
      <span><strong>{free.length} free, {inClass.length} in class</strong><span>See what your friends are doing</span></span>
    </a>
  );
}
