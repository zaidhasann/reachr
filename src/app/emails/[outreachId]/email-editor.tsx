"use client";

import Link from "next/link";
import { useState } from "react";
import type { UsedFact } from "@/lib/email";

type EmailEditorProps = {
  outreachId: string;
  initialSubject: string;
  initialBody: string;
  factsUsed: UsedFact[];
  hasProfile: boolean;
};

function isErrorResponse(value: unknown): value is { error: string } {
  return (
    typeof value === "object" &&
    value !== null &&
    "error" in value &&
    typeof value.error === "string"
  );
}

function countWords(value: string): number {
  return value.trim().split(/\s+/).filter(Boolean).length;
}

export default function EmailEditor({
  outreachId,
  initialSubject,
  initialBody,
  factsUsed,
  hasProfile,
}: EmailEditorProps) {
  const [subject, setSubject] = useState(initialSubject);
  const [body, setBody] = useState(initialBody);
  const [busyAction, setBusyAction] = useState("");
  const [toast, setToast] = useState<{
    kind: "success" | "error";
    message: string;
  } | null>(null);

  async function sendRequest(
    action: "save" | "test" | "manual",
  ): Promise<void> {
    setBusyAction(action);
    setToast(null);

    try {
      const response =
        action === "test"
          ? await fetch("/api/send", {
              method: "POST",
              headers: { "content-type": "application/json" },
              body: JSON.stringify({ outreachId, subject, body }),
            })
          : await fetch(`/api/outreach/${encodeURIComponent(outreachId)}`, {
              method: "PATCH",
              headers: { "content-type": "application/json" },
              body: JSON.stringify({
                subject,
                body,
                ...(action === "save"
                  ? { status: "drafted" }
                  : { status: "sent" }),
              }),
            });
      const result: unknown = await response.json();
      if (!response.ok) {
        throw new Error(
          isErrorResponse(result)
            ? result.error
            : "Could not update the email.",
        );
      }

      const successMessage =
        action === "save"
          ? "Draft saved."
          : action === "test"
            ? "Test email sent to your configured test recipient."
            : "Marked as sent manually. No email was sent.";
      setToast({ kind: "success", message: successMessage });
    } catch (requestError) {
      setToast({
        kind: "error",
        message:
          requestError instanceof Error
            ? requestError.message
            : "Could not update the email.",
      });
    } finally {
      setBusyAction("");
    }
  }

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(260px,0.7fr)]">
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
        <div
          className="mb-6 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-950"
          role="note"
        >
          Demo mode: emails are only sent to your own inbox.
        </div>
        {!hasProfile ? (
          <div className="mb-5 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm leading-6 text-slate-700">
            No saved profile was loaded. Add and confirm profile facts before
            generating fact-based copy. Existing saved drafts can still be
            edited.
            <Link
              className="ml-1 font-semibold text-accent hover:underline"
              href="/profile"
            >
              Open Profile
            </Link>
          </div>
        ) : null}
        <label className="block text-sm font-medium text-slate-700">
          Subject
          <input
            className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm text-slate-900 outline-none transition focus:border-accent focus:ring-2 focus:ring-accent/15"
            value={subject}
            onChange={(event) => setSubject(event.target.value)}
            maxLength={200}
          />
        </label>
        <label className="mt-5 block text-sm font-medium text-slate-700">
          Email body
          <textarea
            className="mt-2 min-h-80 w-full resize-y rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm leading-7 text-slate-900 outline-none transition focus:border-accent focus:ring-2 focus:ring-accent/15"
            value={body}
            onChange={(event) => setBody(event.target.value)}
            maxLength={30_000}
          />
          <span className="mt-1 block text-right text-xs font-normal text-slate-500">
            {countWords(body)} words
          </span>
        </label>
        <div className="mt-6 flex flex-wrap gap-2">
          <button
            className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
            type="button"
            disabled={Boolean(busyAction)}
            onClick={() => void sendRequest("save")}
          >
            {busyAction === "save" ? "Saving…" : "Save draft"}
          </button>
          <button
            className="rounded-xl bg-accent px-4 py-2.5 text-sm font-semibold text-white transition hover:brightness-95 disabled:opacity-60"
            type="button"
            disabled={Boolean(busyAction)}
            onClick={() => void sendRequest("test")}
          >
            {busyAction === "test" ? "Sending test…" : "Send test to myself"}
          </button>
          <button
            className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
            type="button"
            disabled={Boolean(busyAction)}
            onClick={() => void sendRequest("manual")}
          >
            {busyAction === "manual"
              ? "Updating…"
              : "Mark as sent manually"}
          </button>
        </div>
        {toast ? (
          <p
            className={`mt-4 rounded-xl px-4 py-3 text-sm ${
              toast.kind === "success"
                ? "bg-emerald-50 text-emerald-800"
                : "bg-red-50 text-red-800"
            }`}
            role={toast.kind === "success" ? "status" : "alert"}
          >
            {toast.message}
          </p>
        ) : null}
      </section>

      <aside className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <h2 className="text-lg font-semibold text-slate-900">Facts used</h2>
        <p className="mt-2 text-sm leading-6 text-slate-600">
          The generated copy uses only these saved profile and startup facts.
        </p>
        {factsUsed.length > 0 ? (
          <ul className="mt-5 space-y-4">
            {factsUsed.map(({ label, value }) => (
              <li key={`${label}-${value}`}>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  {label}
                </p>
                <p className="mt-1 break-words text-sm leading-6 text-slate-800">
                  {value}
                </p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-5 rounded-xl bg-slate-50 p-4 text-sm leading-6 text-slate-600">
            No generated facts are available for this draft. Open it from
            Matches with a saved profile to generate grounded copy.
          </p>
        )}
        <p className="mt-5 border-t border-slate-100 pt-4 text-xs leading-5 text-slate-500">
          Drafts can be edited. Test sending always targets TEST_RECIPIENT and
          never the startup contact.
        </p>
      </aside>
    </div>
  );
}
