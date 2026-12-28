"use client";
import { useEffect, useState } from "react";
import { Account } from "@/components/Account";
import { Auth, NewPassword } from "@/components/Auth";
import { Editor } from "@/components/Editor";
import { Friends } from "@/components/Friends";
import { Importer } from "@/components/Importer";
import { Schedule } from "@/components/Schedule";
import { loadAccount, saveAccount } from "@/lib/cloud";
import { readTimetable, storeTimetable, useInBrowser, useTimetable } from "@/lib/storage";
import { supabase, useSession } from "@/lib/supabase";
import type { Timetable } from "@/lib/types";

const EMPTY: Timetable = { profile: { name: "", studentId: "" }, sessions: [] };

export default function Home() {
  const { session, recovering, doneRecovering } = useSession();
  if (!useInBrowser() || session === undefined) return <main aria-busy="true" />;
  if (recovering) return <main><NewPassword onDone={doneRecovering} /></main>;
  const uid = session?.user.id ?? null;
  return <App key={uid ?? "guest"} uid={uid} email={session?.user.email ?? ""} />;
}

/** Fetches the account's timetable, or moves one made before signing in into the new account. */
async function sync(uid: string) {
  const remote = await loadAccount(uid);
  if (remote) return storeTimetable(uid, remote);
  const guest = readTimetable(null);
  if (!guest?.sessions.length) return;
  await saveAccount(uid, guest);
  storeTimetable(uid, guest);
  storeTimetable(null, null);
}

function App({ uid, email }: { uid: string | null; email: string }) {
  const saved = useTimetable(uid);
  const [invite, setInvite] = useState(() => (supabase ? new URLSearchParams(location.search).get("add") : null));
  const [page, setPage] = useState<"timetable" | "friends" | "account">(invite ? "friends" : "timetable");
  const [draft, setDraft] = useState<Timetable | null>(null);
  const [unread, setUnread] = useState(0);
  const [importing, setImporting] = useState(false);
  const [synced, setSynced] = useState<"waiting" | "done" | "failed">(uid ? "waiting" : "done");

  useEffect(() => {
    if (!uid) return;
    let live = true;
    sync(uid).then(() => { if (live) setSynced("done"); }, () => { if (live) setSynced("failed"); });
    return () => { live = false; };
  }, [uid]);

  async function save(t: Timetable) {
    if (uid) await saveAccount(uid, t);
    storeTimetable(uid, t);
    setDraft(null);
    setImporting(false);
  }
  async function signOut() {
    await supabase!.auth.signOut({ scope: "local" });
    if (uid) storeTimetable(uid, null);
  }
  function closeInvite() {
    setInvite(null);
    history.replaceState(null, "", location.pathname);
  }

  const has = !!saved?.sessions.length;
  const loading = synced === "waiting" && !has;
  return (
    <>
      <header className="top">
        <strong>Uni Time</strong>
        {!draft && supabase && (
          <nav aria-label="Main">
            <button className="tab" aria-pressed={page === "timetable"} onClick={() => setPage("timetable")}>Timetable</button>
            <button className="tab" aria-pressed={page === "friends"} onClick={() => setPage("friends")}>Friends</button>
            {uid && <button className="tab" aria-pressed={page === "account"} onClick={() => setPage("account")}>Account</button>}
          </nav>
        )}
      </header>
      <main>
        {synced === "failed" && <p className="error" role="alert">Your account couldn&apos;t be reached, so this may be out of date. Refresh to try again.</p>}
        {draft ? (
          <Editor initial={draft} unread={unread} onCancel={() => setDraft(null)} onSave={save} />
        ) : page === "account" && uid ? (
          <Account email={email} onSignOut={signOut} onDeleted={signOut} />
        ) : page === "friends" && supabase ? (
          uid ? (
            <Friends uid={uid} mine={saved?.sessions ?? []} hasName={loading || !!saved?.profile.name.trim()} invite={invite} onInviteDone={closeInvite} />
          ) : <Auth invited={!!invite} />
        ) : loading ? (
          <p role="status">Loading your timetable…</p>
        ) : (
          <>
            {has && (
              <div className="tools">
                <button className="link" onClick={() => { setUnread(0); setDraft(saved); }}>Edit classes</button>
                <button className="link" onClick={() => setImporting(!importing)}>{importing ? "Back to timetable" : "New screenshot"}</button>
              </div>
            )}
            {importing || !has ? (
              <Importer
                onRead={({ unread: missed, ...timetable }) => { setUnread(missed); setDraft(timetable); }}
                onManual={() => { setUnread(0); setDraft(saved ?? EMPTY); }}
              />
            ) : <Schedule key={saved!.sessions.length} sessions={saved!.sessions} />}
          </>
        )}
      </main>
    </>
  );
}
