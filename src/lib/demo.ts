import type { Friend } from "./cloud";
import { addDays, campusTime, clock, weekStart } from "./schedule";
import type { ClassSession, Timetable } from "./types";

/** Made-up people for trying the friends screens: open /?demo while running `npm run dev`. Never on in a built site. */
export const isDemo = () => process.env.NODE_ENV === "development" && typeof location !== "undefined" && new URLSearchParams(location.search).has("demo");

type Row = [offset: number, length: number, code: string, title: string, room: string];

/** Classes placed around the current time, so there is always someone in class. */
function build(rows: Row[], week: Row[] = []): ClassSession[] {
  const { date, minute } = campusTime();
  const monday = weekStart(date);
  const put = (day: string, start: number, [, length, code, title, room]: Row, i: number): ClassSession => ({
    id: `${day}-${i}`, date: day, start: clock(start), end: clock(Math.min(start + length, 23 * 60 + 59)), code, title,
    activity: i % 2 ? "Tutorial" : "Lecture", room, lecturer: "", mode: room ? "in-person" : "online",
  });
  const now = rows.map((r, i) => ({ r, i, start: minute + r[0] })).filter((x) => x.start >= 0 && x.start < 23 * 60 + 30).map((x) => put(date, x.start, x.r, x.i));
  const rest = [0, 1, 2, 3, 4, 7, 8, 9, 10, 11].map((d) => addDays(monday, d)).filter((d) => d !== date)
    .flatMap((day, n) => week.filter((_, i) => (n + i) % 2 === 0).map((r, i) => put(day, r[0], r, i)));
  return [...now, ...rest];
}
const WEEK: Row[] = [
  [9 * 60, 110, "CIT2004", "Object Oriented Programming", "1A-14"], [11 * 60, 60, "MAT2003", "Calculus", ""],
  [13 * 60, 110, "CIT3002", "Operating Systems", "2B-3"], [16 * 60, 60, "COM2016", "Critical Thinking", "LT-5"],
];

export const demoTimetable = (): Timetable => ({
  profile: { name: "Demo Student", studentId: "" },
  sessions: build([[-150, 60, "MAT2003", "Calculus", ""], [-30, 90, "CIT3002", "Operating Systems", "2B-3"], [120, 60, "COM2016", "Critical Thinking", "LT-5"]], WEEK),
});

export function demoFriends(): Friend[] {
  const f = (name: string, sessions: ClassSession[] | null, status: Friend["status"] = "accepted"): Friend => ({ id: `demo-${name.split(" ")[0].toLowerCase()}`, name, sessions, status });
  return [
    f("Andre Example", build([[-30, 90, "CIT3002", "Operating Systems", "2B-3"], [75, 60, "MAT2003", "Calculus", ""]], WEEK.slice(1))),
    f("Brianna Sample", build([[-95, 110, "ACC1002", "Financial Accounting", ""]], WEEK.slice(2))),
    f("Chevaughn Test", build([[-200, 60, "ENG1001", "Engineering Drawing", "ENG-2"], [45, 120, "PHY1005", "Physics for Engineers", "LAB-3"]], WEEK.slice(0, 3))),
    f("Danielle Placeholder", build([[-180, 60, "LAW1001", "Introduction to Law", "LT-1"]], WEEK.slice(1, 3))),
    f("Ethan Madeup", build([], WEEK.slice(0, 2))),
    f("Faith Nobody", null),
    f("Gavin Invented", null, "incoming"),
  ];
}
