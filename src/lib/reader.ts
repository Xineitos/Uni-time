import { lineKind, plausibleRoom, tidyRoom, type OcrWord } from "./parse";

export interface Rect { x0: number; y0: number; x1: number; y1: number }
export type ReadMode = "line" | "room";
export type Recognise = (rect: Rect, mode: ReadMode) => Promise<OcrWord[]>;
type Pixels = Uint8ClampedArray | Uint8Array;

const INK = 140;

/** Every line of text, found from the pixels so a row the text reader fails on is still known about. */
export function findRows(data: Pixels, width: number, height: number): Rect[] {
  const rows: Rect[] = [];
  let start = -1;
  for (let y = 0; y <= height; y++) {
    let ink = 0;
    if (y < height) for (let x = 0; x < width; x++) if (data[(y * width + x) * 4] < INK) ink++;
    if (ink > 2 && start < 0) start = y;
    if (ink <= 2 && start >= 0) {
      if (y - start > width / 200) rows.push({ x0: 0, y0: start, x1: width, y1: y });
      start = -1;
    }
  }
  return rows;
}

/** Splits a row at the wide gaps between columns. */
export function findCells(data: Pixels, width: number, row: Rect): Rect[] {
  const cells: Rect[] = [];
  let start = -1;
  let last = -1;
  for (let x = 0; x < width; x++) {
    let ink = false;
    for (let y = row.y0; y < row.y1 && !ink; y++) ink = data[(y * width + x) * 4] < INK;
    if (!ink) continue;
    if (start < 0) start = x;
    else if (x - last > width / 110) {
      cells.push({ ...row, x0: start, x1: last + 1 });
      start = x;
    }
    last = x;
  }
  if (start >= 0) cells.push({ ...row, x0: start, x1: last + 1 });
  return cells;
}

/** Reads a normalised image row by row. `unread` counts table rows that could not be understood. */
export async function readRows(data: Pixels, width: number, height: number, recognise: Recognise, onRow?: (done: number) => void) {
  const rows = findRows(data, width, height);
  let done = 0;
  const read = await Promise.all(
    rows.map(async (row) => {
      const cells = findCells(data, width, row);
      const asRow = (words: OcrWord[]) => words.map((w) => ({ ...w, y0: row.y0, y1: row.y1 }));
      let words = asRow(await recognise(row, "line"));
      if (!lineKind(words) && cells.length > 1) {
        const retry = asRow((await Promise.all(cells.map((c) => recognise(c, "line")))).flat());
        if (lineKind(retry)) words = retry;
      }
      onRow?.(++done / rows.length);
      return { words, cells, kind: lineKind(words) };
    }),
  );

  // Short room names such as "C1" are the easiest thing to misread, so check them on their own.
  const headerX = (name: RegExp) => {
    const xs = read.filter((r) => r.kind === "header").flatMap((r) => r.words.filter((w) => name.test(w.text)).map((w) => w.x0));
    return xs.sort((a, b) => a - b)[xs.length >> 1];
  };
  const roomX = headerX(/^room$/i);
  const lecturerX = headerX(/^lecturer/i);
  if (roomX !== undefined && lecturerX !== undefined) {
    const slack = width / 150;
    const inRoom = (r: { x0: number }) => r.x0 >= roomX - slack && r.x0 < lecturerX - slack;
    await Promise.all(
      read.filter((r) => r.kind === "class").map(async (r) => {
        const cell = r.cells.find(inRoom);
        if (!cell || plausibleRoom(r.words.filter(inRoom).map((w) => w.text).join(" "))) return;
        const text = tidyRoom((await recognise(cell, "room")).map((w) => w.text).join(""));
        r.words = r.words.filter((w) => !inRoom(w));
        if (plausibleRoom(text)) r.words.push({ ...cell, text });
      }),
    );
  }

  const firstHeader = read.findIndex((r) => r.kind === "header");
  const unread = read.filter((r, i) => !r.kind && r.cells.length >= 4 && i > firstHeader && firstHeader >= 0).length;
  return { words: read.flatMap((r) => r.words), unread };
}
