import { expect, test } from "vitest";
import { campusTime } from "./schedule";
import { dayName, duration, groupByStatus, statusAt } from "./status";
import type { ClassSession } from "./types";

const at = (date: string, start: string, end: string, code = "AAA1001"): ClassSession =>
  ({ id: date + start + code, date, start, end, code, title: "", activity: "", room: "1A", lecturer: "", mode: "in-person" });
const MON = "2027-01-11";
const day = [at(MON, "13:00", "13:50", "CCC"), at(MON, "09:00", "10:30", "AAA")];
const when = (minute: number, date = MON) => ({ date, minute });

test("in class: time in, time left and what's next", () => {
  expect(statusAt(day, when(9 * 60 + 30))).toMatchObject({ kind: "class", since: 30, left: 60, session: { code: "AAA" }, next: { code: "CCC" } });
});

test("a class counts from its first minute until its end time", () => {
  expect(statusAt(day, when(9 * 60 - 1)).kind).toBe("free");
  expect(statusAt(day, when(9 * 60))).toMatchObject({ kind: "class", since: 0, left: 90 });
  expect(statusAt(day, when(10 * 60 + 29))).toMatchObject({ kind: "class", left: 1 });
  expect(statusAt(day, when(10 * 60 + 30))).toMatchObject({ kind: "free", wait: 150, next: { code: "CCC" } });
});

test("back-to-back classes move straight to the next one", () => {
  const two = [at(MON, "09:00", "10:00", "AAA"), at(MON, "10:00", "11:00", "BBB")];
  expect(statusAt(two, when(600))).toMatchObject({ kind: "class", session: { code: "BBB" }, next: null });
});

test("a clash goes by the class that ends last", () => {
  const clash = [at(MON, "09:00", "11:00", "LONG"), at(MON, "09:30", "10:00", "SHORT")];
  expect(statusAt(clash, when(9 * 60 + 45))).toMatchObject({ kind: "class", session: { code: "LONG" }, left: 75 });
});

test("done for the day, a day off, and a week with nothing saved", () => {
  const week = [...day, at("2027-01-13", "08:00", "09:00", "WED")];
  expect(statusAt(week, when(14 * 60))).toMatchObject({ kind: "done", next: { code: "WED" } });
  expect(statusAt(week, when(600, "2027-01-12"))).toMatchObject({ kind: "off", next: { code: "WED" } });
  expect(statusAt(week, when(600, "2027-01-15"))).toMatchObject({ kind: "off", next: null });
  expect(statusAt(week, when(600, "2027-01-05"))).toMatchObject({ kind: "unknown", next: { code: "AAA" } });
  expect(statusAt(null, when(600))).toEqual({ kind: "unknown", next: null });
});

test("groups order by who is out soonest and who is free longest", () => {
  const p = (name: string, ...sessions: ClassSession[]) => ({ name, sessions });
  const g = groupByStatus([
    p("long", at(MON, "09:00", "12:00")), p("soon", at(MON, "09:00", "10:15")), p("brief", at(MON, "10:30", "11:00")),
    p("done", at(MON, "08:00", "09:00")), p("later", at(MON, "15:00", "16:00")), p("none"),
  ], when(600));
  expect(g.inClass.map((x) => x.person.name)).toEqual(["soon", "long"]);
  expect(g.free.map((x) => x.person.name)).toEqual(["done", "later", "brief"]);
  expect(g.unknown.map((x) => x.person.name)).toEqual(["none"]);
});

test("wording", () => {
  expect([0, 45, 60, 80, 120].map(duration)).toEqual(["0 min", "45 min", "1 hr", "1 hr 20 min", "2 hr"]);
  expect([MON, "2027-01-12", "2027-01-18"].map((d) => dayName(d, MON))).toEqual(["today", "tomorrow", "Mon 18 Jan"]);
});

test("now is Jamaican time whatever the device is set to", () => {
  expect(campusTime(new Date("2027-01-12T03:05:00Z"))).toEqual({ date: MON, minute: 22 * 60 + 5 });
  expect(campusTime(new Date("2027-07-01T05:00:00Z"))).toEqual({ date: "2027-07-01", minute: 0 });
});
