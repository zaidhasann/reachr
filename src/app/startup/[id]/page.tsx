import Link from "next/link";
import { notFound } from "next/navigation";
import StartupActions from "./startup-actions";
import {
  scoreStartupDetailed,
  type ScoreBreakdown,
} from "@/lib/match";
import type { EmailDraftFacts } from "@/lib/email-draft";
import { isProfileId, isUuid } from "@/lib/profile-id";
import { createServerSupabaseClient } from "@/lib/supabase";
import type { Json, Profile } from "@/types";

export const dynamic = "force-dynamic";

type StartupPageProps = {
  params: { id: string };
  searchParams: { profileId?: string | string[]; draft?: string | string[] };
};

const BREAKDOWN_ITEMS: Array<{
  key: keyof ScoreBreakdown;
  label: string;
  maximum: number;
}> = [
  { key: "contact_quality", label: "Contact quality", maximum: 25 },
  { key: "email_status", label: "Email status", maximum: 15 },
  { key: "india", label: "India location", maximum: 15 },
  { key: "skill_overlap", label: "Skills and product", maximum: 25 },
  { key: "preferences", label: "Preferences", maximum: 15 },
  { key: "stage_and_funding", label: "Stage and funding", maximum: 5 },
];

function display(value: string | null | undefined): string {
  return value?.trim() || "Not listed";
}

function externalUrl(value: string | null | undefined): string | null {
  const candidate = value?.trim();
  if (!candidate) return null;

  try {
    const url = new URL(
      /^[a-z][a-z\d+.-]*:\/\//i.test(candidate)
        ? candidate
        : `https://${candidate}`,
    );
    return url.protocol === "http:" || url.protocol === "https:"
      ? url.toString()
      : null;
  } catch {
    return null;
  }
}

function storedReasons(value: Json | null): string[] {
  return Array.isArray(value)
    ? value.filter((reason): reason is string => typeof reason === "string")
    : [];
}

function Detail({
  label,
  value,
}: {
  label: string;
  value: string | number | null | undefined;
}) {
  return (
    <div>
      <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">
        {label}
      </dt>
      <dd className="mt-1 text-sm leading-6 text-slate-800">
        {display(value === null || value === undefined ? null : String(value))}
      </dd>
    </div>
  );
}

function ExternalLink({
  label,
  value,
}: {
  label: string;
  value: string | null;
}) {
  const href = externalUrl(value);
  if (!href) return <Detail label={label} value={value} />;

  return (
    <div>
      <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">
        {label}
      </dt>
      <dd className="mt-1 text-sm leading-6">
        <a
          className="break-all font-medium text-accent hover:underline"
          href={href}
          target="_blank"
          rel="noreferrer"
        >
          {value}
        </a>
      </dd>
    </div>
  );
}

function Breakdown({ values }: { values: ScoreBreakdown }) {
  return (
    <div className="mt-5 space-y-4">
      {BREAKDOWN_ITEMS.map(({ key, label, maximum }) => {
        const points = values[key];
        const width = Math.min(Math.abs(points) / maximum, 1) * 100;
        const negative = points < 0;
        return (
          <div key={key}>
            <div className="mb-1.5 flex items-center justify-between gap-4 text-sm">
              <span className="text-slate-700">{label}</span>
              <span
                className={
                  negative
                    ? "font-medium text-red-700"
                    : "font-medium text-slate-900"
                }
              >
                {points > 0 ? "+" : ""}
                {points}
              </span>
            </div>
            <div
              className="h-2 overflow-hidden rounded-full bg-slate-100"
              aria-label={`${label}: ${points} points`}
              role="img"
            >
              <div
                className={`h-full rounded-full ${
                  negative ? "bg-red-500" : "bg-accent"
                }`}
                style={{ width: `${width}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

function ErrorNotice({ children }: { children: React.ReactNode }) {
  return (
    <div
      role="alert"
      className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm leading-6 text-amber-900"
    >
      {children}
    </div>
  );
}

export default async function StartupPage({
  params,
  searchParams,
}: StartupPageProps) {
  if (!isUuid(params.id)) notFound();

  let supabase: ReturnType<typeof createServerSupabaseClient>;
  try {
    supabase = createServerSupabaseClient();
  } catch (error) {
    console.error("Could not initialize Supabase for startup details", error);
    return (
      <div className="mx-auto max-w-5xl px-5 py-12 sm:px-8">
        <ErrorNotice>
          Supabase is not configured. Add the required environment variables to
          load startup details.
        </ErrorNotice>
      </div>
    );
  }

  const { data: startup, error: startupError } = await supabase
    .from("startups")
    .select("*")
    .eq("id", params.id)
    .maybeSingle();
  if (startupError) {
    console.error("Could not load startup details", startupError);
    return (
      <div className="mx-auto max-w-5xl px-5 py-12 sm:px-8">
        <ErrorNotice>Could not load this startup&apos;s details.</ErrorNotice>
      </div>
    );
  }
  if (!startup) notFound();

  const { data: outreach, error: outreachError } = await supabase
    .from("outreach")
    .select("score,reasons")
    .eq("startup_id", startup.id)
    .order("updated_at", { ascending: false })
    .order("id", { ascending: true })
    .limit(1)
    .maybeSingle();
  if (outreachError) {
    console.error("Could not load startup match details", outreachError);
  }

  const queryProfileId = Array.isArray(searchParams.profileId)
    ? searchParams.profileId[0]
    : searchParams.profileId;
  let profile: Profile | null = null;
  let profileUnavailable = false;
  if (queryProfileId) {
    if (isProfileId(queryProfileId)) {
      const { data, error } = await supabase
        .from("profile")
        .select("*")
        .eq("id", queryProfileId)
        .maybeSingle();
      if (error) {
        console.error("Could not load profile for startup match details", error);
        profileUnavailable = true;
      } else {
        profile = data;
        profileUnavailable = !data;
      }
    } else {
      profileUnavailable = true;
    }
  }

  const calculated = profile
    ? scoreStartupDetailed(profile, startup)
    : null;
  const score = calculated?.score ?? outreach?.score ?? null;
  const reasons = calculated?.reasons ?? storedReasons(outreach?.reasons ?? null);
  const company = startup.company?.trim() || startup.name?.trim() || "Startup";
  const websiteUrl = externalUrl(startup.website);
  const linkedinUrl = externalUrl(startup.linkedin_company_url);
  const careersUrl = externalUrl(startup.careers_url);
  const draftFacts: EmailDraftFacts | null = profile
    ? {
        company,
        founderName: startup.founder_full_name,
        fullName: profile.full_name,
        targetRoles: profile.target_roles ?? [],
        skills: profile.skills ?? [],
        experience: profile.experience ?? [],
        projects: profile.projects ?? [],
        what: startup.what,
      }
    : null;
  const draftRequested = Array.isArray(searchParams.draft)
    ? searchParams.draft[0] === "1"
    : searchParams.draft === "1";

  return (
    <div className="mx-auto max-w-5xl px-5 pb-20 pt-10 sm:px-8 sm:pt-14">
      <Link
        className="text-sm font-medium text-accent hover:underline"
        href="/matches"
      >
        ← Back to matches
      </Link>

      <header className="mt-6 flex flex-wrap items-start justify-between gap-5">
        <div>
          <p className="text-sm font-semibold tracking-wide text-accent">
            Startup details
          </p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">
            {company}
          </h1>
          <p className="mt-2 text-base text-slate-600">
            {display(startup.role)}
            {startup.sector ? ` · ${startup.sector}` : ""}
          </p>
        </div>
        <div className="rounded-2xl border border-accent/10 bg-accent/5 px-5 py-3 text-center">
          <p className="text-3xl font-semibold text-accent">
            {score === null ? "—" : Math.round(score)}
          </p>
          <p className="text-xs font-medium text-slate-600">match score / 100</p>
        </div>
      </header>

      <div className="mt-8 grid items-start gap-5 lg:grid-cols-[minmax(0,1.35fr)_minmax(280px,0.85fr)]">
        <div className="space-y-5">
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <h2 className="text-lg font-semibold text-slate-900">
              Company overview
            </h2>
            <p className="mt-3 text-sm leading-7 text-slate-700">
              {display(startup.what)}
            </p>
            <dl className="mt-6 grid gap-x-6 gap-y-5 sm:grid-cols-2">
              <Detail label="Location" value={startup.location} />
              <Detail label="Sector" value={startup.sector} />
              <Detail label="Funding" value={startup.funding} />
              <Detail label="Stage" value={startup.stage} />
              <Detail label="Investors" value={startup.investors} />
              <Detail label="Team size" value={startup.team_size} />
              <Detail label="Founded" value={startup.founded_year} />
              <Detail label="Founder" value={startup.founder_full_name} />
              <Detail label="Founder title" value={startup.founder_title} />
            </dl>
            <div className="mt-6 flex flex-wrap gap-x-5 gap-y-2 border-t border-slate-100 pt-4 text-sm">
              {websiteUrl ? (
                <a
                  className="font-medium text-accent hover:underline"
                  href={websiteUrl}
                  target="_blank"
                  rel="noreferrer"
                >
                  Website
                </a>
              ) : null}
              {linkedinUrl ? (
                <a
                  className="font-medium text-accent hover:underline"
                  href={linkedinUrl}
                  target="_blank"
                  rel="noreferrer"
                >
                  LinkedIn
                </a>
              ) : null}
              {careersUrl ? (
                <a
                  className="font-medium text-accent hover:underline"
                  href={careersUrl}
                  target="_blank"
                  rel="noreferrer"
                >
                  Careers
                </a>
              ) : null}
              {!websiteUrl && !linkedinUrl && !careersUrl ? (
                <span className="text-slate-500">No company links listed.</span>
              ) : null}
            </div>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <h2 className="text-lg font-semibold text-slate-900">
              Why this match
            </h2>
            {profileUnavailable ? (
              <p className="mt-2 text-sm leading-6 text-amber-800">
                The saved profile could not be loaded. Showing the most recently
                saved match reasons and score instead.
              </p>
            ) : null}
            {outreachError ? (
              <p className="mt-2 text-sm leading-6 text-amber-800">
                Saved match details could not be loaded.
              </p>
            ) : null}
            <ul className="mt-4 space-y-3">
              {reasons.length > 0 ? (
                reasons.map((reason, index) => (
                  <li
                    className="flex gap-3 text-sm leading-6 text-slate-700"
                    key={`${index}-${reason}`}
                  >
                    <span
                      aria-hidden="true"
                      className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-accent"
                    />
                    {reason}
                  </li>
                ))
              ) : (
                <li className="text-sm leading-6 text-slate-600">
                  No specific profile matches were found.
                </li>
              )}
            </ul>
            {calculated ? (
              <Breakdown values={calculated.breakdown} />
            ) : (
              <p className="mt-5 text-sm leading-6 text-slate-500">
                Score breakdown is available when you open this page from your
                ranked matches.
              </p>
            )}
          </section>
        </div>

        <aside className="space-y-5">
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <h2 className="text-lg font-semibold text-slate-900">
              Contact quality
            </h2>
            <dl className="mt-5 space-y-4">
              <Detail label="Email" value={startup.email} />
              <Detail label="Email type" value={startup.email_type} />
              <Detail label="Email confidence" value={startup.email_confidence} />
              <Detail label="SMTP status" value={startup.smtp_status} />
              <ExternalLink
                label="Email source"
                value={startup.email_source_url}
              />
              <Detail label="Other contacts" value={startup.other_contacts} />
            </dl>
          </section>
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <h2 className="text-lg font-semibold text-slate-900">Next step</h2>
            <p className="mb-4 mt-2 text-sm leading-6 text-slate-600">
              Drafting is separate from sending. No message is sent from this
              page.
            </p>
            <StartupActions
              startupId={startup.id}
              draftFacts={draftFacts}
              initialDraftOpen={draftRequested}
            />
          </section>
        </aside>
      </div>
    </div>
  );
}
