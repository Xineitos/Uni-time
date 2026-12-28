"use client";
import { useState } from "react";
import { Editor } from "@/components/Editor";
import { Importer } from "@/components/Importer";
import { Schedule } from "@/components/Schedule";
import { saveTimetable, useTimetable } from "@/lib/storage";
import type { Timetable } from "@/lib/types";

const EMPTY: Timetable = { profile: { name: "", studentId: "" }, sessions: [] };

export default function Home() {
  const saved = useTimetable();
  const [draft, setDraft] = useState<Timetable | null>(null);
  const [unread, setUnread] = useState(0);
  const [importing, setImporting] = useState(false);
  if (saved === undefined) return <main aria-busy="true" />;

  const showImport = !draft && (importing || !saved?.sessions.length);
  return (
    <>
      <header className="top">
        <strong>Uni Time</strong>
        {!draft && saved && saved.sessions.length > 0 && (
          <nav>
            <button className="link" onClick={() => { setUnread(0); setDraft(saved); }}>Edit classes</button>
            <button className="link" onClick={() => setImporting(!importing)}>{importing ? "Back to timetable" : "New screenshot"}</button>
          </nav>
        )}
      </header>
      <main>
        {draft ? (
          <Editor
            initial={draft}
            unread={unread}
            onCancel={() => setDraft(null)}
            onSave={(t) => {
              saveTimetable(t);
              setDraft(null);
              setImporting(false);
            }}
          />
        ) : showImport ? (
          <Importer 
            onRead={({ unread: missed, ...timetable }) => {
              setUnread(missed);
              setDraft(timetable);
            }}
            onManual={() => {
              setUnread(0);
              setDraft(saved ?? EMPTY);
            }}
          />
        ) : (
          <Schedule key={saved!.sessions.length} sessions={saved!.sessions} />
        )}
      </main>
    </>
  );
}
