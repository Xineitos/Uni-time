import { expect, it } from "vitest";
import type { OcrWord } from "./parse";
import { readRows, type Recognise } from "./reader";

// Each cell is a solid block of ink; the fake recogniser returns made-up text for it.
const W = 1500;
const H = 160;
const cols = [10, 80, 150, 800, 1140, 1230];
const table = [
  ["Start", "End", "Module", "Activity", "Room", "Lecturer/Tutor"],
  ["11:00", "13:50", "ABC2004", "Practical", "(A", "Someone"],
  ["12:00", "13:50", "ABC2004", "Lecture", "2B-2", "Someone"],
];
const data = new Uint8Array(W * H * 4).fill(255);
table.forEach((_, row) => cols.forEach((x0) => {
  for (let y = 10 + row * 50; y < 30 + row * 50; y++) for (let x = x0; x < x0 + 40; x++) data[(y * W + x) * 4] = 0;
}));

const recogniser = (roomText: string, broken = -1): Recognise => async (r, mode) => {
  const row = Math.floor(r.y0 / 50);
  if (row === broken) return [];
  if (mode === "room") return [{ ...r, text: roomText }];
  return table[row].map((text, i): OcrWord => ({ text, x0: cols[i], x1: cols[i] + 40, y0: r.y0, y1: r.y1 })).filter((w) => w.x0 >= r.x0 && w.x0 < r.x1);
};
const rooms = (words: OcrWord[]) => words.filter((w) => w.x0 === 1140).map((w) => w.text);

it("re-reads a room that looks wrong", async () => {
  const { words, unread } = await readRows(data, W, H, recogniser("C1"));
  expect(unread).toBe(0);
  expect(rooms(words).sort()).toEqual(["2B-2", "C1", "Room"]);
});
it("leaves the room blank rather than guessing", async () => {
  expect(rooms((await readRows(data, W, H, recogniser("ks"))).words)).toEqual(["Room", "2B-2"]);
});
it("reports a class row it could not read", async () => {
  expect((await readRows(data, W, H, recogniser("C1", 2))).unread).toBe(1);
});
