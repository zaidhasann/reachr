"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { getOrCreateProfileId } from "@/lib/profile-id";
import type { TrackerRow } from "@/lib/tracker";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isEmailList(value: unknown): value is { rows: TrackerRow[] } {
  return (
    isRecord(value) &&
    Array.isArray(value.rows) &&
    value.rows.every((row) => {
      if (!isRecord(row)) return false;
      const startup = row.startup;
      return (
        typeof row.id === "string" &&
        (typeof row.subject === "string" || row.subject === null) &&
        (typeof row.body === "string" || row.body === null) &&
        (startup === null ||
          (isRecord(startup) &&
            (typeof startup.company === "string" ||
              startup.company === null) &&
            (typeof startup.name === "string" || startup.name === null)))
      );
    })
  );
}

function statusLabel(status: TrackerRow["status"]): string {
  return (status ?? "new").replace("_", " ");
}

export default function EmailsPage() {
  const [rows, setRows] = useState<TrackerRow[]>([]);
  const [profileId, setProfileId] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    async function loadDrafts() {
      try {
        const id = getOrCreateProfileId();
        const response = await fetch("/api/outreach");
        const result: unknown = await response.json();
        if (!response.ok) {
          throw new Error(
            isRecord(result) && typeof result.error === "string"
              ? result.error
              : "Could not load email drafts.",
          );
        }
        if (!isEmailList(result)) {
          throw new Error("The outreach API returned an unexpected response.");
        }
        if (active) {
          setProfileId(id);
          setRows(result.rows.filter(({ subject, body }) => subject || body));
        }
      } catch (loadError) {
        if (active) {
          setError(
            loadError instanceof Error
              ? loadError.message
              : "Could not load email drafts.",
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadDrafts();
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="mx-auto max-w-5xl px-5 pb-20 pt-10 sm:px-8 sm:pt-14">
      <header className="mb-8 max-w-3xl">
        <p className="text-sm font-semibold tracking-wide text-fire">
          Email review
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">
          Your outreach drafts.
        </h1>
        <p className="mt-3 text-base leading-7 text-slate-600">
          Review, edit, and test-send a message to your configured test inbox.
        </p>
      </header>

      {error ? (
        <p
          className="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-800"
          role="alert"
        >
          {error}
        </p>
      ) : null}
      {loading ? (
        <div className="space-y-3" aria-label="Loading drafts" role="status">
          {[0, 1, 2].map((item) => (
            <div
              key={item}
              className="h-20 animate-pulse rounded-2xl bg-slate-200/70"
            />
          ))}
        </div>
      ) : null}
      {!loading && !error && rows.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-7 text-center shadow-sm">
          <h2 className="text-lg font-semibold text-slate-900">
            No drafts to review yet
          </h2>
          <p className="mt-2 text-sm leading-6 text-slate-600">
            Open a match to create a draft from confirmed profile and startup
            facts.
          </p>
          <Link
            className="mt-5 inline-flex rounded-xl bg-fire-gradient px-4 py-2.5 text-sm font-semibold text-slate-900 hover:brightness-95"
            href="/matches"
          >
            View matches
          </Link>
        </div>
      ) : null}
      {!loading && rows.length > 0 ? (
        <div className="space-y-3">
          {rows.map((row) => (
            <Link
              key={row.id}
              className="block rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-pink-300 hover:shadow-md"
              href={`/emails/${encodeURIComponent(row.id)}?profileId=${encodeURIComponent(profileId)}`}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="font-semibold text-slate-900">
                    {row.startup?.company ||
                      row.startup?.name ||
                      "Startup"}
                  </h2>
                  <p className="mt-1 text-sm text-slate-600">
                    {row.subject || "Untitled draft"}
                  </p>
                </div>
                <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium capitalize text-slate-700">
                  {statusLabel(row.status)}
                </span>
              </div>
            </Link>
          ))}
        </div>
      ) : null}
    </div>
  );
}
