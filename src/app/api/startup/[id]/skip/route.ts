import { NextResponse } from "next/server";
import { isUuid } from "@/lib/profile-id";
import { createServerSupabaseClient } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export async function POST(
  _request: Request,
  { params }: { params: { id: string } },
) {
  const startupId = params.id;
  if (!isUuid(startupId)) {
    return NextResponse.json(
      { error: "A valid startup ID is required." },
      { status: 400 },
    );
  }

  let supabase: ReturnType<typeof createServerSupabaseClient>;
  try {
    supabase = createServerSupabaseClient();
  } catch (error) {
    console.error("Could not initialize Supabase to skip startup", error);
    return NextResponse.json(
      { error: "Supabase is not configured for outreach updates." },
      { status: 500 },
    );
  }

  const { data: startup, error: startupError } = await supabase
    .from("startups")
    .select("id")
    .eq("id", startupId)
    .maybeSingle();
  if (startupError) {
    console.error("Could not load startup to skip", startupError);
    return NextResponse.json(
      { error: "Could not load the startup." },
      { status: 500 },
    );
  }
  if (!startup) {
    return NextResponse.json({ error: "Startup not found." }, { status: 404 });
  }

  const { data: existing, error: outreachError } = await supabase
    .from("outreach")
    .select("id")
    .eq("startup_id", startupId)
    .order("updated_at", { ascending: false })
    .order("id", { ascending: true })
    .limit(1)
    .maybeSingle();
  if (outreachError) {
    console.error("Could not load outreach row to skip startup", outreachError);
    return NextResponse.json(
      { error: "Could not load the outreach record." },
      { status: 500 },
    );
  }

  const updatedAt = new Date().toISOString();
  const result = existing
    ? await supabase
        .from("outreach")
        .update({ status: "skip", updated_at: updatedAt })
        .eq("id", existing.id)
        .select("id,status")
        .single()
    : await supabase
        .from("outreach")
        .insert({
          id: crypto.randomUUID(),
          startup_id: startupId,
          status: "skip",
          updated_at: updatedAt,
        })
        .select("id,status")
        .single();

  if (result.error) {
    console.error("Could not mark startup as skipped", result.error);
    return NextResponse.json(
      { error: "Could not mark this startup as skipped." },
      { status: 500 },
    );
  }

  return NextResponse.json({ outreach: result.data });
}
