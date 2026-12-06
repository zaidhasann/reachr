import { NextResponse } from "next/server";
import { getAuthenticatedContext } from "@/lib/auth";

export const dynamic = "force-dynamic";

const PAGE_SIZE = 500;

export async function GET() {
  const auth = await getAuthenticatedContext();
  if (!auth.context) return auth.response;
  const { supabase, user } = auth.context;

  const rows = [];
  let offset = 0;
  while (true) {
    const { data, error } = await supabase
      .from("outreach")
      .select(
        "id,profile_id,startup_id,subject,body,status,sent_at,updated_at,score,reasons,notes,startups(company,name,email,role)",
      )
      .eq("profile_id", user.id)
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
