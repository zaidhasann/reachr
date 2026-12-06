"use client";

import { useState } from "react";
import { createBrowserSupabaseClient } from "@/lib/supabase-browser";

export default function LoginForm({
  nextPath,
  callbackError,
}: {
  nextPath: string;
  callbackError: string;
}) {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState(callbackError);
  const [sending, setSending] = useState(false);

  async function sendSignInLink(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    setError("");
    setSending(true);

    try {
      const supabase = createBrowserSupabaseClient();
      const redirectTo = new URL("/auth/callback", window.location.origin);
      redirectTo.searchParams.set("next", nextPath);
      const { error: signInError } = await supabase.auth.signInWithOtp({
        email: email.trim(),
        options: { emailRedirectTo: redirectTo.toString() },
      });
      if (signInError) throw signInError;
      setMessage("If sign-in is available for this address, a link is on its way.");
    } catch (signInError) {
      console.error("Could not send a Supabase sign-in link", signInError);
      setError(
        signInError instanceof Error
          ? signInError.message
          : "Could not send a sign-in link. Please try again.",
      );
    } finally {
      setSending(false);
    }
  }

  return (
    <form className="mt-7 space-y-4" onSubmit={sendSignInLink}>
      <label className="block text-sm font-medium text-slate-700">
        Email address
        <input
          autoComplete="email"
          className="mt-2 min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 outline-none transition focus:border-accent focus:ring-2 focus:ring-accent/15"
          type="email"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
      </label>
      {message ? (
        <p className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm leading-6 text-emerald-900" role="status">
          {message}
        </p>
      ) : null}
      {error ? (
        <p className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm leading-6 text-red-800" role="alert">
          {error}
        </p>
      ) : null}
      <button
        className="w-full rounded-xl bg-fire-button px-4 py-3 text-sm font-semibold text-slate-900 transition hover:brightness-95 disabled:cursor-wait disabled:opacity-60"
        disabled={sending}
        type="submit"
      >
        {sending ? "Sending link…" : "Email me a sign-in link"}
      </button>
    </form>
  );
}
