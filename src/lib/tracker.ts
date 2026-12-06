import type { Outreach, OutreachStatus, Startup } from "@/types";

export type TrackerRow = Outreach & {
  startup: Pick<Startup, "company" | "name" | "email" | "role"> | null;
};

export type TrackerSummary = {
  total: number;
  drafted: number;
  sent: number;
  replied: number;
  replyRate: number;
};

export function getTrackerSummary(rows: TrackerRow[]): TrackerSummary {
  const drafted = rows.filter(({ status }) => status === "drafted").length;
  const sent = rows.filter(
    ({ status }) =>
      status === "sent" ||
      status === "followed_up" ||
      status === "replied",
  ).length;
  const replied = rows.filter(({ status }) => status === "replied").length;
  return {
    total: rows.length,
    drafted,
    sent,
    replied,
    replyRate: sent === 0 ? 0 : Math.round((replied / sent) * 100),
  };
}

export function needsFollowUp(
  status: OutreachStatus | null,
  sentAt: string | null,
  now: Date = new Date(),
): boolean {
  if (status !== "sent" || !sentAt) return false;
  const sentTimestamp = Date.parse(sentAt);
  return (
    !Number.isNaN(sentTimestamp) &&
    now.getTime() - sentTimestamp > 5 * 24 * 60 * 60 * 1000
  );
}

function csvCell(value: string | number | null): string {
  let text = value === null ? "" : String(value);
  if (/^\s*[=+\-@]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

export function trackerToCsv(rows: TrackerRow[]): string {
  const header = [
    "Company",
    "Contact",
    "Role",
    "Status",
    "Sent at",
    "Last updated",
    "Score",
    "Notes",
  ];
  const records = rows.map(({ startup, status, sent_at, updated_at, score, notes }) => [
    startup?.company || startup?.name || "Startup",
    startup?.email ?? null,
    startup?.role ?? null,
    status,
    sent_at,
    updated_at,
    score,
    notes,
  ]);
  return [header, ...records]
    .map((record) => record.map(csvCell).join(","))
    .join("\r\n");
}
