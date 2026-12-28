import type { CSSProperties } from "react";
import type { ClassSession } from "./types";

/** Hues far enough apart to tell a student's modules from each other. */
const HUES = [264, 155, 40, 340, 210, 95, 305, 15];
const tint = (hue: number) => ({ "--c": hue }) as CSSProperties;

/** Gives each module its own colour. Pass every saved class, so a module looks the same on every day. */
export function moduleColors(sessions: ClassSession[]) {
  const key = (s: ClassSession) => s.code || s.title;
  const keys = [...new Set(sessions.map(key))].sort();
  return (s: ClassSession) => tint(HUES[keys.indexOf(key(s)) % HUES.length]);
}

/** A person's colour, the same everywhere they appear. */
export const personColor = (id: string) => tint([...id].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7));
