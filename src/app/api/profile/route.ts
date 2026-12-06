import { NextResponse } from "next/server";
import { isUuid } from "@/lib/profile-id";
import { createServerSupabaseClient } from "@/lib/supabase";
import type {
  EducationFact,
  ExperienceFact,
  ProfileInsert,
  ProjectFact,
} from "@/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_ARRAY_ITEMS = 100;
const MAX_LIST_ITEM_LENGTH = 120;
const MAX_FACT_FIELD_LENGTH = 500;
const MAX_PROFILE_TEXT_LENGTH = 100_000;

class ProfileValidationError extends Error {}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readString(
  value: unknown,
  field: string,
  maxLength: number,
): string {
  if (typeof value !== "string") {
    throw new ProfileValidationError(`${field} must be text.`);
  }
  const trimmed = value.trim();
  if (trimmed.length > maxLength) {
    throw new ProfileValidationError(
      `${field} must be ${maxLength} characters or fewer.`,
    );
  }
  return trimmed;
}

function readNullableString(
  value: unknown,
  field: string,
  maxLength: number,
): string | null {
  if (value === null) return null;
  return readString(value, field, maxLength) || null;
}

function readStringArray(
  value: unknown,
  field: string,
): string[] {
  if (!Array.isArray(value)) {
    throw new ProfileValidationError(`${field} must be an array of strings.`);
  }
  if (value.length > MAX_ARRAY_ITEMS) {
    throw new ProfileValidationError(
      `${field} cannot contain more than ${MAX_ARRAY_ITEMS} items.`,
    );
  }
  return value.map((item, index) =>
    readString(item, `${field}[${index}]`, MAX_LIST_ITEM_LENGTH),
  );
}

function readObjectArray<T>(
  value: unknown,
  field: string,
  createItem: (item: Record<string, unknown>, index: number) => T,
): T[] {
  if (!Array.isArray(value)) {
    throw new ProfileValidationError(`${field} must be an array of objects.`);
  }
  if (value.length > MAX_ARRAY_ITEMS) {
    throw new ProfileValidationError(
      `${field} cannot contain more than ${MAX_ARRAY_ITEMS} items.`,
    );
  }
  return value.map((item, index) => {
    if (!isRecord(item)) {
      throw new ProfileValidationError(
        `${field}[${index}] must be an object.`,
      );
    }
    return createItem(item, index);
  });
}

function normalizeProfile(value: unknown): ProfileInsert {
  if (!isRecord(value)) {
    throw new ProfileValidationError("Request body must be an object.");
  }

  const id = typeof value.id === "string" ? value.id.trim() : "";
  if (!isUuid(id)) {
    throw new ProfileValidationError("A valid profile ID is required.");
  }

  const email = readNullableString(value.email, "email", 320);

  return {
    id,
    full_name: readNullableString(value.full_name, "full_name", 120),
    email: email?.toLowerCase() ?? null,
    education: readObjectArray<EducationFact>(
      value.education,
      "education",
      (item, index) => ({
        institution: readString(
          item.institution,
          `education[${index}].institution`,
          MAX_FACT_FIELD_LENGTH,
        ),
        degree: readString(
          item.degree,
          `education[${index}].degree`,
          MAX_FACT_FIELD_LENGTH,
        ),
        years: readString(
          item.years,
          `education[${index}].years`,
          MAX_FACT_FIELD_LENGTH,
        ),
      }),
    ),
    experience: readObjectArray<ExperienceFact>(
      value.experience,
      "experience",
      (item, index) => ({
        company: readString(
          item.company,
          `experience[${index}].company`,
          MAX_FACT_FIELD_LENGTH,
        ),
        role: readString(
          item.role,
          `experience[${index}].role`,
          MAX_FACT_FIELD_LENGTH,
        ),
        dates: readString(
          item.dates,
          `experience[${index}].dates`,
          MAX_FACT_FIELD_LENGTH,
        ),
      }),
    ),
    projects: readObjectArray<ProjectFact>(
      value.projects,
      "projects",
      (item, index) => ({
        name: readString(
          item.name,
          `projects[${index}].name`,
          MAX_FACT_FIELD_LENGTH,
        ),
        description: readString(
          item.description,
          `projects[${index}].description`,
          MAX_FACT_FIELD_LENGTH,
        ),
      }),
    ),
    target_roles: readStringArray(value.target_roles, "target_roles"),
    preferred_sectors: readStringArray(
      value.preferred_sectors,
      "preferred_sectors",
    ),
    cities: readStringArray(value.cities, "cities"),
    skills: readStringArray(value.skills, "skills"),
    interests: readStringArray(value.interests, "interests"),
    raw_text: readNullableString(
      value.raw_text,
      "raw_text",
      MAX_PROFILE_TEXT_LENGTH,
    ),
  };
}

export async function GET(request: Request) {
  const id = new URL(request.url).searchParams.get("id")?.trim() ?? "";
  if (!isUuid(id)) {
    return NextResponse.json(
      { error: "A valid profile ID is required." },
      { status: 400 },
    );
  }

  let supabase: ReturnType<typeof createServerSupabaseClient>;
  try {
    supabase = createServerSupabaseClient();
  } catch (error) {
    console.error("Could not initialize Supabase to load profile", error);
    return NextResponse.json(
      { error: "Supabase is not configured for profile loading." },
      { status: 500 },
    );
  }

  try {
    const { data, error } = await supabase
      .from("profile")
      .select("*")
      .eq("id", id)
      .maybeSingle();

    if (error) {
      console.error("Could not load profile from Supabase", error);
      return NextResponse.json(
        { error: "Could not load your saved profile." },
        { status: 500 },
      );
    }

    return NextResponse.json({ profile: data });
  } catch (error) {
    console.error("Profile lookup failed", error);
    return NextResponse.json(
      { error: "Could not load your saved profile." },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Request body must be valid JSON." },
      { status: 400 },
    );
  }

  let profile: ProfileInsert;
  try {
    profile = normalizeProfile(body);
  } catch (error) {
    if (error instanceof ProfileValidationError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    console.error("Could not validate profile request", error);
    return NextResponse.json(
      { error: "Could not validate the profile request." },
      { status: 500 },
    );
  }

  let supabase: ReturnType<typeof createServerSupabaseClient>;
  try {
    supabase = createServerSupabaseClient();
  } catch (error) {
    console.error("Could not initialize Supabase to save profile", error);
    return NextResponse.json(
      { error: "Supabase is not configured for profile saving." },
      { status: 500 },
    );
  }

  try {
    const { error } = await supabase
      .from("profile")
      .upsert(profile, { onConflict: "id" });

    if (error) {
      console.error("Could not save profile to Supabase", error);
      return NextResponse.json(
        { error: "Could not save your profile." },
        { status: 500 },
      );
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Profile save failed", error);
    return NextResponse.json(
      { error: "Could not save your profile." },
      { status: 500 },
    );
  }
}
