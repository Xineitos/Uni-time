"use client";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import * as cloud from "@/lib/cloud";
import { isDemo } from "@/lib/demo";
import type { FriendList } from "@/lib/friends";
import { Avatar } from "./Status";

const BAD_LINK = "That invite link doesn't work. Ask your friend for a new one.";

const Row = ({ person, children }: { person: cloud.Person; children: ReactNode }) => (
  <li><Avatar id={person.id} name={person.name || "?"} /><span className="grow">{person.name || "Unnamed student"}</span>{children}</li>
);

export function AddFriends({ uid, hasName, invite, list: { friends, act }, onInviteDone }: {
  uid: string; hasName: boolean; invite: string | null; list: FriendList; onInviteDone: () => void;
}) {
  const [term, setTerm] = useState("");
  const [found, setFound] = useState<cloud.Person[] | null>(null);
  const [inviter, setInviter] = useState<cloud.Person | null>(null);
  const [badLink, setBadLink] = useState(false);
  const [link, setLink] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (isDemo()) return;
    let live = true;
    cloud.myInviteLink(uid).then((l) => { if (live) setLink(l); }, () => {});
    return () => { live = false; };
  }, [uid]);

  useEffect(() => {
    if (!invite) return;
    let live = true;
    cloud.personForInvite(invite).then(
      ([p]) => { if (live) { if (!p) setBadLink(true); else if (p.id !== uid) setInviter(p); } },
      () => { if (live) setBadLink(true); },
    );
    return () => { live = false; };
  }, [invite, uid]);

  function search(e: FormEvent) {
    e.preventDefault();
    act(async () => setFound(await cloud.searchPeople(term)));
  }
  async function share() {
    // Phones get the share sheet, so the link can go straight to WhatsApp.
    if (navigator.share && matchMedia("(pointer: coarse)").matches) return navigator.share({ title: "Uni Time", text: "Add me on Uni Time", url: link }).catch(() => {});
    await navigator.clipboard.writeText(link).then(() => setCopied(true), () => {});
  }

  const by = (s: cloud.Friend["status"]) => (friends ?? []).filter((f) => f.status === s);
  const known = new Map((friends ?? []).map((f) => [f.id, f.status]));
  const adding = (p: cloud.Person) =>
    known.get(p.id) === "accepted" ? <span className="hint">Already friends</span>
    : known.get(p.id) === "outgoing" ? <span className="hint">Request sent</span>
    : <button className="primary" onClick={() => act(() => cloud.requestFriend(p.id))}>{known.get(p.id) === "incoming" ? "Accept" : "Add"}<span className="sr"> {p.name}</span></button>;

  return (
    <>
      {!hasName && <p className="error">Add your name under You, Edit classes, so friends can recognise you.</p>}
      {badLink && <p className="error" role="alert">{BAD_LINK}</p>}
      {inviter && (
        <div className="invite">
          <p><strong>{inviter.name || "A student"}</strong> invited you. Once you&apos;re friends, you can see each other&apos;s timetables.</p>
          {adding(inviter)}
          <button className="link" onClick={() => { setInviter(null); onInviteDone(); }}>Close</button>
        </div>
      )}
      {by("incoming").length > 0 && (
        <section>
          <h2>Requests</h2>
          <ul className="people">
            {by("incoming").map((f) => (
              <Row key={f.id} person={f}>
                <button className="link" onClick={() => act(() => cloud.removeFriend(uid, f.id))}>Decline<span className="sr"> {f.name}</span></button>
                <button className="primary" onClick={() => act(() => cloud.acceptFriend(f.id))}>Accept<span className="sr"> {f.name}</span></button>
              </Row>
            ))}
          </ul>
        </section>
      )}
      <section>
        <h2>Send your invite link</h2>
        <p className="hint">Anyone who opens it can ask to be your friend.</p>
        <div className="search">
          <label><span className="sr">Your invite link</span><input readOnly value={link} onFocus={(e) => e.target.select()} /></label>
          <button className="primary" disabled={!link} onClick={share}>{copied ? "Copied" : "Share"}</button>
        </div>
      </section>
      <section>
        <h2>Find someone by name</h2>
        <form className="search" onSubmit={search}>
          <label><span className="sr">Their name</span><input value={term} minLength={3} required placeholder="Their name" onChange={(e) => setTerm(e.target.value)} /></label>
          <button className="secondary">Search</button>
        </form>
        {found && (found.length ? <ul className="people">{found.map((p) => <Row key={p.id} person={p}>{adding(p)}</Row>)}</ul>
          : <p className="empty" role="status">No one found. They need an account with their name on it.</p>)}
      </section>
      {by("outgoing").length > 0 && (
        <section>
          <h2>Waiting for them to accept</h2>
          <ul className="people">
            {by("outgoing").map((f) => (
              <Row key={f.id} person={f}><button className="link" onClick={() => act(() => cloud.removeFriend(uid, f.id))}>Cancel<span className="sr"> request to {f.name}</span></button></Row>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
