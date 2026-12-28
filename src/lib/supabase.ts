"use client";
import { createClient, type Session } from "@supabase/supabase-js";
import { useEffect, useState } from "react";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

// The client reads and clears the address as soon as it starts, often before any component is listening,
// so note a password-reset link first.
const openedResetLink = typeof location !== "undefined" && /access_token=/.test(location.hash) && /type=recovery/.test(location.hash);

/** null until the project's address and publishable key are set. The app then works on one device, without accounts. */
export const supabase = url && key ? createClient(url, key) : null;

/** `session` is undefined while it is being restored. */
export function useSession() {
  const [session, setSession] = useState<Session | null | undefined>(supabase ? undefined : null);
  const [recovering, setRecovering] = useState(openedResetLink);
  useEffect(() => {
    if (!supabase) return;
    const { data } = supabase.auth.onAuthStateChange((event, next) => {
      setSession(next);
      if (event === "PASSWORD_RECOVERY") setRecovering(true);
    });
    return () => data.subscription.unsubscribe();
  }, []);
  return { session, recovering, doneRecovering: () => setRecovering(false) };
}
