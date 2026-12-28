"use client";
import { useEffect, useEffectEvent, useState } from "react";
import type { ParsedScreenshot } from "@/lib/parse";
import { readScreenshots } from "@/lib/ocr";
import { Example } from "./Example";

export function Importer({ replacing, guest, onRead, onManual }: { replacing: boolean; guest: boolean; onRead: (r: ParsedScreenshot) => void; onManual: () => void }) {
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [dragging, setDragging] = useState(false);
  const busy = progress !== null;

  async function handle(list: FileList | null | undefined) {
    if (busy) return;
    const files = [...(list ?? [])].filter((f) => f.type.startsWith("image/"));
    if (!files.length) {
      setError("That wasn't an image. Add a screenshot of your timetable.");
      return;
    }
    setError("");
    setProgress(0);
    try {
      const result = await readScreenshots(files, setProgress);
      if (result.sessions.length) onRead(result);
      else setError("No classes found in that image. Use a clear screenshot of the Module Timetable page, with the times and rooms showing.");
    } catch {
      setError("That image couldn't be read. Check your connection and try again, or type your classes in.");
    } finally {
      setProgress(null);
    }
  }

  const onFiles = useEffectEvent((list: FileList | null | undefined) => void handle(list));

  // Listen on the whole page: paste works without clicking the box first, and a
  // drop that misses the box doesn't make the browser open the image instead.
  useEffect(() => {
    const paste = (e: ClipboardEvent) => {
      e.preventDefault();
      onFiles(e.clipboardData?.files);
    };
    const over = (e: DragEvent) => {
      e.preventDefault();
      setDragging(true);
    };
    const leave = (e: DragEvent) => {
      if (!e.relatedTarget) setDragging(false);
    };
    const drop = (e: DragEvent) => {
      e.preventDefault();
      setDragging(false);
      onFiles(e.dataTransfer?.files);
    };
    window.addEventListener("paste", paste);
    window.addEventListener("dragover", over);
    window.addEventListener("dragleave", leave);
    window.addEventListener("drop", drop);
    return () => {
      window.removeEventListener("paste", paste);
      window.removeEventListener("dragover", over);
      window.removeEventListener("dragleave", leave);
      window.removeEventListener("drop", drop);
    };
  }, []);

  return (
    <section className="importer band">
      <div>
      <h1>{replacing ? "Add a new screenshot" : "Know where to be, and who’s free."}</h1>
      <p>Screenshot your Module Timetable from the UTech student portal. Add more than one if it doesn&apos;t fit on a single screen.</p>
      {replacing && <p className="notice">Saving a new one replaces the timetable you have now.</p>}
      <label
        className="drop"
        aria-busy={busy}
        data-dragging={dragging && !busy}
      >
        <input
          type="file"
          accept="image/*"
          multiple
          disabled={busy}
          onChange={(e) => {
            if (e.target.files?.length) handle(e.target.files);
            e.target.value = "";
          }}
        />
        <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="3" /><path d="M12 16V9M8.8 12 12 8.8l3.2 3.2" /></svg>
        <strong role="status">{busy ? `Reading your classes… ${Math.round(progress * 100)}%` : dragging ? "Drop to add" : "Drag or paste your screenshot here"}</strong>
        <span>{busy ? "This usually takes a few seconds." : "Or click to choose files. The image stays on your device."}</span>
      </label>
      {error && <p className="error" role="alert">{error}</p>}
      <button className="link" onClick={onManual} disabled={busy}>{replacing ? "Edit my classes instead" : "Type my classes in instead"}</button>
      {guest && !replacing && <p>Already have an account? <a className="link" href="#friends">Sign in</a></p>}
      </div>
      {!replacing && <Example />}
    </section>
  );
}
