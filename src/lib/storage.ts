"use client";
import { useSyncExternalStore } from "react";
import type { Timetable } from "./types";

const KEY = "uni-time:v1";
const listeners = new Set<() => void>();
let cachedRaw: string | null = null;
let cached: Timetable | null = null;

function read(): Timetable | null {
  const raw = localStorage.getItem(KEY);
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    try {
      cached = raw ? (JSON.parse(raw) as Timetable) : null;
    } catch {
      cached = null;
    }
  }
  return cached;
}

function subscribe(fn: () => void) {
  listeners.add(fn);
  window.addEventListener("storage", fn);
  return () => {
    listeners.delete(fn);
    window.removeEventListener("storage", fn);
  };
}

export function saveTimetable(t: Timetable) {
  localStorage.setItem(KEY, JSON.stringify(t));
  listeners.forEach((fn) => fn());
}

/** undefined while the page is still loading, null when nothing has been saved. */
export function useTimetable(): Timetable | null | undefined {
  return useSyncExternalStore<Timetable | null | undefined>(subscribe, read, () => undefined);
}
