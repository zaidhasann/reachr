"use client";

import { useState } from "react";
import {
  createEmailDraft,
  type EmailDraft,
  type EmailDraftFacts,
} from "@/lib/email-draft";

function isErrorResponse(value: unknown): value is { error: string } {
  return (
    typeof value === "object" &&
    value !== null &&
    "error" in value &&
    typeof value.error === "string"
  );
}

export default function StartupActions({
  startupId,
  draftFacts,
  initialDraftOpen,
}: {
  startupId: string;
  draftFacts: EmailDraftFacts | null;
  initialDraftOpen: boolean;
}) {
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [draftOpen, setDraftOpen] = useState(initialDraftOpen);
  const [draft, setDraft] = useState<EmailDraft | null>(() =>
    initialDraftOpen && draftFacts ? createEmailDraft(draftFacts) : null,
  );

  function toggleDraft() {
    setError("");
    if (!draftFacts) {
      setError("Open this page from Matches to load your saved profile.");
      return;
    }

    if (!draft) setDraft(createEmailDraft(draftFacts));
    setDraftOpen((open) => !open);
  }

  async function skipStartup() {
    setSaving(true);
    setMessage("");
    setError("");

    try {
      const response = await fetch(
        `/api/startup/${encodeURIComponent(startupId)}/skip`,
        { method: "POST" },
      );
      const result: unknown = await response.json();
      if (!response.ok) {
        throw new Error(
          isErrorResponse(result)
            ? result.error
            : "Could not mark this startup as skipped.",
        );
      }
      setMessage("This startup has been skipped.");
    } catch (skipError) {
      setError(
        skipError instanceof Error
          ? skipError.message
          : "Could not mark this startup as skipped.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      <div className="flex flex-wrap gap-2">
        <button
          className="rounded-xl bg-accent px-4 py-2.5 text-sm font-semibold text-white transition hover:brightness-95"
          type="button"
          onClick={toggleDraft}
        >
          Draft email
        </button>
        <button
          className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
          type="button"
          onClick={() => void skipStartup()}
          disabled={saving}
        >
          {saving ? "Saving…" : "Skip"}
        </button>
      </div>
      {draftOpen && draft ? (
        <section className="mt-5 space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
          <h3 className="text-sm font-semibold text-slate-900">
            Local draft preview
          </h3>
          <p className="text-xs leading-5 text-slate-600">
            This draft uses only saved profile and startup details. Nothing is
            sent.
          </p>
          <label className="block text-xs font-medium text-slate-700">
            Subject
            <input
              className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-normal text-slate-800"
              value={draft.subject}
              onChange={(event) =>
                setDraft({ ...draft, subject: event.target.value })
              }
            />
          </label>
          <label className="block text-xs font-medium text-slate-700">
            Message
            <textarea
              className="mt-1.5 min-h-56 w-full resize-y rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-normal leading-6 text-slate-800"
              value={draft.body}
              onChange={(event) =>
                setDraft({ ...draft, body: event.target.value })
              }
            />
          </label>
        </section>
      ) : null}
      {message ? (
        <p className="mt-3 text-sm text-emerald-700" role="status">
          {message}
        </p>
      ) : null}
      {error ? (
        <p className="mt-3 text-sm text-red-700" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
