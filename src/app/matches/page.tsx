"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  isFounderContact,
  isInvalidStartupEmail,
} from "@/lib/match";
import { getOrCreateProfileId } from "@/lib/profile-id";
import type { OutreachStatus, Startup } from "@/types";

type MatchStartup = Pick<
  Startup,
  | "id"
  | "name"
  | "company"
  | "email"
  | "email_confidence"
  | "smtp_status"
  | "role"
  | "hook"
  | "location"
  | "funding"
  | "funding_date"
  | "what"
  | "domain"
  | "website"
  | "founder_full_name"
  | "founder_title"
  | "sector"
  | "stage"
  | "is_india"
  | "contact_quality"
>;

type MatchResult = {
  startup: MatchStartup;
  outreach_id: string;
  status: OutreachStatus | null;
  score: number;
  reasons: string[];
};

type MatchFilters = {
  indiaOnly: boolean;
  foundersOnly: boolean;
  minimumScore: number;
  hideInvalidEmails: boolean;
};

const DEFAULT_FILTERS: MatchFilters = {
  indiaOnly: false,
  foundersOnly: false,
  minimumScore: 0,
  hideInvalidEmails: true,
};
const OUTREACH_STATUSES = new Set<string>([
  "new",
  "drafted",
  "test_sent",
  "sent",
  "followed_up",
  "replied",
  "skip",
]);

function isOutreachStatus(value: unknown): value is OutreachStatus {
  return typeof value === "string" && OUTREACH_STATUSES.has(value);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isNullableString(value: unknown): value is string | null {
  return typeof value === "string" || value === null;
}

function isMatchStartup(value: unknown): value is MatchStartup {
  if (!isRecord(value)) return false;
  return (
    typeof value.id === "string" &&
    isNullableString(value.name) &&
    isNullableString(value.company) &&
    isNullableString(value.email) &&
    isNullableString(value.email_confidence) &&
    isNullableString(value.smtp_status) &&
    isNullableString(value.role) &&
    isNullableString(value.hook) &&
    isNullableString(value.location) &&
    isNullableString(value.funding) &&
    isNullableString(value.funding_date) &&
    isNullableString(value.what) &&
    isNullableString(value.domain) &&
    isNullableString(value.website) &&
    isNullableString(value.founder_full_name) &&
    isNullableString(value.founder_title) &&
    isNullableString(value.sector) &&
    isNullableString(value.stage) &&
    (typeof value.is_india === "boolean" || value.is_india === null) &&
    isNullableString(value.contact_quality)
  );
}

function isMatchResult(value: unknown): value is MatchResult {
  return (
    isRecord(value) &&
    isMatchStartup(value.startup) &&
    typeof value.outreach_id === "string" &&
    (value.status === null || isOutreachStatus(value.status)) &&
    typeof value.score === "number" &&
    value.score >= 0 &&
    value.score <= 100 &&
    Array.isArray(value.reasons) &&
    value.reasons.every((reason) => typeof reason === "string")
  );
}

function isMatchList(
  value: unknown,
): value is { matches: MatchResult[] } {
  return (
    isRecord(value) &&
    Array.isArray(value.matches) &&
    value.matches.every(isMatchResult)
  );
}

function displayCompany(startup: MatchStartup): string {
  return startup.company?.trim() || startup.name?.trim() || "Startup";
}

function getWebsiteUrl(value: string | null): string | null {
  const website = value?.trim();
  if (!website) return null;

  try {
    const url = new URL(
      /^[a-z][a-z\d+.-]*:\/\//i.test(website)
        ? website
        : `https://${website}`,
    );
    return url.protocol === "http:" || url.protocol === "https:"
      ? url.toString()
      : null;
  } catch {
    return null;
  }
}

function MatchFilter({
  checked,
  label,
  onChange,
}: {
  checked: boolean;
  label: string;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="flex items-start gap-2.5 text-sm text-slate-700">
      <input
        className="mt-1 accent-accent"
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
      />
      <span>{label}</span>
    </label>
  );
}

export default function MatchesPage() {
  const [matches, setMatches] = useState<MatchResult[]>([]);
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    async function loadMatches() {
      try {
        const profileId = getOrCreateProfileId();
        const response = await fetch(
          `/api/matches?profileId=${encodeURIComponent(profileId)}`,
          { signal: controller.signal },
        );
        const result: unknown = await response.json();
        if (!response.ok) {
          const message =
            isRecord(result) && typeof result.error === "string"
              ? result.error
              : "Could not load startup matches.";
          throw new Error(message);
        }
        if (!isMatchList(result)) {
          throw new Error("The matches API returned an unexpected response.");
        }
        if (active) setMatches(result.matches);
      } catch (loadError) {
        if (active && !controller.signal.aborted) {
          setError(
            loadError instanceof Error
              ? loadError.message
              : "Could not load startup matches.",
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadMatches();
    return () => {
      active = false;
      controller.abort();
    };
  }, []);

  const visibleMatches = useMemo(
    () =>
      matches.filter(({ startup, score }) => {
        if (filters.indiaOnly && startup.is_india !== true) return false;
        if (filters.foundersOnly && !isFounderContact(startup)) return false;
        if (score < filters.minimumScore) return false;
        if (filters.hideInvalidEmails && isInvalidStartupEmail(startup)) {
          return false;
        }
        return true;
      }),
    [filters, matches],
  );

  function updateFilter<K extends keyof MatchFilters>(
    key: K,
    value: MatchFilters[K],
  ) {
    setFilters((current) => ({ ...current, [key]: value }));
  }

  return (
    <div className="mx-auto max-w-7xl px-5 pb-20 pt-10 sm:px-8 sm:pt-14">
      <header className="mb-8 max-w-3xl">
        <p className="text-sm font-semibold tracking-wide text-accent">
          Startup matches
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">
          Focus on the opportunities that fit.
        </h1>
        <p className="mt-3 text-base leading-7 text-slate-600">
          Matches are ranked against your saved profile. Scores and their
          supporting reasons are saved in your outreach tracker.
        </p>
      </header>

      <div className="grid items-start gap-6 lg:grid-cols-[270px_minmax(0,1fr)]">
        <aside className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-base font-semibold text-slate-900">Filters</h2>
            <button
              className="text-xs font-medium text-accent hover:underline"
              type="button"
              onClick={() => setFilters(DEFAULT_FILTERS)}
            >
              Reset
            </button>
          </div>
          <div className="mt-5 space-y-4">
            <MatchFilter
              checked={filters.indiaOnly}
              label="India only"
              onChange={(value) => updateFilter("indiaOnly", value)}
            />
            <MatchFilter
              checked={filters.foundersOnly}
              label="Founders only"
              onChange={(value) => updateFilter("foundersOnly", value)}
            />
            <MatchFilter
              checked={filters.hideInvalidEmails}
              label="Hide invalid emails"
              onChange={(value) => updateFilter("hideInvalidEmails", value)}
            />
            <label className="block border-t border-slate-100 pt-4 text-sm font-medium text-slate-700">
              Minimum score
              <span className="mt-1 block text-xs font-normal text-slate-500">
                {filters.minimumScore} / 100
              </span>
              <input
                className="mt-3 w-full accent-accent"
                type="range"
                min="0"
                max="100"
                step="5"
                value={filters.minimumScore}
                onChange={(event) =>
                  updateFilter("minimumScore", Number(event.target.value))
                }
              />
            </label>
          </div>
        </aside>

        <section aria-label="Ranked startup matches">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-slate-600" aria-live="polite">
              {loading
                ? "Loading matches…"
                : `${visibleMatches.length} of ${matches.length} startups`}
            </p>
          </div>

          {error ? (
            <div
              role="alert"
              className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900"
            >
              <p>{error}</p>
              {error.includes("Save a profile") ? (
                <Link
                  className="mt-3 inline-flex font-semibold text-accent hover:underline"
                  href="/profile"
                >
                  Go to your profile
                </Link>
              ) : null}
            </div>
          ) : null}

          {loading ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-500">
              Calculating profile matches…
            </div>
          ) : null}

          {!loading && !error && matches.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-6">
              <h2 className="font-semibold text-slate-900">
                No startups to match yet
              </h2>
              <p className="mt-2 text-sm leading-6 text-slate-600">
                Import startup rows to see how they compare with your profile.
              </p>
            </div>
          ) : null}

          {!loading &&
          !error &&
          matches.length > 0 &&
          visibleMatches.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
              No startups match these filters. Try lowering the minimum score
              or clearing a filter.
            </div>
          ) : null}

          <div className="space-y-4">
            {visibleMatches.map((match) => {
              const { startup } = match;
              const company = displayCompany(startup);
              const expanded = expandedId === startup.id;
              const websiteUrl = getWebsiteUrl(startup.website);
              return (
                <article
                  className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"
                  key={startup.id}
                >
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-lg font-semibold text-slate-900">
                          {company}
                        </h2>
                        {startup.is_india ? (
                          <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-800">
                            India
                          </span>
                        ) : null}
                        {isFounderContact(startup) ? (
                          <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">
                            Founder contact
                          </span>
                        ) : null}
                      </div>
                      <p className="mt-1 text-sm text-slate-600">
                        {startup.role?.trim() || "Role not listed"}
                      </p>
                      <p className="mt-3 text-sm text-slate-700">
                        {startup.funding?.trim() || "Funding details not listed"}
                        {startup.stage ? ` · ${startup.stage}` : ""}
                      </p>
                      <p className="mt-4 rounded-xl bg-slate-50 px-3.5 py-3 text-sm leading-6 text-slate-700">
                        <span className="font-semibold text-slate-900">
                          Why it matched:{" "}
                        </span>
                        {match.reasons[0] ??
                          "No specific profile matches were found."}
                      </p>
                    </div>
                    <div className="flex min-w-20 flex-col items-center rounded-xl bg-accent/5 px-4 py-3 text-center">
                      <span className="text-2xl font-semibold text-accent">
                        {match.score}
                      </span>
                      <span className="text-xs font-medium text-slate-600">
                        match score
                      </span>
                    </div>
                  </div>

                  {expanded ? (
                    <div className="mt-5 grid gap-4 border-t border-slate-100 pt-4 text-sm sm:grid-cols-2">
                      {startup.what ? (
                        <div className="sm:col-span-2">
                          <h3 className="font-medium text-slate-800">
                            Company overview
                          </h3>
                          <p className="mt-1 leading-6 text-slate-600">
                            {startup.what}
                          </p>
                        </div>
                      ) : null}
                      {startup.sector ? (
                        <p>
                          <span className="font-medium text-slate-800">
                            Sector:{" "}
                          </span>
                          <span className="text-slate-600">{startup.sector}</span>
                        </p>
                      ) : null}
                      {startup.location ? (
                        <p>
                          <span className="font-medium text-slate-800">
                            Location:{" "}
                          </span>
                          <span className="text-slate-600">{startup.location}</span>
                        </p>
                      ) : null}
                      {startup.email ? (
                        <p>
                          <span className="font-medium text-slate-800">
                            Contact email:{" "}
                          </span>
                          <span className="text-slate-600">{startup.email}</span>
                          {startup.smtp_status ? (
                            <span className="ml-2 text-xs text-slate-500">
                              ({startup.smtp_status})
                            </span>
                          ) : null}
                        </p>
                      ) : null}
                      {websiteUrl ? (
                        <a
                          className="font-medium text-accent hover:underline"
                          href={websiteUrl}
                          target="_blank"
                          rel="noreferrer"
                        >
                          Visit company website
                        </a>
                      ) : null}
                    </div>
                  ) : null}

                  <div className="mt-5 flex flex-wrap gap-2">
                    <button
                      className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
                      type="button"
                      aria-expanded={expanded}
                      onClick={() =>
                        setExpandedId(expanded ? null : startup.id)
                      }
                    >
                      {expanded ? "Hide" : "View"}
                    </button>
                    <Link
                      className="rounded-xl bg-accent px-4 py-2 text-sm font-semibold text-white transition hover:brightness-95"
                      href={`/emails?startupId=${encodeURIComponent(startup.id)}`}
                    >
                      Draft email
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
