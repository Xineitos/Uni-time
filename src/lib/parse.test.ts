import { describe, expect, it } from "vitest";
import { classifyMode, mergeSessions, parseWords, type OcrWord } from "./parse";
import { clock, freeSlots, openingDate, repeatWeekly, withLanes } from "./schedule";

// Made-up people and classes only. This repo is public.
const line = (y: number, cells: [number, string][]): OcrWord[] =>
  cells.flatMap(([x, text]) => {
    let at = x;
    return text.split(" ").map((t) => {
      const w = { text: t, x0: at, x1: at + t.length * 10, y0: y, y1: y + 20 };
      at += t.length * 10 + 8;
      return w;
    });
  });
const header = (y: number) => line(y, [[10, "Start"], [80, "End"], [150, "Module"], [800, "Activity"], [1140, "Room"], [1230, "Lecturer/Tutor"]]);
const page = [
  ...line(0, [[10, "MODULE TIMETABLE FOR SAMPLE STUDENT-ONE (1234567)"]]),
  ...line(40, [[10, "Monday 31 August 2026"]]),
  ...header(70),
  ...line(100, [[10, "11:00"], [80, "12:50"], [150, "ABC2OO4 - Sample Module-UDC"], [800, "Blended Lecture with Online"], [1140, "ONLINE"], [1230, "Test Lecturer"]]),
  ...line(140, [[10, "Tuesday 01 September 2026"]]),
  ...header(170),
  ...line(200, [[10, "08:00"], [80, "09:50"], [150, "XYZ1005 - Other & Module-UDC"], [800, "F2F-Tutorial"], [1140, "2B-2"]]),
];

describe("parseWords", () => {
  const { profile, sessions } = parseWords(page);
  it("reads the student from the heading", () => expect(profile).toEqual({ name: "Sample Student-One", studentId: "1234567" }));
  it("reads each class with its own date, and corrects look-alike characters in codes", () => {
    expect(sessions).toHaveLength(2);
    expect(sessions[0]).toMatchObject({ date: "2026-08-31", start: "11:00", end: "12:50", code: "ABC2004", title: "Sample Module-UDC", room: "ONLINE", lecturer: "Test Lecturer", mode: "online" });
    expect(sessions[1]).toMatchObject({ date: "2026-09-01", room: "2B-2", lecturer: "", mode: "in-person" });
  });
  it("leaves the date empty when the screenshot starts mid-day", () => {
    expect(parseWords(page.filter((w) => w.y0 >= 70 && w.y0 < 140)).sessions[0].date).toBe("");
  });
});

it("trusts the room over the activity name", () => {
  expect(classifyMode("Blended Lecture with Online", "LT-9A")).toBe("in-person");
  expect(classifyMode("Online Tutorial", "")).toBe("online");
  expect(classifyMode("F2F Practical", "")).toBe("in-person");
  expect(classifyMode("", "")).toBe("unknown");
});

describe("schedule", () => {
  const { sessions } = parseWords(page);
  it("drops rows repeated across overlapping screenshots", () => expect(mergeSessions(sessions, sessions)).toHaveLength(2));
  it("repeats weekly up to and including the end date", () => {
    expect(repeatWeekly(sessions, "2026-09-14").map((s) => s.date)).toEqual(["2026-08-31", "2026-09-01", "2026-09-07", "2026-09-08", "2026-09-14"]);
  });
  it("opens on this week, else the next class, else the last week", () => {
    expect(openingDate(sessions, "2026-09-03")).toBe("2026-09-03");
    expect(openingDate(sessions, "2026-08-01")).toBe("2026-08-31");
    expect(openingDate(sessions, "2026-12-27")).toBe("2026-08-31");
  });
  it("puts overlapping classes side by side", () => {
    const [a] = sessions;
    const r = withLanes([a, { ...a, id: "b", start: "12:00", end: "13:00" }, { ...a, id: "c", start: "14:00", end: "15:00" }]);
    expect(r.map((x) => [x.lane, x.lanes])).toEqual([[0, 2], [1, 2], [0, 1]]);
  });
});

it("finds shared free time, ignoring gaps under 30 minutes", () => {
  const at = (start: string, end: string) => ({ ...parseWords(page).sessions[0], start, end });
  const text = (l: ReturnType<typeof at>[]) => freeSlots(l).map((f) => `${clock(f.start)}-${clock(f.end)}`);
  expect(text([])).toEqual(["08:00-20:00"]);
  expect(text([at("13:00", "13:50"), at("11:00", "12:50"), at("11:30", "12:00"), at("07:00", "09:00")])).toEqual(["09:00-11:00", "13:50-20:00"]);
  expect(text([at("08:00", "20:30")])).toEqual([]);
});
