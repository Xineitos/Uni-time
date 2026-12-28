"use client";
import { useSyncExternalStore } from "react";

// Views live in the address after the #, so the phone's back button works and the site stays a single static page.
function subscribe(fn: () => void) {
  window.addEventListener("hashchange", fn);
  return () => window.removeEventListener("hashchange", fn);
}

/** "#friends/free" gives ["friends", "free"]. */
export function useRoute(): string[] {
  return useSyncExternalStore(subscribe, () => location.hash, () => "").slice(1).split("/");
}
export const go = (path: string) => { location.hash = path; };
