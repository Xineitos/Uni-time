"use client";
import { useSyncExternalStore } from "react";
import type { Timetable } from "./types";

// Signed-in copies are kept apart, so people sharing a computer never see or upload each other's classes.
const keyFor = (uid: string | null) => (uid ? `uni-time:v1:${uid}` : "uni-time:v1");
const listeners = new Set<() => void>();
const cache = new Map<string, { raw: string | null; value: Timetable | null }>();

export function readTimetable(uid: string | null): Timetable | null {
  const key = keyFor(uid);
  const raw = localStorage.getItem(key);
  const hit = cache.get(key);
  if (hit && hit.raw === raw) return hit.value;
  let value: Timetable | null = null;
  try {
    value = raw ? (JSON.parse(raw) as Timetable) : null;
  } catch {}
  cache.set(key, { raw, value });
  return value;
}

function subscribe(fn: () => void) {
  listeners.add(fn);
  window.addEventListener("storage", fn);
  return () => {
    listeners.delete(fn);
    window.removeEventListener("storage", fn);
  };
}

export function storeTimetable(uid: string | null, t: Timetable | null) {
  if (t) localStorage.setItem(keyFor(uid), JSON.stringify(t));
  else localStorage.removeItem(keyFor(uid));
  listeners.forEach((fn) => fn());
}

/** null when nothing has been saved. Only call from components that render in the browser. */
export function useTimetable(uid: string | null): Timetable | null {
  return useSyncExternalStore(subscribe, () => readTimetable(uid), () => null);
}

/** False on the server and during hydration, then true. */
export function useInBrowser() {
  return useSyncExternalStore(() => () => {}, () => true, () => false);
}
