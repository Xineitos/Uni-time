"use client";
import { useState, type FormEvent } from "react";
import { supabase } from "@/lib/supabase";

export function Account({ email, onSignOut, onDeleted }: { email: string; onSignOut: () => void; onDeleted: () => Promise<void> }) {
  const [confirming, setConfirming] = useState(false);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function remove(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    // Checked again so a device left signed in isn't enough to erase someone's account.
    const check = await supabase!.auth.signInWithPassword({ email, password });
    const failed = check.error ?? (await supabase!.rpc("delete_my_account")).error;
    if (!failed) return onDeleted();
    setBusy(false);
    setError(failed.code === "invalid_credentials"
      ? "That password isn't right. Your account hasn't been deleted."
      : "Your account couldn't be deleted. Check your connection and try again.");
  }

  return (
    <section className="auth">
      <h1>Account</h1>
      <p>Signed in as <strong>{email}</strong></p>
      <button className="secondary" onClick={onSignOut}>Sign out</button>

      <h2>Delete account</h2>
      <p>This permanently deletes your name, student ID, timetable and friends. Your friends will stop seeing your timetable straight away.</p>
      {confirming ? (
        <form onSubmit={remove}>
          <label>Enter your password to confirm<input type="password" autoComplete="current-password" required autoFocus value={password} onChange={(e) => setPassword(e.target.value)} /></label>
          {error && <p className="error" role="alert">{error}</p>}
          <div className="actions">
            <button className="destroy" disabled={busy}>{busy ? "Deleting…" : "Delete my account"}</button>
            <button type="button" className="link" disabled={busy} onClick={() => { setConfirming(false); setPassword(""); setError(""); }}>Keep my account</button>
          </div>
        </form>
      ) : <button className="secondary danger" onClick={() => setConfirming(true)}>Delete my account…</button>}
    </section>
  );
}
