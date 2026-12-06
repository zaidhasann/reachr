"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  getTrackerSummary,
  needsFollowUp,
  trackerToCsv,
  type TrackerRow,
} from "@/lib/tracker";
import type { OutreachStatus } from "@/types";

const STATUSES: OutreachStatus[] = [
  "new",
  "drafted",
  "test_sent",
  "sent",
  "followed_up",
  "replied",
  "skip",
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isStatus(value: unknown): value is OutreachStatus {
  return typeof value === "string" && STATUSES.some((status) => status === value);
}

function isNullableString(value: unknown): value is string | null {
  return typeof value === "string" || value === null;
}

function isTrackerRow(value: unknown): value is TrackerRow {
  if (!isRecord(value) || !isRecord(value.startup) && value.startup !== null) {
    return false;
  }
  const startupValid =
    value.startup === null ||
    (isNullableString(value.startup.company) &&
      isNullableString(value.startup.name) &&
      isNullableString(value.startup.email) &&
      isNullableString(value.startup.role));
  return (
    typeof value.id === "string" &&
    isNullableString(value.startup_id) &&
    isNullableString(value.subject) &&
    isNullableString(value.body) &&
    (value.status === null || isStatus(value.status)) &&
    isNullableString(value.sent_at) &&
    isNullableString(value.updated_at) &&
    (typeof value.score === "number" || value.score === null) &&
    isNullableString(value.notes) &&
    startupValid
  );
}

function isTrackerList(value: unknown): value is { rows: TrackerRow[] } {
  return (
    isRecord(value) &&
    Array.isArray(value.rows) &&
    value.rows.every(isTrackerRow)
  );
}

function readError(value: unknown, fallback: string): string {
  return isRecord(value) && typeof value.error === "string"
    ? value.error
    : fallback;
}

function displayCompany(row: TrackerRow): string {
  return row.startup?.company?.trim() || row.startup?.name?.trim() || "Startup";
}

function formatDate(value: string | null): string {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "—"
    : new Intl.DateTimeFormat(undefined, {
        dateStyle: "medium",
        timeStyle: "short",
      }).format(date);
}

function SummaryCard({ label, value }: { label: string; value: string | number }) {
  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <p className="text-sm text-slate-500">{label}</p>
      <p className="mt-2 text-2xl font-semibold text-slate-900">{value}</p>
    </article>
  );
}

function LoadingRows() {
  return (
    <div aria-label="Loading outreach" className="space-y-3" role="status">
      {[0, 1, 2, 3].map((row) => (
        <div
          key={row}
          className="h-16 animate-pulse rounded-xl bg-slate-200/70"
        />
      ))}
    </div>
  );
}

export default function TrackerPage() {
  const [rows, setRows] = useState<TrackerRow[]>([]);
  const [statusFilter, setStatusFilter] = useState("all");
  const [notesDrafts, setNotesDrafts] = useState<Record<string, string>>({});
  const [pendingIds, setPendingIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [toast, setToast] = useState<{
    kind: "success" | "error";
    message: string;
  } | null>(null);

  useEffect(() => {
    let active = true;
    async function loadRows() {
      try {
        const response = await fetch("/api/outreach");
        const result: unknown = await response.json();
        if (!response.ok) {
          throw new Error(readError(result, "Could not load outreach."));
        }
        if (!isTrackerList(result)) {
          throw new Error("The outreach API returned an unexpected response.");
        }
        if (active) setRows(result.rows);
      } catch (loadError) {
        if (active) {
          setError(
            loadError instanceof Error
              ? loadError.message
              : "Could not load outreach.",
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadRows();
    return () => {
      active = false;
    };
  }, []);

  const summary = useMemo(() => getTrackerSummary(rows), [rows]);
  const visibleRows = useMemo(
    () =>
      statusFilter === "all"
        ? rows
        : rows.filter((row) => row.status === statusFilter),
    [rows, statusFilter],
  );

  async function updateOutreach(
    id: string,
    changes: Partial<Pick<TrackerRow, "status" | "notes">>,
  ) {
    const previous = rows.find((row) => row.id === id);
    if (!previous) return;

    const optimisticChanges: Partial<TrackerRow> = {
      ...changes,
      ...(changes.status === "sent"
        ? { sent_at: new Date().toISOString() }
        : {}),
    };
    setToast(null);
    setPendingIds((current) => new Set(current).add(id));
    setRows((current) =>
      current.map((row) =>
        row.id === id ? { ...row, ...optimisticChanges } : row,
      ),
    );

    try {
      const response = await fetch(`/api/outreach/${encodeURIComponent(id)}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(changes),
      });
      const result: unknown = await response.json();
      if (!response.ok) {
        throw new Error(readError(result, "Could not update outreach."));
      }

      setRows((current) =>
        current.map((row) =>
          row.id === id
            ? {
                ...row,
                  ...optimisticChanges,
                updated_at: new Date().toISOString(),
              }
            : row,
        ),
      );
      if (typeof changes.notes === "string") {
        setNotesDrafts((current) => ({ ...current, [id]: changes.notes ?? "" }));
      }
      setToast({ kind: "success", message: "Outreach updated." });
    } catch (updateError) {
      setRows((current) =>
        current.map((row) => (row.id === id ? previous : row)),
      );
      setToast({
        kind: "error",
        message:
          updateError instanceof Error
            ? updateError.message
            : "Could not update outreach.",
      });
    } finally {
      setPendingIds((current) => {
        const next = new Set(current);
        next.delete(id);
        return next;
      });
    }
  }

  function exportCsv() {
    const blob = new Blob([trackerToCsv(visibleRows)], {
      type: "text/csv;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "reachr-outreach.csv";
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="mx-auto max-w-7xl px-5 pb-20 pt-10 sm:px-8 sm:pt-14">
      <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-3xl">
          <p className="text-sm font-semibold tracking-wide text-accent">
            Outreach tracker
          </p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">
            Keep every conversation moving.
          </h1>
          <p className="mt-3 text-base leading-7 text-slate-600">
            Track outreach status, follow-ups, and replies in one place.
          </p>
        </div>
        <button
          className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
          type="button"
          onClick={exportCsv}
          disabled={visibleRows.length === 0}
        >
          Export CSV
        </button>
      </header>

      <section
        aria-label="Outreach summary"
        className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5"
      >
        <SummaryCard label="Total" value={summary.total} />
        <SummaryCard label="Drafted" value={summary.drafted} />
        <SummaryCard label="Sent" value={summary.sent} />
        <SummaryCard label="Replied" value={summary.replied} />
        <SummaryCard label="Reply rate" value={`${summary.replyRate}%`} />
      </section>

      <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <h2 className="text-base font-semibold text-slate-900">
          Outreach funnel
        </h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          {[
            ["Drafted", summary.drafted],
            ["Sent", summary.sent],
            ["Replied", summary.replied],
          ].map(([label, count]) => (
            <div key={label}>
              <div className="mb-1.5 flex justify-between text-sm">
                <span className="text-slate-600">{label}</span>
                <span className="font-medium text-slate-900">{count}</span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-accent"
                  style={{
                    width: `${
                      summary.total > 0
                        ? (Number(count) / summary.total) * 100
                        : 0
                    }%`,
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      </section>

      {toast ? (
        <p
          className={`mt-5 rounded-xl px-4 py-3 text-sm ${
            toast.kind === "success"
              ? "bg-emerald-50 text-emerald-800"
              : "bg-red-50 text-red-800"
          }`}
          role={toast.kind === "success" ? "status" : "alert"}
        >
          {toast.message}
        </p>
      ) : null}
      {error ? (
        <div
          className="mt-6 rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900"
          role="alert"
        >
          {error}
          {error.includes("Supabase") ? (
            <Link
              className="ml-1 font-semibold text-accent hover:underline"
              href="/"
            >
              Return home
            </Link>
          ) : null}
        </div>
      ) : null}

      <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold text-slate-900">
            Outreach records
          </h2>
          <label className="flex items-center gap-2 text-sm text-slate-600">
            Filter by status
            <select
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/15"
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
            >
              <option value="all">All statuses</option>
              {STATUSES.map((status) => (
                <option key={status} value={status}>
                  {status.replace("_", " ")}
                </option>
              ))}
            </select>
          </label>
        </div>

        {loading ? (
          <LoadingRows />
        ) : rows.length === 0 ? (
          <div className="rounded-xl bg-slate-50 p-6 text-center">
            <h3 className="font-semibold text-slate-900">
              No outreach records yet
            </h3>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              Find a startup match to create your first record.
            </p>
            <Link
              className="mt-4 inline-flex rounded-xl bg-accent px-4 py-2.5 text-sm font-semibold text-white hover:brightness-95"
              href="/matches"
            >
              View matches
            </Link>
          </div>
        ) : visibleRows.length === 0 ? (
          <p className="rounded-xl bg-slate-50 p-5 text-sm text-slate-600">
            No outreach records have this status.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1000px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
                  <th className="pb-3 pr-4 font-medium">Company</th>
                  <th className="pb-3 pr-4 font-medium">Contact</th>
                  <th className="pb-3 pr-4 font-medium">Role</th>
                  <th className="pb-3 pr-4 font-medium">Status</th>
                  <th className="pb-3 pr-4 font-medium">Sent at</th>
                  <th className="pb-3 pr-4 font-medium">Last updated</th>
                  <th className="pb-3 pr-4 font-medium">Score</th>
                  <th className="pb-3 font-medium">Notes</th>
                </tr>
              </thead>
              <tbody>
                {visibleRows.map((row) => {
                  const company = displayCompany(row);
                  const busy = pendingIds.has(row.id);
                  const noteValue = notesDrafts[row.id] ?? row.notes ?? "";
                  return (
                    <tr
                      className="border-b border-slate-100 align-top last:border-0"
                      key={row.id}
                    >
                      <td className="py-4 pr-4">
                        {row.startup_id ? (
                          <Link
                            className="font-semibold text-slate-900 hover:text-accent"
                            href={`/startup/${encodeURIComponent(row.startup_id)}`}
                          >
                            {company}
                          </Link>
                        ) : (
                          <span className="font-semibold text-slate-900">
                            {company}
                          </span>
                        )}
                        {needsFollowUp(row.status, row.sent_at) ? (
                          <span className="mt-1 block w-fit rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-900">
                            Needs follow-up
                          </span>
                        ) : null}
                      </td>
                      <td className="py-4 pr-4 text-slate-700">
                        {row.startup?.email ?? "—"}
                      </td>
                      <td className="py-4 pr-4 text-slate-700">
                        {row.startup?.role ?? "—"}
                      </td>
                      <td className="py-4 pr-4">
                        <select
                          className="rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-sm capitalize text-slate-800 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/15 disabled:opacity-60"
                          aria-label={`Status for ${company}`}
                          value={row.status ?? "new"}
                          disabled={busy}
                          onChange={(event) => {
                            if (isStatus(event.target.value)) {
                              void updateOutreach(row.id, {
                                status: event.target.value,
                              });
                            }
                          }}
                        >
                          {STATUSES.map((status) => (
                            <option key={status} value={status}>
                              {status.replace("_", " ")}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-4 pr-4 text-slate-600">
                        {formatDate(row.sent_at)}
                      </td>
                      <td className="py-4 pr-4 text-slate-600">
                        {formatDate(row.updated_at)}
                      </td>
                      <td className="py-4 pr-4 font-medium text-slate-800">
                        {row.score ?? "—"}
                      </td>
                      <td className="py-4">
                        <textarea
                          className="min-h-16 w-52 resize-y rounded-lg border border-slate-200 px-2.5 py-2 text-sm text-slate-800 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/15 disabled:opacity-60"
                          aria-label={`Notes for ${company}`}
                          value={noteValue}
                          disabled={busy}
                          onChange={(event) =>
                            setNotesDrafts((current) => ({
                              ...current,
                              [row.id]: event.target.value,
                            }))
                          }
                          onBlur={() => {
                            if (noteValue !== (row.notes ?? "")) {
                              void updateOutreach(row.id, { notes: noteValue });
                            }
                          }}
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
