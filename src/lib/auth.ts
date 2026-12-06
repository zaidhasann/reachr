import { NextResponse } from "next/server";
import type { User } from "@supabase/supabase-js";
import { createServerSupabaseClient } from "@/lib/supabase";

type AuthenticatedContext = {
  supabase: Awaited<ReturnType<typeof createServerSupabaseClient>>;
  user: User;
};

export async function getAuthenticatedContext(): Promise<
  | { context: AuthenticatedContext; response?: never }
  | { context?: never; response: NextResponse }
> {
  let supabase: AuthenticatedContext["supabase"];
  try {
    supabase = await createServerSupabaseClient();
  } catch (error) {
    console.error("Could not initialize Supabase authentication", error);
    return {
      response: NextResponse.json(
        { error: "Supabase authentication is not configured." },
        { status: 500 },
      ),
    };
  }

  try {
    const { data, error } = await supabase.auth.getUser();
    if (error) {
      console.error("Could not verify the current user", error);
      return {
        response: NextResponse.json(
          { error: "Could not verify your sign-in. Please sign in again." },
          { status: error.status && error.status >= 500 ? 503 : 401 },
        ),
      };
    }
    if (!data.user) {
      return {
        response: NextResponse.json(
          { error: "Sign in to access this resource." },
          { status: 401 },
        ),
      };
    }
    return { context: { supabase, user: data.user } };
  } catch (error) {
    console.error("Could not verify the current user", error);
    return {
      response: NextResponse.json(
        { error: "Could not verify your sign-in." },
        { status: 503 },
      ),
    };
  }
}

export async function requirePageContext(): Promise<AuthenticatedContext> {
  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.auth.getUser();
  if (error) throw error;
  if (!data.user) throw new Error("Authentication is required.");
  return { supabase, user: data.user };
}
