import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase";
import { safeNextPath } from "@/lib/safe-next-path";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  if (!code) {
    return NextResponse.redirect(new URL("/login?error=missing_code", url.origin));
  }

  try {
    const supabase = await createServerSupabaseClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) {
      console.error("Could not exchange the sign-in code", error);
      return NextResponse.redirect(new URL("/login?error=sign_in_failed", url.origin));
    }
  } catch (error) {
    console.error("Could not complete the Supabase sign-in callback", error);
    return NextResponse.redirect(new URL("/login?error=sign_in_failed", url.origin));
  }

  return NextResponse.redirect(
    new URL(safeNextPath(url.searchParams.get("next")), url.origin),
  );
}
