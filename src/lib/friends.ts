"use client";
import { useCallback, useEffect, useState } from "react";
import { loadFriends, type Friend } from "./cloud";
import { demoFriends, isDemo } from "./demo";

const FAILED = "Your friends couldn't be loaded. Check your connection and refresh the page.";
const REFRESH = 5 * 60_000;

export interface FriendList {
  /** null until first loaded. */
  friends: Friend[] | null;
  error: string;
  /** Runs a change, then reloads the list. */
  act: (work: () => Promise<unknown>) => Promise<void>;
}

export function useFriends(uid: string | null): FriendList {
  const [friends, setFriends] = useState<Friend[] | null>(() => (isDemo() ? demoFriends() : null));
  const [error, setError] = useState("");

  useEffect(() => {
    if (!uid || isDemo()) return;
    let live = true;
    const load = () => loadFriends(uid).then(
      (f) => { if (live) { setFriends(f); setError((e) => (e === FAILED ? "" : e)); } },
      () => { if (live) setError(FAILED); },
    );
    // Picks up accepted requests and changed timetables.
    const look = () => { if (!document.hidden) load(); };
    load();
    const timer = setInterval(look, REFRESH);
    window.addEventListener("focus", look);
    return () => { live = false; clearInterval(timer); window.removeEventListener("focus", look); };
  }, [uid]);

  const act = useCallback(async (work: () => Promise<unknown>) => {
    if (isDemo()) return setError("This is the demo, so nothing is saved.");
    setError("");
    try {
      await work();
      if (uid) setFriends(await loadFriends(uid));
    } catch {
      setError("That didn't work. Check your connection and try again.");
    }
  }, [uid]);

  return { friends, error, act };
}
