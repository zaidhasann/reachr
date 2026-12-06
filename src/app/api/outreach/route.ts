import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase";

export const dynamic = "force-dynamic";

const PAGE_SIZE = 500;

export async function GET() {
  let supabase: ReturnType<typeof createServerSupabaseClient>;
  try {
    supabase = createServerSupabaseClient();
  } catch (error) {
    console.error("Could not initialize Supabase to load outreach", error);
    return NextResponse.json(
      { error: "Supabase is not configured for outreach." },
      { status: 500 },
    );
  }

  const rows = [];
  let offset = 0;
  while (true) {
    const { data, error } = await supabase
      .from("outreach")
      .select(
        "id,startup_id,subject,body,status,sent_at,updated_at,score,reasons,notes,startups(company,name,email,role)",
      )
      .order("updated_at", { ascending: false })
      .order("id", { ascending: true })
      .range(offset, offset + PAGE_SIZE - 1);
    if (error) {
      console.error("Could not load outreach rows", error);
      return NextResponse.json(
        { error: "Could not load outreach rows." },
        { status: 500 },
      );
    }

    const page = data ?? [];
    rows.push(
      ...page.map(({ startups, ...row }) => ({
        ...row,
        startup: startups,
      })),
    );
    if (page.length < PAGE_SIZE) break;
    offset += PAGE_SIZE;
  }

  return NextResponse.json({ rows });
}
