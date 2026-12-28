"use client";
import type { Friend } from "@/lib/cloud";
import { moduleColors } from "@/lib/colors";
import { useNow } from "@/lib/now";
import { label } from "@/lib/schedule";
import { dayName, duration, groupByStatus, statusAt } from "@/lib/status";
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
    <div className="stack">
      <div className="band today">
        <h1>{label(now.date, { weekday: "long", day: "numeric", month: "long" })}</h1>
        {ended ? (
          <section className="now">
            <h2>This timetable has ended</h2>
            <p className="now-next">Your last saved class was on {label(last, { day: "numeric", month: "long", year: "numeric" })}.</p>
            <a className="primary as-button" href="#import">Add a new screenshot</a>
          </section>
        ) : <NowCard status={status} now={now} />}
        {friends && <FriendsNow friends={friends} />}
      </div>
      {day && (
        <section>
          <h2>{day === now.date ? "Today's classes" : `Your next classes: ${dayName(day, now.date)}`}</h2>
          <Agenda sessions={sessions.filter((s) => s.date === day)} now={now} colorOf={moduleColors(sessions)} />
        </section>
      )}
    </div>
  );
}

function FriendsNow({ friends }: { friends: Friend[] }) {
  const now = useNow();
  const accepted = friends.filter((f) => f.status === "accepted");
  if (!accepted.length) return <a className="strip-link" href="#friends/add"><strong>Add your friends</strong><span>See who&apos;s in class and who&apos;s free.</span></a>;
  const { inClass, free } = groupByStatus(accepted, now);
  return (
    <section className="around">
      <h2>{free.length} free, {inClass.length} in class <a className="link" href="#friends">See all friends</a></h2>
      <ul>
        {[...inClass, ...free].slice(0, 8).map(({ person: p, status: s }) => (
          <li key={p.id}>
            <a href={`#friends/${p.id}`} data-kind={s.kind}>
              <Avatar id={p.id} name={p.name} />
              <strong>{p.name.split(" ")[0]}</strong>
              <span>{s.kind === "class" ? `${duration(s.left)} left` : s.kind === "free" ? `Free ${duration(s.wait)}` : "Free"}</span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
