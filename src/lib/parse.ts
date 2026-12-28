import type { ClassSession, DeliveryMode, StudentProfile } from "./types";

export interface OcrWord {
  text: string;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export interface ParsedScreenshot {
  profile: StudentProfile;
  sessions: ClassSession[];
  /** Table rows that were visible in the image but could not be read. */
  unread: number;
}

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const DATE = /(?:mon|tue|wed|thu|fri|sat|sun)\w*\W+([0-9OoIl]{1,2})\W*([a-z]{3,9})\W*(20\d\d)/i;
const TIMES = /^\W*(\d{1,2})[:.;]?(\d{2})\W+(\d{1,2})[:.;]?(\d{2})\b/;

export function classifyMode(activity: string, room: string): DeliveryMode {
  // The room is decisive: "Blended Lecture with Online" is only online when its room says so.
  if (/on-?line/i.test(room)) return "online";
  if (room.trim()) return "in-person";
  if (/f2f|face/i.test(activity)) return "in-person";
  if (/online/i.test(activity)) return "online";
  return "unknown";
}

export function sessionKey(s: Omit<ClassSession, "id">) {
  return [s.date, s.start, s.end, s.code, s.room].join("|").toUpperCase();
}

function groupLines(words: OcrWord[]) {
  const lines: { mid: number; h: number; words: OcrWord[] }[] = [];
  const clean = words.filter((w) => /[a-z0-9]/i.test(w.text) || /^[-–—&]$/.test(w.text));
  for (const w of [...clean].sort((a, b) => a.y0 + a.y1 - (b.y0 + b.y1))) {
    const mid = (w.y0 + w.y1) / 2;
    const line = lines.find((l) => Math.abs(l.mid - mid) < Math.max(l.h, w.y1 - w.y0) * 0.5);
    if (line) {
      line.words.push(w);
      line.h = Math.max(line.h, w.y1 - w.y0);
    } else lines.push({ mid, h: w.y1 - w.y0, words: [w] });
  }
  return lines
    .sort((a, b) => a.mid - b.mid)
    .map((l) => l.words.sort((a, b) => a.x0 - b.x0));
}

const join = (words: OcrWord[]) => words.map((w) => w.text).join(" ").replace(/\s+/g, " ").trim();

function parseDate(text: string) {
  const m = text.match(DATE);
  if (!m) return null;
  const day = Number(m[1].replace(/o/gi, "0").replace(/[il]/gi, "1"));
  const month = MONTHS.indexOf(m[2].slice(0, 3).toLowerCase());
  if (month < 0 || day < 1 || day > 31) return null;
  return `${m[3]}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

/** Module codes are three letters then four digits, so look-alike characters can be corrected by position. */
function fixCode(raw: string) {
  const c = raw.toUpperCase().replace(/[^A-Z0-9]/g, "");
  // "COM2016" is sometimes read with an extra letter: "COMZ2016".
  if (/^[A-Z]{4}\d{4}$/.test(c)) return c.slice(0, 3) + c.slice(4);
  if (c.length !== 7) return raw;
  const letters = c.slice(0, 3).replace(/0/g, "O").replace(/1/g, "I").replace(/5/g, "S").replace(/8/g, "B");
  const digits = c.slice(3).replace(/[OQD]/g, "0").replace(/[IL]/g, "1").replace(/Z/g, "2").replace(/S/g, "5").replace(/B/g, "8");
  return letters + digits;
}

export const tidyRoom = (s: string) => s.toUpperCase().replace(/[^A-Z0-9 /-]/g, "").trim();

/** UTech rooms look like 2B-2, LT-9A, C1 or ONLINE. */
export const plausibleRoom = (s: string) => /^[A-Z0-9][A-Z0-9 /-]*$/i.test(s.trim()) && (/\d/.test(s) || s.trim().length >= 3);

export function lineKind(words: OcrWord[]): "class" | "date" | "header" | "title" | null {
  const text = join(words);
  if (TIMES.test(text)) return "class";
  if (parseDate(text)) return "date";
  if (/\b(activity|room|lecturer)/i.test(text) && /\b(start|end|module)\b/i.test(text)) return "header";
  if (/TIMETABLE\s+FOR/i.test(text)) return "title";
  return null;
}

const titleCase = (s: string) => s.toLowerCase().replace(/(^|[\s'-])([a-z])/g, (_, a, b) => a + b.toUpperCase());

export function parseWords(words: OcrWord[]): Omit<ParsedScreenshot, "unread"> {
  const lines = groupLines(words);
  const profile: StudentProfile = { name: "", studentId: "" };
  const sessions: ClassSession[] = [];

  // Column positions come from the repeated "Activity / Room / Lecturer" headings.
  const starts = { activity: [] as number[], room: [] as number[], lecturer: [] as number[] };
  for (const line of lines) {
    if (!line.some((w) => /^activity$/i.test(w.text)) && !line.some((w) => /^lecturer/i.test(w.text))) continue;
    for (const w of line) {
      if (/^activity$/i.test(w.text)) starts.activity.push(w.x0);
      if (/^room$/i.test(w.text)) starts.room.push(w.x0);
      if (/^lecturer/i.test(w.text)) starts.lecturer.push(w.x0);
    }
  }
  const median = (a: number[]) => (a.length ? [...a].sort((x, y) => x - y)[a.length >> 1] : null);
  const col = { activity: median(starts.activity), room: median(starts.room), lecturer: median(starts.lecturer) };

  let date = "";
  for (const line of lines) {
    const text = join(line);

    const heading = text.match(/TIMETABLE\s+FOR\s+(.+?)\s*[([{]\s*(\d{5,10})/i);
    if (heading) {
      profile.name = titleCase(heading[1]);
      profile.studentId = heading[2];
      continue;
    }
    const time = text.match(TIMES);
    if (!time) {
      date = parseDate(text) ?? date;
      continue;
    }

    const slack = line[0].y1 - line[0].y0;
    const after = (w: OcrWord, x: number | null) => x !== null && w.x0 >= x - slack;
    const cells = { module: [] as OcrWord[], activity: [] as OcrWord[], room: [] as OcrWord[], lecturer: [] as OcrWord[] };
    for (const w of line) {
      if (after(w, col.lecturer)) cells.lecturer.push(w);
      else if (after(w, col.room)) cells.room.push(w);
      else if (after(w, col.activity)) cells.activity.push(w);
      else cells.module.push(w);
    }

    const rest = join(cells.module).replace(TIMES, "").trim();
    const mod = rest.match(/^\W*([a-z0-9]{7,8})\b\W*(.*)$/i);
    const activity = join(cells.activity);
    const room = tidyRoom(join(cells.room));
    const session = {
      date,
      start: `${time[1].padStart(2, "0")}:${time[2]}`,
      end: `${time[3].padStart(2, "0")}:${time[4]}`,
      code: mod ? fixCode(mod[1]) : "",
      title: (mod ? mod[2] : rest).trim(),
      activity,
      room,
      lecturer: join(cells.lecturer),
      mode: classifyMode(activity, room),
    };
    sessions.push({ ...session, id: `${sessionKey(session)}#${sessions.length}` });
  }
  return { profile, sessions };
}

/** Combines screenshots, dropping rows that appear in more than one because they overlapped. */
export function mergeSessions(...lists: ClassSession[][]) {
  const seen = new Map<string, ClassSession>();
  for (const s of lists.flat()) {
    const key = s.date ? sessionKey(s) : s.id;
    if (!seen.has(key)) seen.set(key, { ...s, id: key });
  }
  return [...seen.values()].sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start));
}
