import { mergeSessions, parseWords, type ParsedScreenshot } from "./parse";
import { findSlices, normaliseForOcr } from "./preprocess";
import { readRows, type Recognise } from "./reader";

const TARGET_WIDTH = 2900;
const PAD = 20;

async function readImage(file: File, recogniserFor: (c: HTMLCanvasElement) => Recognise, onProgress: (done: number) => void) {
  const bitmap = await createImageBitmap(file);
  const { width, height } = bitmap;
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("This browser can't process images.");

  // Find safe cut points at original size, then enlarge one slice at a time to keep memory low on phones.
  canvas.width = width;
  canvas.height = height;
  ctx.drawImage(bitmap, 0, 0);
  const original = ctx.getImageData(0, 0, width, height);
  normaliseForOcr(original.data, width, height);
  const slices = findSlices(original.data, width, height);

  const scale = Math.min(3, Math.max(1, TARGET_WIDTH / width));
  const words = [];
  let unread = 0;
  for (const [n, slice] of slices.entries()) {
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(slice.height * scale);
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(bitmap, 0, slice.top, width, slice.height, 0, 0, canvas.width, canvas.height);
    const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
    normaliseForOcr(pixels.data, canvas.width, canvas.height);
    ctx.putImageData(pixels, 0, 0);
    const result = await readRows(pixels.data, canvas.width, canvas.height, recogniserFor(canvas), (done) => onProgress((n + done) / slices.length));
    const offset = slice.top * scale;
    for (const w of result.words) words.push({ ...w, y0: w.y0 + offset, y1: w.y1 + offset });
    unread += result.unread;
  }
  bitmap.close();
  return { ...parseWords(words), unread };
}

/** Reads screenshots entirely in the browser. The images are never uploaded. */
export async function readScreenshots(files: File[], onProgress: (fraction: number) => void): Promise<ParsedScreenshot> {
  const { createWorker, PSM } = await import("tesseract.js");
  const workers = await Promise.all([createWorker("eng"), createWorker("eng")]);
  try {
    await Promise.all(workers.map((w) => w.setParameters({ user_defined_dpi: "200" })));
    // Each worker takes one job at a time, so its settings can't change mid-read.
    const queues: Promise<unknown>[] = workers.map(() => Promise.resolve());
    let next = 0;
    const recogniserFor = (canvas: HTMLCanvasElement): Recognise => (r, mode) => {
      const i = next++ % workers.length;
      const job = queues[i].then(async () => {
        const piece = document.createElement("canvas");
        piece.width = r.x1 - r.x0 + PAD * 2;
        piece.height = r.y1 - r.y0 + PAD * 2;
        const ctx = piece.getContext("2d")!;
        ctx.fillStyle = "#fff";
        ctx.fillRect(0, 0, piece.width, piece.height);
        ctx.drawImage(canvas, r.x0, r.y0, r.x1 - r.x0, r.y1 - r.y0, PAD, PAD, r.x1 - r.x0, r.y1 - r.y0);
        await workers[i].setParameters({ tessedit_pageseg_mode: mode === "room" ? PSM.SINGLE_WORD : PSM.SINGLE_LINE });
        const { data } = await workers[i].recognize(piece, {}, { blocks: true });
        return (data.blocks ?? []).flatMap((b) =>
          b.paragraphs.flatMap((p) => p.lines.flatMap((l) => l.words.map((w) => ({
            text: w.text, x0: w.bbox.x0 + r.x0 - PAD, x1: w.bbox.x1 + r.x0 - PAD, y0: r.y0, y1: r.y1,
          })))),
        );
      });
      queues[i] = job.catch(() => undefined);
      return job;
    };
    const results: ParsedScreenshot[] = [];
    for (const [i, file] of files.entries()) {
      const parsed = await readImage(file, recogniserFor, (done) => onProgress((i + done) / files.length));
      results.push({ ...parsed, sessions: parsed.sessions.map((s) => ({ ...s, id: `${i}:${s.id}` })) });
    }
    return {
      profile: results.find((r) => r.profile.studentId)?.profile ?? { name: "", studentId: "" },
      sessions: mergeSessions(...results.map((r) => r.sessions)),
      unread: results.reduce((n, r) => n + r.unread, 0),
    };
  } finally {
    await Promise.all(workers.map((w) => w.terminate()));
  }
}
