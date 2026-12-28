"use client";
import { useSyncExternalStore } from "react";
import { campusTime, type Moment } from "./schedule";

function subscribe(tick: () => void) {
  let timer: ReturnType<typeof setTimeout>;
  const wait = () => { timer = setTimeout(() => { tick(); wait(); }, 60_000 - (Date.now() % 60_000) + 50); };
  wait();
  // Phones pause timers in the background, so catch up as soon as the page is looked at again.
  document.addEventListener("visibilitychange", tick);
  return () => { clearTimeout(timer); document.removeEventListener("visibilitychange", tick); };
}
const read = () => { const { date, minute } = campusTime(); return `${date} ${minute}`; };

/** The time on campus, updated every minute. Only call from components that render in the browser. */
export function useNow(): Moment {
  const [date, minute] = useSyncExternalStore(subscribe, read, read).split(" ");
  return { date, minute: Number(minute) };
}
