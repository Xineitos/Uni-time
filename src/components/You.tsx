"use client";
import { useState, type FormEvent } from "react";
import { Avatar } from "./Status";
import { supabase } from "@/lib/supabase";

export function You({ id, name, email, signedIn, has, onEdit, onSignOut }: {
  id: string; name: string; email: string; signedIn: boolean; has: boolean; onEdit: () => void; onSignOut: () => Promise<void>;
}) {
  return (
    <div className="stack narrow">
      <div className="band"><h1 className="with-face">{name && <Avatar id={id} name={name} />}{name || "You"}</h1></div>
      <section>
        <h2>Your timetable</h2>
        <ul className="menu">
          <li><button onClick={onEdit}><strong>{has ? "Edit classes" : "Type in your classes"}</strong><span>{has ? "Change your name, a room, a time or a class" : "Add them one at a time"}</span></button></li>
          <li><a href="#import"><strong>Add a {has && "new "}screenshot</strong><span>{has ? "Replaces the timetable you have now" : "Reads your classes for you"}</span></a></li>
        </ul>
      </section>
      {supabase && (
        <section>
          <h2>Account</h2>
          {signedIn ? (
            <>
              <p>Signed in as <strong>{email}</strong></p>
              <button className="secondary" onClick={onSignOut}>Sign out</button>
            </>
          ) : (
            <>
              <p>Your timetable is only on this device. Sign in to keep it safe and add friends.</p>
              <a className="primary as-button" href="#friends">Sign in</a>
            </>
          )}
        </section>
      )}
      {signedIn && <DeleteAccount email={email} onDeleted={onSignOut} />}
    </div>
  );
}

function DeleteAccount({ email, onDeleted }: { email: string; onDeleted: () => Promise<void> }) {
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
    <section className="danger-zone">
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
