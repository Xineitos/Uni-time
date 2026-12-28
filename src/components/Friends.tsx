"use client";
import type { Friend } from "@/lib/cloud";
import { removeFriend } from "@/lib/cloud";
import type { FriendList } from "@/lib/friends";
import { useNow } from "@/lib/now";
import { go } from "@/lib/route";
import { groupByStatus, statusAt, type Status } from "@/lib/status";
import type { ClassSession } from "@/lib/types";
import { AddFriends } from "./AddFriends";
import { Compare } from "./Compare";
import { Schedule } from "./Schedule";
import { Avatar, NowCard, StatusRow } from "./Status";

export function Friends({ uid, mine, hasName, invite, list, view, detail, onInviteDone }: {
  uid: string; mine: ClassSession[]; hasName: boolean; invite: string | null; list: FriendList; view: string; detail?: string; onInviteDone: () => void;
}) {
  const { friends, error, act } = list;
  const accepted = (friends ?? []).filter((f) => f.status === "accepted");
  const requests = (friends ?? []).filter((f) => f.status === "incoming").length;
  const friend = accepted.find((f) => f.id === view);
  const tab = view === "free" || view === "add" ? view : "now";
  const problem = error && <p className="error" role="alert">{error}</p>;

  if (friend) {
    return (
      <div className="stack">
        {problem}
        <Profile
          key={friend.id}
          friend={friend}
          onRemove={() => { if (confirm(`Remove ${friend.name}? You'll stop seeing each other's timetables.`)) act(() => removeFriend(uid, friend.id)); }}
        />
      </div>
    );
  }
  return (
    <div className="stack">
      <div className="band">
        <h1>Friends</h1>
        <nav className="tabs" aria-label="Friends views">
          <a href="#friends" aria-current={tab === "now" ? "page" : undefined}>Right now</a>
          <a href="#friends/free" aria-current={tab === "free" ? "page" : undefined}>Free together</a>
          <a href="#friends/add" aria-current={tab === "add" ? "page" : undefined}>Add{requests > 0 && <b className="badge">{requests}<span className="sr"> requests</span></b>}</a>
        </nav>
      </div>
      {problem}
      {tab === "add" ? <AddFriends uid={uid} hasName={hasName} invite={invite} list={list} onInviteDone={onInviteDone} />
        : !friends ? !error && <p role="status">Loading your friends…</p>
        : !accepted.length ? (
          <div className="blank">
            <h2>No friends here yet</h2>
            <p>Add a friend to see when they&apos;re in class, when they&apos;re free, and where to find them.</p>
            <button className="primary" onClick={() => go("friends/add")}>Add a friend</button>
          </div>
        ) : tab === "free" ? <Compare key={detail} uid={uid} mine={mine} friends={accepted} only={detail} />
        : <RightNow friends={accepted} mine={mine} />}
    </div>
  );
}

function RightNow({ friends, mine }: { friends: Friend[]; mine: ClassSession[] }) {
  const now = useNow();
  const me = statusAt(mine, now);
  const { inClass, free, unknown } = groupByStatus(friends, now);
  const together = (s: Status) =>
    s.kind === "class" && me.kind === "class" && !!s.session.code && s.session.code === me.session.code && s.session.start === me.session.start
    && s.session.mode === me.session.mode && s.session.room === me.session.room;
  return (
    <>
      {([["In class", inClass], ["Free", free], ["No classes saved this week", unknown]] as const).map(([title, people]) => people.length > 0 && (
        <section key={title}>
          <h2 className="state" data-state={title}>{title} <span className="count">{people.length}</span></h2>
          <ul className="cards">
            {people.map(({ person: p, status }) => <li key={p.id}><StatusRow id={p.id} name={p.name} status={status} now={now} together={together(status)} empty={!p.sessions?.length} /></li>)}
          </ul>
        </section>
      ))}
    </>
  );
}

function Profile({ friend, onRemove }: { friend: Friend; onRemove: () => void }) {
  const now = useNow();
  return (
    <>
      <div className="band">
        <a className="back" href="#friends">← Friends</a>
        <h1 className="with-face"><Avatar id={friend.id} name={friend.name} />{friend.name}</h1>
        <NowCard status={statusAt(friend.sessions, now)} now={now} />
      </div>
      {friend.sessions?.length ? (
        <>
          <a className="secondary as-button" href={`#friends/free/${friend.id}`}>Find time together</a>
          <Schedule sessions={friend.sessions} />
        </>
      ) : <p className="empty">Their timetable will show here once they save one.</p>}
      <button className="link danger" onClick={onRemove}>Remove friend</button>
    </>
  );
}
