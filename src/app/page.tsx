"use client";
import { useEffect, useState } from "react";
import { Auth, NewPassword } from "@/components/Auth";
import { Editor } from "@/components/Editor";
import { Friends } from "@/components/Friends";
import { Importer } from "@/components/Importer";
import { Nav } from "@/components/Nav";
import { Schedule } from "@/components/Schedule";
import { Today } from "@/components/Today";
import { You } from "@/components/You";
import { loadAccount, saveAccount } from "@/lib/cloud";
import { demoTimetable, isDemo } from "@/lib/demo";
import { useFriends } from "@/lib/friends";
import { go, useRoute } from "@/lib/route";
import { readTimetable, storeTimetable, useInBrowser, useTimetable } from "@/lib/storage";
import { supabase, useSession } from "@/lib/supabase";
import type { Timetable } from "@/lib/types";

const EMPTY: Timetable = { profile: { name: "", studentId: "" }, sessions: [] };

export default function Home() {
  const { session, recovering, doneRecovering } = useSession();
  if (!useInBrowser() || session === undefined) return <main aria-busy="true" />;
  if (isDemo()) return <App uid="demo" email="demo@example.com" />;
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
  const [demo] = useState(() => (isDemo() ? demoTimetable() : null));
  const stored = useTimetable(uid);
  const saved = demo ?? stored;
  const [invite, setInvite] = useState(() => (supabase ? new URLSearchParams(location.search).get("add") : null));
  const hash = useRoute();
  // An invite link opens on the invitation until the student goes somewhere else.
  const [page, view = "", detail] = invite && !hash[0] ? ["friends", "add"] : hash;
  const [draft, setDraft] = useState<Timetable | null>(null);
  const [unread, setUnread] = useState(0);
  const [synced, setSynced] = useState<"waiting" | "done" | "failed">(uid && !demo ? "waiting" : "done");
  const friends = useFriends(uid);

  useEffect(() => {
    if (!uid || demo) return;
    let live = true;
    sync(uid).then(() => { if (live) setSynced("done"); }, () => { if (live) setSynced("failed"); });
    return () => { live = false; };
  }, [uid, demo]);

  useEffect(() => { window.scrollTo(0, 0); }, [page, view]);

  async function save(t: Timetable) {
    if (!demo) {
      if (uid) await saveAccount(uid, t);
      storeTimetable(uid, t);
    }
    setDraft(null);
    go("timetable");
  }
  async function signOut() {
    if (demo) return;
    await supabase!.auth.signOut({ scope: "local" });
    if (uid) storeTimetable(uid, null);
    go("today");
  }
  function closeInvite() {
    setInvite(null);
    history.replaceState(null, "", `${location.pathname}#friends/add`);
  }
  function edit(t: Timetable, missed = 0) {
    setUnread(missed);
    setDraft(t);
    go("edit");
  }

  const sessions = saved?.sessions ?? [];
  const has = sessions.length > 0;
  const loading = synced === "waiting" && !has;
  const editing = page === "edit" && draft;
  const importer = (
    <Importer
      replacing={has}
      guest={!uid && !!supabase}
      onRead={({ unread: missed, profile, sessions }) => edit({
        // Keep the saved name and ID if this screenshot didn't show them.
        profile: { name: profile.name || saved?.profile.name || "", studentId: profile.studentId || saved?.profile.studentId || "" },
        sessions,
      }, missed)}
      onManual={() => edit(saved ?? EMPTY)}
    />
  );

  function content() {
    if (editing) return <Editor initial={draft} unread={unread} onCancel={() => { setDraft(null); go(has ? "you" : "today"); }} onSave={save} />;
    if (page === "friends" && supabase) {
      if (!uid) return <Auth invited={!!invite} />;
      return (
        <Friends
          uid={uid} mine={sessions} hasName={loading || !!saved?.profile.name.trim()} invite={invite}
          list={friends} view={view} detail={detail} onInviteDone={closeInvite}
        />
      );
    }
    if (page === "you") return <You id={uid ?? "guest"} name={saved?.profile.name ?? ""} email={email} signedIn={!!uid} has={has} onEdit={() => edit(saved ?? EMPTY)} onSignOut={signOut} />;
    if (loading) return <p role="status">Loading your timetable…</p>;
    if (!has || page === "import") return importer;
    if (page === "timetable") return <Schedule key={sessions.length} title="Timetable" sessions={sessions} />;
    return <Today sessions={sessions} friends={uid ? friends.friends : null} />;
  }

  const requests = (friends.friends ?? []).filter((f) => f.status === "incoming").length;
  return (
    <>
      <header className="top">
        <a className="logo" href="#today"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="3" width="9" height="18" rx="3" /><rect x="13" y="8" width="9" height="9" rx="3" /></svg>Uni Time</a>
        {!editing && <Nav page={page} requests={requests} />}
      </header>
      <div className="frame"><main>
        {synced === "failed" && <p className="error" role="alert">Your account couldn&apos;t be reached, so this may be out of date. Refresh to try again.</p>}
        {content()}
      </main></div>
    </>
  );
}
