import { NextResponse } from "next/server";
import { isUuid } from "@/lib/profile-id";
import { createServerSupabaseClient } from "@/lib/supabase";
import type { OutreachStatus } from "@/types";

export const dynamic = "force-dynamic";

const OUTREACH_STATUSES = [
  "new",
  "drafted",
  "test_sent",
  "sent",
  "followed_up",
  "replied",
  "skip",
] as const;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isOutreachStatus(value: unknown): value is OutreachStatus {
  return (
    typeof value === "string" &&
    OUTREACH_STATUSES.some((status) => status === value)
  );
}

export async function PATCH(
  request: Request,
  { params }: { params: { id: string } },
) {
  if (!isUuid(params.id)) {
    return NextResponse.json(
      { error: "A valid outreach ID is required." },
      { status: 400 },
    );
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }

  if (!isRecord(payload)) {
    return NextResponse.json({ error: "Request body must be an object." }, { status: 400 });
  }

  const updates: {
    subject?: string;
    body?: string;
    status?: OutreachStatus;
    notes?: string;
    sent_at?: string;
    updated_at: string;
  } = { updated_at: new Date().toISOString() };

  if ("subject" in payload) {
    if (typeof payload.subject !== "string") {
      return NextResponse.json({ error: "Subject must be text." }, { status: 400 });
    }
    updates.subject = payload.subject;
  }
  if ("body" in payload) {
    if (typeof payload.body !== "string") {
      return NextResponse.json({ error: "Body must be text." }, { status: 400 });
    }
    updates.body = payload.body;
  }
  if ("notes" in payload) {
    if (typeof payload.notes !== "string") {
      return NextResponse.json({ error: "Notes must be text." }, { status: 400 });
    }
    updates.notes = payload.notes;
  }
  if ("status" in payload) {
    if (!isOutreachStatus(payload.status)) {
      return NextResponse.json({ error: "Invalid outreach status." }, { status: 400 });
    }
    updates.status = payload.status;
    if (payload.status === "sent") {
      updates.sent_at = new Date().toISOString();
    }
  }
  if (Object.keys(updates).length === 1) {
    return NextResponse.json(
      { error: "Provide at least one outreach field to update." },
      { status: 400 },
    );
  }

  let supabase: ReturnType<typeof createServerSupabaseClient>;
  try {
    supabase = createServerSupabaseClient();
  } catch (error) {
    console.error("Could not initialize Supabase to update outreach", error);
    return NextResponse.json(
      { error: "Supabase is not configured for outreach updates." },
      { status: 500 },
    );
  }

  const { data, error } = await supabase
    .from("outreach")
    .update(updates)
    .eq("id", params.id)
    .select("*")
    .maybeSingle();
  if (error) {
    console.error("Could not update outreach record", error);
    return NextResponse.json(
      { error: "Could not update the outreach record." },
      { status: 500 },
    );
  }
  if (!data) {
    return NextResponse.json({ error: "Outreach record not found." }, { status: 404 });
  }

  return NextResponse.json({ outreach: data });
}
