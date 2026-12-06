import { resolveMx } from "node:dns/promises";
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { loadEnvConfig } from "@next/env";
import { createServiceRoleSupabaseClient } from "../src/lib/supabase";
import type { Startup } from "../src/types";

const LOOKUP_TIMEOUT_MS = 5_000;
const DOMAIN_DELAY_MS = 1_000;
const MAX_CONCURRENCY = 5;
const UPDATE_BATCH_SIZE = 50;
const REPORT_PATH = resolve(process.cwd(), "data/verify-report.json");

type SmtpStatus = "valid" | "invalid" | "catch_all" | "unknown" | "no_mx";
type StartupToVerify = Pick<Startup, "id" | "domain" | "email">;
type DomainGroup = {
  domain: string | null;
  startups: StartupToVerify[];
};

type VerificationReport = {
  generated_at: string;
  total: number;
  counts_by_status: Record<SmtpStatus, number>;
  mx_records_found: number;
  mx_hit_rate_percentage: number;
  mx_lookup_errors: number;
  update_errors: number;
  smtp_rcpt_checks_performed: false;
};

function delay(milliseconds: number): Promise<void> {
  return new Promise((resolveDelay) => setTimeout(resolveDelay, milliseconds));
}

function normalizeDomain(value: string | null): string | null {
  const domain = value?.trim();
  if (!domain) {
    return null;
  }

  const url = /^[a-z][a-z\d+.-]*:\/\//i.test(domain)
    ? domain
    : `https://${domain}`;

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

function getErrorCode(error: unknown): string | undefined {
  if (typeof error !== "object" || error === null || !("code" in error)) {
    return undefined;
  }

  return typeof error.code === "string" ? error.code : undefined;
}

async function resolveMxWithTimeout(domain: string) {
  let timeout: ReturnType<typeof setTimeout> | undefined;
  const timedOut = new Promise<never>((_, reject) => {
    timeout = setTimeout(
      () => reject(Object.assign(new Error("MX lookup timed out."), { code: "ETIMEOUT" })),
      LOOKUP_TIMEOUT_MS,
    );
  });

  try {
    return await Promise.race([resolveMx(domain), timedOut]);
  } finally {
    if (timeout) {
      clearTimeout(timeout);
    }
  }
}

function groupByDomain(startups: StartupToVerify[]): DomainGroup[] {
  const groups = new Map<string, DomainGroup>();

  for (const startup of startups) {
    const domain = normalizeDomain(startup.domain);
    const key = domain ?? "";
    const group = groups.get(key) ?? { domain, startups: [] };
    group.startups.push(startup);
    groups.set(key, group);
  }

  return Array.from(groups.values());
}

function chunks<T>(values: T[], size: number): T[][] {
  const result: T[][] = [];
  for (let index = 0; index < values.length; index += size) {
    result.push(values.slice(index, index + size));
  }
  return result;
}

async function loadUncheckedStartups() {
  const supabase = createServiceRoleSupabaseClient();
  const startups: StartupToVerify[] = [];
  const pageSize = 1_000;
  let offset = 0;

  while (true) {
    const { data, error } = await supabase
      .from("startups")
      .select("id,domain,email")
      .eq("mx_checked", false)
      .range(offset, offset + pageSize - 1);

    if (error) {
      throw new Error(`Could not load unchecked startups: ${error.message}`);
    }

    const page = data ?? [];
    startups.push(...page);
    if (page.length < pageSize) {
      return { supabase, startups };
    }

    offset += pageSize;
  }
}

async function updateGroupStatus(
  supabase: ReturnType<typeof createServiceRoleSupabaseClient>,
  group: DomainGroup,
  status: SmtpStatus,
  report: VerificationReport,
): Promise<void> {
  for (const batch of chunks(group.startups, UPDATE_BATCH_SIZE)) {
    let updatedCount = 0;
    try {
      const { data, error } = await supabase
        .from("startups")
        .update({ mx_checked: true, smtp_status: status })
        .in(
          "id",
          batch.map((startup) => startup.id),
        )
        .select("id");

      if (error) {
        report.update_errors += batch.length;
        console.error(`Could not update verification status: ${error.message}`);
        continue;
      }

      updatedCount = data?.length ?? 0;
    } catch (error) {
      report.update_errors += batch.length;
      console.error("Could not update verification status:", error);
      continue;
    }

    report.update_errors += batch.length - updatedCount;
    if (updatedCount !== batch.length) {
      console.error(
        `Expected to update ${batch.length} startup rows, updated ${updatedCount}.`,
      );
    }
  }
}

async function verifyGroup(
  supabase: ReturnType<typeof createServiceRoleSupabaseClient>,
  group: DomainGroup,
  report: VerificationReport,
): Promise<void> {
  let status: SmtpStatus = "unknown";
  let hasMx = false;

  if (group.domain) {
    try {
      const records = await resolveMxWithTimeout(group.domain);
      hasMx = records.some((record) => record.exchange !== ".");
      status = hasMx ? "unknown" : "no_mx";
    } catch (error) {
      const code = getErrorCode(error);
      if (code === "ENODATA" || code === "ENOTFOUND" || code === "EAI_NONAME") {
        status = "no_mx";
      } else {
        report.mx_lookup_errors += group.startups.length;
      }
    }
  } else {
    report.mx_lookup_errors += group.startups.length;
  }

  await delay(DOMAIN_DELAY_MS);

  report.counts_by_status[status] += group.startups.length;
  if (hasMx) {
    report.mx_records_found += group.startups.length;
  }

  await updateGroupStatus(supabase, group, status, report);
}

async function runWithConcurrency(
  groups: DomainGroup[],
  concurrency: number,
  worker: (group: DomainGroup) => Promise<void>,
): Promise<void> {
  let nextIndex = 0;
  const workerCount = Math.min(groups.length, concurrency);
  const workers = Array.from({ length: workerCount }, async () => {
    while (nextIndex < groups.length) {
      const group = groups[nextIndex];
      nextIndex += 1;
      await worker(group);
    }
  });

  await Promise.all(workers);
}

async function saveReport(report: VerificationReport): Promise<void> {
  await mkdir(dirname(REPORT_PATH), { recursive: true });
  await writeFile(REPORT_PATH, `${JSON.stringify(report, null, 2)}\n`, "utf8");
}

async function main(): Promise<void> {
  loadEnvConfig(process.cwd());
  if (process.env.ENABLE_SMTP?.trim().toLowerCase() === "true") {
    console.warn(
      "ENABLE_SMTP is ignored: this verifier performs DNS MX checks only.",
    );
  }

  const { supabase, startups } = await loadUncheckedStartups();
  const report: VerificationReport = {
    generated_at: new Date().toISOString(),
    total: startups.length,
    counts_by_status: {
      valid: 0,
      invalid: 0,
      catch_all: 0,
      unknown: 0,
      no_mx: 0,
    },
    mx_records_found: 0,
    mx_hit_rate_percentage: 0,
    mx_lookup_errors: 0,
    update_errors: 0,
    smtp_rcpt_checks_performed: false,
  };

  await runWithConcurrency(
    groupByDomain(startups),
    MAX_CONCURRENCY,
    (group) => verifyGroup(supabase, group, report),
  );

  report.mx_hit_rate_percentage =
    report.total === 0
      ? 0
      : Number(((report.mx_records_found / report.total) * 100).toFixed(2));

  await saveReport(report);
  console.log(JSON.stringify(report, null, 2));
}

main().catch((error: unknown) => {
  console.error("Verification failed:", error);
  process.exitCode = 1;
});
