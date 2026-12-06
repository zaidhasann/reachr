import { notFound } from "next/navigation";
import EmailEditor from "./email-editor";
import { generateEmail, listUsedFacts } from "@/lib/email";
import { isProfileId, isUuid } from "@/lib/profile-id";
import { createServerSupabaseClient } from "@/lib/supabase";
import type { Json } from "@/types";

export const dynamic = "force-dynamic";

type EmailPageProps = {
  params: { outreachId: string };
  searchParams: { profileId?: string | string[] };
};

function readReasons(value: Json | null): string[] {
  return Array.isArray(value)
    ? value.filter((reason): reason is string => typeof reason === "string")
    : [];
}

function PageMessage({ children }: { children: React.ReactNode }) {
  return (
    <div
      role="alert"
      className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm leading-6 text-amber-900"
    >
      {children}
    </div>
  );
}

export default async function EmailPage({
  params,
  searchParams,
}: EmailPageProps) {
  if (!isUuid(params.outreachId)) notFound();

  let supabase: ReturnType<typeof createServerSupabaseClient>;
  try {
    supabase = createServerSupabaseClient();
  } catch (error) {
    console.error("Could not initialize Supabase for email editor", error);
    return (
      <div className="mx-auto max-w-4xl px-5 py-12 sm:px-8">
        <PageMessage>
          Supabase is not configured. Add the required environment variables to
          load this email.
        </PageMessage>
      </div>
    );
  }

  const { data: outreach, error: outreachError } = await supabase
    .from("outreach")
    .select("*")
    .eq("id", params.outreachId)
    .maybeSingle();
  if (outreachError) {
    console.error("Could not load outreach for email editor", outreachError);
    return (
      <div className="mx-auto max-w-4xl px-5 py-12 sm:px-8">
        <PageMessage>Could not load this outreach record.</PageMessage>
      </div>
    );
  }
  if (!outreach) notFound();
  if (!outreach.startup_id) {
    return (
      <div className="mx-auto max-w-4xl px-5 py-12 sm:px-8">
        <PageMessage>This outreach record is not linked to a startup.</PageMessage>
      </div>
    );
  }

  const { data: startup, error: startupError } = await supabase
    .from("startups")
    .select("*")
    .eq("id", outreach.startup_id)
    .maybeSingle();
  if (startupError) {
    console.error("Could not load startup for email editor", startupError);
    return (
      <div className="mx-auto max-w-4xl px-5 py-12 sm:px-8">
        <PageMessage>Could not load the startup details.</PageMessage>
      </div>
    );
  }
  if (!startup) notFound();

  const requestedProfileId = Array.isArray(searchParams.profileId)
    ? searchParams.profileId[0]
    : searchParams.profileId;
  const profileId =
    requestedProfileId && isProfileId(requestedProfileId)
      ? requestedProfileId
      : null;
  let profile = null;
  if (profileId) {
    const { data, error } = await supabase
      .from("profile")
      .select("*")
      .eq("id", profileId)
      .maybeSingle();
    if (error) {
      console.error("Could not load profile for email editor", error);
      return (
        <div className="mx-auto max-w-4xl px-5 py-12 sm:px-8">
          <PageMessage>Could not load the saved profile.</PageMessage>
        </div>
      );
    }
    profile = data;
  }

  const reasons = readReasons(outreach.reasons);
  const generated = profile ? generateEmail(profile, startup, reasons) : null;
  const factsUsed = profile ? listUsedFacts(profile, startup, reasons) : [];
  const company = startup.company?.trim() || startup.name?.trim() || "Startup";

  return (
    <div className="mx-auto max-w-5xl px-5 pb-20 pt-10 sm:px-8 sm:pt-14">
      <header className="mb-7 max-w-3xl">
        <p className="text-sm font-semibold tracking-wide text-accent">
          Review your draft
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">
          {company}
        </h1>
        <p className="mt-3 text-base leading-7 text-slate-600">
          Check every detail before saving or sending a test to yourself.
        </p>
      </header>
      <EmailEditor
        outreachId={outreach.id}
        initialSubject={outreach.subject ?? generated?.subject ?? ""}
        initialBody={outreach.body ?? generated?.body ?? ""}
        factsUsed={factsUsed}
        hasProfile={profile !== null}
      />
    </div>
  );
}
