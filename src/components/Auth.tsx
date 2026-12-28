"use client";
import { useState, type FormEvent } from "react";
import { supabase } from "@/lib/supabase";

type Mode = "in" | "up" | "forgot";
const COPY = {
  in: { title: "Sign in", button: "Sign in" },
  up: { title: "Create an account", button: "Create account" },
  forgot: { title: "Reset your password", button: "Email me a link" },
};

function explain(code: string | undefined) {
  switch (code) {
    case "invalid_credentials": return "That email and password don't match. Try again or reset your password.";
    case "email_not_confirmed": return "Confirm your email first, using the link we sent you.";
    case "weak_password": return "Choose a stronger password with at least 8 characters.";
    case "over_email_send_rate_limit":
    case "over_request_rate_limit": return "Too many tries. Wait a few minutes, then try again.";
    default: return "That didn't work. Check your connection and try again.";
  }
}

export function Auth({ invited }: { invited: boolean }) {
  const [mode, setMode] = useState<Mode>(invited ? "up" : "in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState("");

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    // Keeps an invite in the address when the student comes back from their email.
    const back = location.origin + location.search;
    const auth = supabase!.auth;
    const result =
      mode === "in" ? await auth.signInWithPassword({ email, password })
      : mode === "up" ? await auth.signUp({ email, password, options: { emailRedirectTo: back } })
      : await auth.resetPasswordForEmail(email, { redirectTo: back });
    setBusy(false);
    if (result.error) setError(explain(result.error.code));
    else if (mode === "up") setSent(`Open the link we sent to ${email} to finish creating your account.`);
    else if (mode === "forgot") setSent(`If ${email} has an account, a reset link is on its way.`);
  }
  const go = (m: Mode) => { setMode(m); setError(""); setSent(""); };

  if (sent) {
    return (
      <section className="auth">
        <div className="band"><h1>Check your email</h1></div>
        <p role="status">{sent}</p>
        <button className="link" onClick={() => go("in")}>Back to sign in</button>
      </section>
    );
  }
  return (
    <section className="auth">
      <div className="band">
        <h1>{invited ? "A friend wants to share timetables" : "See your friends' timetables"}</h1>
        <p>Sign in to add friends and find when you&apos;re all free.</p>
      </div>
      <form onSubmit={submit}>
        <h2>{COPY[mode].title}</h2>
        <label>Email<input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></label>
        {mode !== "forgot" && (
          <label>
            {mode === "up" ? "Password (at least 8 characters)" : "Password"}
            <input type="password" required minLength={mode === "up" ? 8 : undefined} autoComplete={mode === "up" ? "new-password" : "current-password"} value={password} onChange={(e) => setPassword(e.target.value)} />
          </label>
        )}
        {mode === "up" && (
          <p className="hint">Your name, student ID and timetable are saved to your account. Signed-in students can find you by name. Only friends you accept see your timetable, and nobody else sees your ID.</p>
        )}
        {error && <p className="error" role="alert">{error}</p>}
        <button className="primary" disabled={busy}>{busy ? "One moment…" : COPY[mode].button}</button>
      </form>
      <div className="actions">
        {mode !== "in" && <button className="link" onClick={() => go("in")}>I have an account</button>}
        {mode !== "up" && <button className="link" onClick={() => go("up")}>Create an account</button>}
        {mode === "in" && <button className="link" onClick={() => go("forgot")}>Forgot password</button>}
      </div>
    </section>
  );
}

export function NewPassword({ onDone }: { onDone: () => void }) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  async function submit(e: FormEvent) {
    e.preventDefault();
    const { error } = await supabase!.auth.updateUser({ password });
    if (error) setError(error.code === "same_password" ? "Choose a password you haven't used here before." : explain(error.code));
    else onDone();
  }
  return (
    <section className="auth">
      <div className="band"><h1>Choose a new password</h1></div>
      <form onSubmit={submit}>
        <label>New password (at least 8 characters)<input type="password" autoComplete="new-password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} /></label>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="primary">Save password</button>
      </form>
    </section>
  );
}
