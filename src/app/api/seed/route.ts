import { NextResponse } from "next/server";
import * as XLSX from "xlsx";
import { resolve } from "node:path";
import { getAuthenticatedContext } from "@/lib/auth";
import { createServiceRoleSupabaseClient } from "@/lib/supabase";
import type { ProfileInsert, StartupInsert } from "@/types";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readCell(row: Record<string, unknown>, key: string): string | null {
  const value = row[key];
  return value == null ? null : String(value).trim() || null;
}

export async function POST(request: Request) {
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Request body must be valid JSON." },
      { status: 400 },
    );
  }
  if (
    !isRecord(payload) ||
    (payload.overwrite !== undefined && typeof payload.overwrite !== "boolean")
  ) {
    return NextResponse.json(
      { error: "Request body must be an object with an optional overwrite flag." },
      { status: 400 },
    );
  }

  const auth = await getAuthenticatedContext();
  if (!auth.context) return auth.response;
  const { supabase, user } = auth.context;

  const { data: existingProfile, error: profileLookupError } = await supabase
    .from("profile")
    .select("id")
    .eq("id", user.id)
    .maybeSingle();
  if (profileLookupError) {
    console.error("Could not check for an existing profile before seeding", profileLookupError);
    return NextResponse.json(
      { error: "Could not check the saved profile before loading sample data." },
      { status: 500 },
    );
  }
  if (existingProfile && payload.overwrite !== true) {
    return NextResponse.json(
      {
        code: "PROFILE_EXISTS",
        error: "A profile already exists. Confirm before replacing it with demo data.",
      },
      { status: 409 },
    );
  }

  let source: Record<string, unknown> | undefined;
  try {
    const workbook = XLSX.readFile(
      resolve(process.cwd(), "data", "sample-outreach.csv"),
      { raw: false },
    );
    const sheetName = workbook.SheetNames.includes("Outreach")
      ? "Outreach"
      : workbook.SheetNames[0];
    if (!sheetName) {
      return NextResponse.json(
        { error: "The bundled sample file has no worksheet." },
        { status: 500 },
      );
    }
    source = XLSX.utils.sheet_to_json<Record<string, unknown>>(
      workbook.Sheets[sheetName],
      { defval: null, raw: false },
    )[0];
  } catch (error) {
    console.error("Could not read the bundled sample file", error);
    return NextResponse.json(
      { error: "Could not read the bundled sample startup data." },
      { status: 500 },
    );
  }
  if (!source) {
    return NextResponse.json(
      { error: "The bundled sample file contains no startup rows." },
      { status: 500 },
    );
  }

  const email = readCell(source, "email")?.toLowerCase();
  if (!email || !email.endsWith("@example.com")) {
    return NextResponse.json(
      { error: "The bundled sample must use a reserved example.com email." },
      { status: 500 },
    );
  }
  const role = readCell(source, "role");
  const location = readCell(source, "location");
  const foundedYearText = readCell(source, "founded_year");
  const foundedYear = foundedYearText ? Number(foundedYearText) : null;
  if (foundedYear !== null && !Number.isSafeInteger(foundedYear)) {
    return NextResponse.json(
      { error: "The bundled sample has an invalid founded year." },
      { status: 500 },
    );
  }
  const startup: StartupInsert = {
    name: readCell(source, "name"),
    email,
    company: readCell(source, "company"),
    role,
    location,
    funding: readCell(source, "funding"),
    what: readCell(source, "what"),
    website: readCell(source, "website"),
    sector: readCell(source, "sector"),
    stage: readCell(source, "stage"),
    founder_full_name: readCell(source, "founder_full_name"),
    founder_title: readCell(source, "founder_title"),
    founded_year: foundedYear,
    company_source_url: readCell(source, "company_source_url"),
    notes: readCell(source, "notes"),
    domain: "example.com",
    contact_quality:
      role?.toLowerCase().includes("founder")
        ? "founder"
        : role?.toLowerCase().includes("team member")
          ? "team"
          : "generic",
    is_india: location?.toLowerCase().includes("india") ?? false,
  };
  const profile: ProfileInsert = {
    id: user.id,
    full_name: "Reachr Demo Candidate",
    email: "candidate@example.com",
    education: [
      {
        institution: "Example University",
        degree: "B.Tech in Computer Science",
        years: "2021–2025",
      },
    ],
    experience: [
      { company: "Demo Studio", role: "Software Intern", dates: "2024" },
    ],
    projects: [
      {
        name: "Team Dashboard",
        description: "Built a TypeScript dashboard for project tracking",
      },
    ],
    target_roles: ["Frontend Engineer"],
    preferred_sectors: ["SaaS"],
    cities: ["Bengaluru"],
    skills: ["TypeScript", "React", "Next.js", "Supabase"],
    interests: ["Product engineering"],
    raw_text: "Demo profile. All details are fictional sample data.",
  };

  let serviceSupabase: ReturnType<typeof createServiceRoleSupabaseClient>;
  try {
    serviceSupabase = createServiceRoleSupabaseClient();
  } catch (error) {
    console.error("Could not initialize sample startup import", error);
    return NextResponse.json(
      { error: "Supabase is not configured for sample startup data." },
      { status: 500 },
    );
  }

  const { error: profileError } = await supabase
    .from("profile")
    .upsert(profile, { onConflict: "id" });
  if (profileError) {
    console.error("Could not save demo profile", profileError);
    return NextResponse.json(
      { error: "Could not save the demo profile." },
      { status: 500 },
    );
  }

  const { data: savedStartup, error: startupError } = await serviceSupabase
    .from("startups")
    .upsert(startup, { onConflict: "domain,email" })
    .select("id")
    .single();
  if (startupError) {
    console.error("Could not import bundled sample startup", startupError);
    return NextResponse.json(
      { error: "Could not import the bundled sample startup." },
      { status: 500 },
    );
  }

  const { data: outreach, error: outreachLookupError } = await supabase
    .from("outreach")
    .select("id")
    .eq("profile_id", user.id)
    .eq("startup_id", savedStartup.id)
    .order("updated_at", { ascending: false })
    .order("id", { ascending: true })
    .limit(1)
    .maybeSingle();
  if (outreachLookupError) {
    console.error("Could not check the demo outreach record", outreachLookupError);
    return NextResponse.json(
      { error: "Sample data was imported, but its outreach record could not be loaded." },
      { status: 500 },
    );
  }
  if (!outreach) {
    const { error: outreachInsertError } = await supabase
      .from("outreach")
      .insert({
        id: crypto.randomUUID(),
        profile_id: user.id,
        startup_id: savedStartup.id,
        status: "new",
      });
    if (outreachInsertError) {
      console.error("Could not create demo outreach record", outreachInsertError);
      return NextResponse.json(
        { error: "Sample data was imported, but its outreach record could not be created." },
        { status: 500 },
      );
    }
  }

  return NextResponse.json({
    startupId: savedStartup.id,
  });
}
