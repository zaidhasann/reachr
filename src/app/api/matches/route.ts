import { NextResponse } from "next/server";
import { isProfileId } from "@/lib/profile-id";
import { scoreStartup } from "@/lib/match";
import { createServerSupabaseClient } from "@/lib/supabase";
import type { OutreachStatus, Startup } from "@/types";

export const dynamic = "force-dynamic";

const PAGE_SIZE = 1_000;
const WRITE_BATCH_SIZE = 50;
const STARTUP_ID_BATCH_SIZE = 100;

type ExistingOutreach = {
  id: string;
  startup_id: string | null;
  status: OutreachStatus | null;
  updated_at: string | null;
};

type MatchResult = {
  startup: Startup;
  outreach_id: string;
  status: OutreachStatus | null;
  score: number;
  reasons: string[];
};

function chunks<T>(values: T[], size: number): T[][] {
  const result: T[][] = [];
  for (let index = 0; index < values.length; index += size) {
    result.push(values.slice(index, index + size));
  }
  return result;
}

async function loadStartups(
  supabase: ReturnType<typeof createServerSupabaseClient>,
): Promise<Startup[]> {
  const startups: Startup[] = [];
  let offset = 0;

  while (true) {
    const { data, error } = await supabase
      .from("startups")
      .select("*")
      .order("id", { ascending: true })
      .range(offset, offset + PAGE_SIZE - 1);
    if (error) {
      throw new Error(`Could not load startups: ${error.message}`);
    }

    const page = data ?? [];
    startups.push(...page);
    if (page.length < PAGE_SIZE) return startups;
    offset += PAGE_SIZE;
  }
}

async function loadOutreach(
  supabase: ReturnType<typeof createServerSupabaseClient>,
  startupIds: string[],
): Promise<ExistingOutreach[]> {
  const records: ExistingOutreach[] = [];

  for (const idBatch of chunks(startupIds, STARTUP_ID_BATCH_SIZE)) {
    let offset = 0;
    while (true) {
      const { data, error } = await supabase
        .from("outreach")
        .select("id,startup_id,status,updated_at")
        .in("startup_id", idBatch)
        .order("updated_at", { ascending: false })
        .order("id", { ascending: true })
        .range(offset, offset + PAGE_SIZE - 1);
      if (error) {
        throw new Error(`Could not load outreach rows: ${error.message}`);
      }

      const page = data ?? [];
      records.push(...page);
      if (page.length < PAGE_SIZE) break;
      offset += PAGE_SIZE;
    }
  }
  return records;
}

export async function GET(request: Request) {
  const profileId = new URL(request.url).searchParams.get("profileId");
  if (!profileId || !isProfileId(profileId)) {
    return NextResponse.json(
      { error: "A valid profile ID is required." },
      { status: 400 },
    );
  }

  let supabase: ReturnType<typeof createServerSupabaseClient>;
  try {
    supabase = createServerSupabaseClient();
  } catch (error) {
    console.error("Could not initialize Supabase for matching", error);
    return NextResponse.json(
      { error: "Supabase is not configured for matching." },
      { status: 500 },
    );
  }

  const { data: profile, error: profileError } = await supabase
    .from("profile")
    .select("*")
    .eq("id", profileId)
    .maybeSingle();
  if (profileError) {
    console.error("Could not load profile for matching", profileError);
    return NextResponse.json(
      { error: "Could not load the saved profile." },
      { status: 500 },
    );
  }
  if (!profile) {
    return NextResponse.json(
      { error: "Save a profile before loading matches." },
      { status: 404 },
    );
  }

  try {
    const startups = await loadStartups(supabase);
    const existingRows = await loadOutreach(
      supabase,
      startups.map(({ id }) => id),
    );
    const existingByStartup = new Map<string, ExistingOutreach>();
    for (const row of existingRows) {
      if (row.startup_id && !existingByStartup.has(row.startup_id)) {
        existingByStartup.set(row.startup_id, row);
      }
    }

    const updatedAt = new Date().toISOString();
    const matches: MatchResult[] = startups.map((startup) => {
      const existing = existingByStartup.get(startup.id);
      const result = scoreStartup(profile, startup);
      return {
        startup,
        outreach_id: existing?.id ?? crypto.randomUUID(),
        status: existing?.status ?? "new",
        score: result.score,
        reasons: result.reasons,
      };
    });

    const writes = matches.map((match) => ({
      id: match.outreach_id,
      startup_id: match.startup.id,
      status: match.status,
      score: match.score,
      reasons: match.reasons,
      updated_at: updatedAt,
    }));

    for (const batch of chunks(writes, WRITE_BATCH_SIZE)) {
      const { error } = await supabase
        .from("outreach")
        .upsert(batch, { onConflict: "id" });
      if (error) {
        console.error("Could not save startup match scores", error);
        return NextResponse.json(
          { error: "Could not save match scores to outreach." },
          { status: 500 },
        );
      }
    }

    matches.sort((left, right) => {
      if (left.score !== right.score) return right.score - left.score;
      const leftName = left.startup.company ?? left.startup.name ?? "";
      const rightName = right.startup.company ?? right.startup.name ?? "";
      return leftName.localeCompare(rightName);
    });

    return NextResponse.json({ matches });
  } catch (error) {
    console.error("Could not calculate startup matches", error);
    return NextResponse.json(
      { error: "Could not calculate startup matches." },
      { status: 500 },
    );
  }
}
