"use client";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import * as cloud from "@/lib/cloud";
import type { ClassSession } from "@/lib/types";
import { Compare } from "./Compare";

export function Friends({ uid, mine, hasName, invite, onInviteDone }: {
  uid: string; mine: ClassSession[]; hasName: boolean; invite: string | null; onInviteDone: () => void;
}) {
  const [friends, setFriends] = useState<cloud.Friend[] | null>(null);
  const [error, setError] = useState("");
  const [chosen, setChosen] = useState<string[]>([]);
  const [term, setTerm] = useState("");
  const [found, setFound] = useState<cloud.Person[] | null>(null);
  const [inviter, setInviter] = useState<cloud.Person | null>(null);
  const [link, setLink] = useState("");
  const [copied, setCopied] = useState(false);

  const refresh = useCallback(async () => {
    try {
      setFriends(await cloud.loadFriends(uid));
    } catch {
      setError("Your friends couldn't be loaded. Check your connection and refresh the page.");
    }
  }, [uid]);

  useEffect(() => {
    let live = true;
    const load = () => cloud.loadFriends(uid).then(
      (f) => { if (live) setFriends(f); },
      () => { if (live) setError("Your friends couldn't be loaded. Check your connection and refresh the page."); },
    );
    load();
    cloud.myInviteLink(uid).then((l) => { if (live) setLink(l); }, () => {});
    // Picks up requests that were accepted while this page was in the background.
    window.addEventListener("focus", load);
    return () => { live = false; window.removeEventListener("focus", load); };
  }, [uid]);

  useEffect(() => {
    if (!invite) return;
    let live = true;
    cloud.personForInvite(invite).then(
      ([p]) => {
        if (!live) return;
        if (p && p.id !== uid) setInviter(p);
        else if (!p) setError("That invite link doesn't work. Ask your friend for a new one.");
      },
      () => { if (live) setError("That invite link doesn't work. Ask your friend for a new one."); },
    );
    return () => { live = false; };
  }, [invite, uid]);

  async function act(work: () => Promise<unknown>) {
    setError("");
    try {
      await work();
      await refresh();
    } catch {
      setError("That didn't work. Check your connection and try again.");
    }
  }
  function search(e: FormEvent) {
    e.preventDefault();
    act(async () => setFound(await cloud.searchPeople(term)));
  }

  const by = (s: cloud.Friend["status"]) => (friends ?? []).filter((f) => f.status === s);
  const known = new Map((friends ?? []).map((f) => [f.id, f.status]));
  const accepted = by("accepted");
  const adding = (p: cloud.Person) =>
    known.get(p.id) === "accepted" ? <span className="hint">Already friends</span>
    : known.get(p.id) === "outgoing" ? <span className="hint">Request sent</span>
    : <button className="secondary" onClick={() => act(() => cloud.requestFriend(p.id))}>{known.get(p.id) === "incoming" ? "Accept" : "Add"}<span className="sr"> {p.name}</span></button>;

  return (
    <section className="friends">
      <h1>Friends</h1>
      {error && <p className="error" role="alert">{error}</p>}
      {!hasName && <p className="error">Add your name under Edit classes so friends can recognise you.</p>}

      {inviter && (
        <div className="invite">
          <p><strong>{inviter.name || "A student"}</strong> invited you. Once you&apos;re friends, you can see each other&apos;s timetables.</p>
          {adding(inviter)}
          <button className="link" onClick={() => { setInviter(null); onInviteDone(); }}>Close</button>
        </div>
      )}

      {by("incoming").length > 0 && (
        <div>
          <h2>Requests</h2>
          <ul className="people">
            {by("incoming").map((f) => (
              <li key={f.id}>
                <span>{f.name}</span>
                <button className="primary" onClick={() => act(() => cloud.acceptFriend(f.id))}>Accept<span className="sr"> {f.name}</span></button>
                <button className="link" onClick={() => act(() => cloud.removeFriend(uid, f.id))}>Decline<span className="sr"> {f.name}</span></button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {accepted.length > 0 ? (
        <>
          <div>
            <h2>Compare with</h2>
            <ul className="people">
              {accepted.map((f) => (
                <li key={f.id}>
                  <label className="check">
                    <input type="checkbox" checked={chosen.includes(f.id)} onChange={(e) => setChosen(e.target.checked ? [...chosen, f.id] : chosen.filter((c) => c !== f.id))} />
                    {f.name}
                  </label>
                  <button className="link danger" onClick={() => { if (confirm(`Remove ${f.name}? You'll stop seeing each other's timetables.`)) act(() => cloud.removeFriend(uid, f.id)); }}>
                    Remove<span className="sr"> {f.name}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
          <Compare people={[{ id: uid, name: "You", sessions: mine }, ...accepted.filter((f) => chosen.includes(f.id))]} />
        </>
      ) : friends && <p className="empty">No friends yet. Find someone by name or send them your invite link.</p>}

      <div>
        <h2>Add a friend</h2>
        <form className="search" onSubmit={search}>
          <label>Their name<input value={term} minLength={3} required onChange={(e) => setTerm(e.target.value)} /></label>
          <button className="secondary">Search</button>
        </form>
        {found && (found.length ? (
          <ul className="people">{found.map((p) => <li key={p.id}><span>{p.name}</span>{adding(p)}</li>)}</ul>
        ) : <p className="empty">No one found. They need an account with their name on it.</p>)}
        {link && (
          <div className="search">
            <label>Your invite link<input readOnly value={link} onFocus={(e) => e.target.select()} /></label>
            <button className="secondary" onClick={() => navigator.clipboard.writeText(link).then(() => setCopied(true), () => {})}>{copied ? "Copied" : "Copy"}</button>
          </div>
        )}
      </div>

      {by("outgoing").length > 0 && (
        <div>
          <h2>Waiting for them to accept</h2>
          <ul className="people">
            {by("outgoing").map((f) => (
              <li key={f.id}><span>{f.name}</span><button className="link" onClick={() => act(() => cloud.removeFriend(uid, f.id))}>Cancel<span className="sr"> request to {f.name}</span></button></li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
