"use client";

import Link from "next/link";
import { useState } from "react";
import Toast from "@/components/toast";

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
  outreachId,
  profileId,
}: {
  startupId: string;
  outreachId: string | null;
  profileId: string | null;
}) {
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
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
        {outreachId && profileId ? (
          <Link
            className="rounded-xl bg-fire-gradient px-4 py-2.5 text-sm font-semibold text-slate-900 transition hover:brightness-95"
            href={`/emails/${encodeURIComponent(outreachId)}?profileId=${encodeURIComponent(profileId)}`}
          >
            Draft email
          </Link>
        ) : (
          <button
            className="rounded-xl bg-fire-gradient px-4 py-2.5 text-sm font-semibold text-slate-900 opacity-60"
            type="button"
            disabled
            title="Open this startup from Matches to create its outreach record."
          >
            Draft email
          </button>
        )}
        <button
          className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
          type="button"
          onClick={() => void skipStartup()}
          disabled={saving}
        >
          {saving ? "Saving…" : "Skip"}
        </button>
      </div>
      {message || error ? (
        <div className="fixed bottom-5 right-5 z-50 w-[min(100%-2.5rem,28rem)]">
          <Toast
            kind={error ? "error" : "success"}
            message={error || message}
            onDismiss={() => {
              setError("");
              setMessage("");
            }}
          />
        </div>
      ) : null}
    </div>
  );
}
