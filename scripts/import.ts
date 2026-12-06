import { loadEnvConfig } from "@next/env";
import * as XLSX from "xlsx";
import { extname, resolve } from "node:path";
import { createServiceRoleSupabaseClient } from "../src/lib/supabase";
import type { StartupInsert } from "../src/types";

const BATCH_SIZE = 50;

const TEXT_COLUMNS = [
  "name",
  "company",
  "role",
  "hook",
  "location",
  "funding",
  "what",
  "fit",
  "domain",
  "website",
  "founder_full_name",
  "founder_title",
  "email_type",
  "email_source_url",
  "email_confidence",
  "smtp_status",
  "other_contacts",
  "linkedin_company_url",
  "sector",
  "stage",
  "funding_date",
  "investors",
  "team_size",
  "careers_url",
  "company_source_url",
  "notes",
] as const;

type TextColumn = (typeof TEXT_COLUMNS)[number];
type ContactQuality = "founder" | "team" | "generic";
type SkipReason =
  | "missing_email"
  | "invalid_email"
  | "missing_domain"
  | "duplicate";
type EmailConfidence =
  | "high"
  | "medium"
  | "low"
  | "very_high"
  | "very_low"
  | "valid"
  | "invalid"
  | "unknown"
  | "catch_all"
  | "other"
  | "unset";
type SourceRow = Record<string, unknown>;
type ImportStartup = StartupInsert & {
  email: string;
  domain: string;
  contact_quality: ContactQuality;
  is_india: boolean;
};

type Summary = {
  total_rows: number;
  inserted: number;
  updated: number;
  skipped: number;
  skipped_by_reason: Record<SkipReason, number>;
  ignored_outreach_cells: { status: number; sent_at: number };
  by_contact_quality: Record<ContactQuality, number>;
  by_email_confidence: Record<EmailConfidence, number>;
};

const OUTREACH_COLUMNS = ["status", "sent_at"] as const;
const EMAIL_CONFIDENCE_VALUES = new Set<EmailConfidence>([
  "high",
  "medium",
  "low",
  "very_high",
  "very_low",
  "valid",
  "invalid",
  "unknown",
  "catch_all",
]);

function normalizeHeader(header: string): string {
  return header.trim().toLowerCase().replace(/[\s-]+/g, "_");
}

function normalizeSourceRow(row: SourceRow): SourceRow {
  return Object.fromEntries(
    Object.entries(row).map(([header, value]) => [
      normalizeHeader(header),
      typeof value === "string" ? value.trim() : value,
    ]),
  );
}

function toText(value: unknown, rowNumber: number, column: string): string | null {
  if (value == null) {
    return null;
  }

  if (typeof value === "string") {
    return value.trim() || null;
  }

  if (typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }

  throw new Error(`Unsupported value in "${column}" on input row ${rowNumber}.`);
}

function readText(
  row: SourceRow,
  column: string,
  rowNumber: number,
): string | null {
  if (!Object.prototype.hasOwnProperty.call(row, column)) {
    return null;
  }

  return toText(row[column], rowNumber, column);
}

function domainFromEmail(email: string): string | null {
  const atIndex = email.lastIndexOf("@");
  if (atIndex <= 0 || atIndex === email.length - 1) {
    return null;
  }

  const domain = email
    .slice(atIndex + 1)
    .toLowerCase()
    .replace(/\.$/, "");

  return /\s/.test(domain) ? null : domain || null;
}

function domainFromWebsite(website: string | null): string | null {
  if (!website) {
    return null;
  }

  const url = /^[a-z][a-z\d+.-]*:\/\//i.test(website)
    ? website
    : `https://${website}`;

  try {
    const hostname = new URL(url).hostname
      .toLowerCase()
      .replace(/^www\./, "")
      .replace(/\.$/, "");
    return hostname || null;
  } catch {
    return null;
  }
}

function parseBoolean(
  value: unknown,
  rowNumber: number,
): boolean | null {
  const text = toText(value, rowNumber, "mx_checked")?.toLowerCase();
  if (!text) {
    return null;
  }

  if (["true", "1", "yes", "y"].includes(text)) {
    return true;
  }

  if (["false", "0", "no", "n"].includes(text)) {
    return false;
  }

  throw new Error(`Invalid mx_checked value on input row ${rowNumber}.`);
}

function parseFoundedYear(
  value: unknown,
  rowNumber: number,
): number | null | undefined {
  const text = toText(value, rowNumber, "founded_year");
  if (text === null) {
    return null;
  }

  if (text === "") {
    return null;
  }

  if (!/^\d+$/.test(text)) {
    throw new Error(`Invalid founded_year value on input row ${rowNumber}.`);
  }

  const year = Number(text);
  if (!Number.isSafeInteger(year)) {
    throw new Error(`Invalid founded_year value on input row ${rowNumber}.`);
  }

  return year;
}

function getContactQuality(role: string | null): ContactQuality {
  const normalizedRole = role?.toLowerCase() ?? "";
  if (/(^|[^a-z])(co-founder|founder)(?=$|[^a-z])/.test(normalizedRole)) {
    return "founder";
  }

  if (normalizedRole.includes("team member")) {
    return "team";
  }

  return "generic";
}

function normalizeStartup(
  source: SourceRow,
  rowNumber: number,
):
  | { startup: ImportStartup; skipReason?: never }
  | { startup?: never; skipReason: Exclude<SkipReason, "duplicate"> } {
  const row = normalizeSourceRow(source);
  const email = readText(row, "email", rowNumber)?.toLowerCase() ?? null;
  if (!email) {
    return { skipReason: "missing_email" };
  }
  if (!/^[^\s@,;<>]+@[^\s@,;<>]+$/.test(email)) {
    return { skipReason: "invalid_email" };
  }

  const website = readText(row, "website", rowNumber);
  const sourceDomain = readText(row, "domain", rowNumber);
  const domain =
    domainFromWebsite(sourceDomain) ??
    domainFromEmail(email) ??
    domainFromWebsite(website);
  if (!domain) {
    return { skipReason: "missing_domain" };
  }

  const textValues: Partial<Record<TextColumn, string | null>> = {};
  for (const column of TEXT_COLUMNS) {
    if (Object.prototype.hasOwnProperty.call(row, column)) {
      textValues[column] = readText(row, column, rowNumber);
    }
  }

  const startup: ImportStartup = {
    ...textValues,
    email,
    domain,
    contact_quality: getContactQuality(readText(row, "role", rowNumber)),
    is_india:
      readText(row, "location", rowNumber)?.toLowerCase().includes("india") ??
      false,
  };

  if (Object.prototype.hasOwnProperty.call(row, "mx_checked")) {
    const mxChecked = parseBoolean(row.mx_checked, rowNumber);
    startup.mx_checked = mxChecked;
  }

  if (Object.prototype.hasOwnProperty.call(row, "founded_year")) {
    startup.founded_year = parseFoundedYear(row.founded_year, rowNumber);
  }

  return { startup };
}

function getRowKey(row: { domain: string; email: string }): string {
  return JSON.stringify([row.domain, row.email]);
}

function readInputRows(filePath: string): SourceRow[] {
  const extension = extname(filePath).toLowerCase();
  if (extension !== ".xlsx" && extension !== ".csv") {
    throw new Error("Input must be an .xlsx or .csv file.");
  }

  const workbook = XLSX.readFile(filePath, { raw: false });
  const sheetName = workbook.SheetNames.includes("Outreach")
    ? "Outreach"
    : workbook.SheetNames[0];
  if (!sheetName) {
    throw new Error("The input file does not contain a worksheet.");
  }

  const worksheet = workbook.Sheets[sheetName];
  return XLSX.utils.sheet_to_json<SourceRow>(worksheet, {
    defval: null,
    raw: false,
  });
}

function prepareRows(rows: SourceRow[]): {
  rows: ImportStartup[];
  skippedByReason: Record<SkipReason, number>;
} {
  const seen = new Set<string>();
  const preparedRows: ImportStartup[] = [];
  const skippedByReason: Record<SkipReason, number> = {
    missing_email: 0,
    invalid_email: 0,
    missing_domain: 0,
    duplicate: 0,
  };

  rows.forEach((row, index) => {
    const result = normalizeStartup(row, index + 2);
    if (!result.startup) {
      skippedByReason[result.skipReason] += 1;
      return;
    }

    const startup = result.startup;
    const key = getRowKey(startup);
    if (seen.has(key)) {
      skippedByReason.duplicate += 1;
      return;
    }

    seen.add(key);
    preparedRows.push(startup);
  });

  return { rows: preparedRows, skippedByReason };
}

function validateColumns(rows: SourceRow[]): void {
  const startupColumns = new Set<string>([
    ...TEXT_COLUMNS,
    "email",
    "mx_checked",
    "founded_year",
  ]);
  const columns = new Set(
    rows.flatMap((row) => Object.keys(normalizeSourceRow(row))),
  );
  const unknownColumns = Array.from(columns)
    .filter(
      (column) =>
        !startupColumns.has(column) &&
        !OUTREACH_COLUMNS.some((outreachColumn) => outreachColumn === column),
    )
    .sort();

  if (unknownColumns.length > 0) {
    throw new Error(`Unsupported input columns: ${unknownColumns.join(", ")}.`);
  }
}

function countIgnoredOutreachCells(
  rows: SourceRow[],
): { status: number; sent_at: number } {
  const counts = { status: 0, sent_at: 0 };
  rows.forEach((source, index) => {
    const row = normalizeSourceRow(source);
    for (const column of OUTREACH_COLUMNS) {
      if (readText(row, column, index + 2) !== null) {
        counts[column] += 1;
      }
    }
  });
  return counts;
}

function getEmailConfidence(value: string | null): EmailConfidence {
  if (!value) {
    return "unset";
  }
  const normalized = value.toLowerCase().replace(/[\s-]+/g, "_");
  return EMAIL_CONFIDENCE_VALUES.has(normalized as EmailConfidence)
    ? (normalized as EmailConfidence)
    : "other";
}

function chunks<T>(values: T[], size: number): T[][] {
  const result: T[][] = [];
  for (let index = 0; index < values.length; index += size) {
    result.push(values.slice(index, index + size));
  }
  return result;
}

async function upsertRows(
  rows: ImportStartup[],
  summary: Summary,
): Promise<void> {
  const supabase = createServiceRoleSupabaseClient();

  for (const batch of chunks(rows, BATCH_SIZE)) {
    const emails = Array.from(new Set(batch.map((row) => row.email)));
    const { data: existingRows, error: lookupError } = await supabase
      .from("startups")
      .select("domain,email")
      .in("email", emails);

    if (lookupError) {
      throw new Error(
        `Could not check existing startups${lookupError.code ? ` (${lookupError.code})` : ""}.`,
      );
    }

    const existingKeys = new Set(
      (existingRows ?? [])
        .filter(
          (row): row is { domain: string; email: string } =>
            row.domain !== null && row.email !== null,
        )
        .map(getRowKey),
    );

    const { data: upsertedRows, error: upsertError } = await supabase
      .from("startups")
      .upsert(batch, { onConflict: "domain,email" })
      .select("domain,email");

    if (upsertError) {
      throw new Error(
        `Could not upsert startups${upsertError.code ? ` (${upsertError.code})` : ""}.`,
      );
    }

    if (!upsertedRows || upsertedRows.length !== batch.length) {
      throw new Error("Supabase returned an unexpected number of upserted rows.");
    }

    for (const row of batch) {
      if (existingKeys.has(getRowKey(row))) {
        summary.updated += 1;
      } else {
        summary.inserted += 1;
      }

      summary.by_contact_quality[row.contact_quality] += 1;
      summary.by_email_confidence[
        getEmailConfidence(row.email_confidence ?? null)
      ] += 1;
    }
  }
}

function printSummary(summary: Summary): void {
  console.log(JSON.stringify(summary, null, 2));
}

async function main(): Promise<void> {
  const inputPath = process.argv[2];
  if (!inputPath) {
    throw new Error("Usage: npx tsx scripts/import.ts <path>");
  }

  loadEnvConfig(process.cwd());
  const rows = readInputRows(resolve(inputPath));
  validateColumns(rows);
  const prepared = prepareRows(rows);
  const skipped = Object.values(prepared.skippedByReason).reduce(
    (total, count) => total + count,
    0,
  );
  const summary: Summary = {
    total_rows: rows.length,
    inserted: 0,
    updated: 0,
    skipped,
    skipped_by_reason: prepared.skippedByReason,
    ignored_outreach_cells: countIgnoredOutreachCells(rows),
    by_contact_quality: { founder: 0, team: 0, generic: 0 },
    by_email_confidence: {
      high: 0,
      medium: 0,
      low: 0,
      very_high: 0,
      very_low: 0,
      valid: 0,
      invalid: 0,
      unknown: 0,
      catch_all: 0,
      other: 0,
      unset: 0,
    },
  };

  if (prepared.rows.length > 0) {
    await upsertRows(prepared.rows, summary);
  }

  printSummary(summary);
}

main().catch((error: unknown) => {
  let message = error instanceof Error ? error.message : "Unexpected import error.";
  message = message.replace(/[^\s,;<>"]+@[^\s,;<>"]+/g, "[redacted email]");
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (serviceRoleKey) {
    message = message.split(serviceRoleKey).join("[redacted credential]");
  }
  console.error("Import failed:", message);
  process.exitCode = 1;
});
