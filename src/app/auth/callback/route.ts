import type { NextRequest } from "next/server";
import { redirectToPath, safeNextPath } from "@/lib/platform/redirects";
import { createServerSupabase } from "@/lib/supabase/server";

/** Google / Apple send the visitor back here with a one-time code. */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const next = safeNextPath(searchParams.get("next"), "/fa/staff");
  const lang = next.startsWith("/en") ? "en" : "fa";
  const code = searchParams.get("code");
  const supabase = await createServerSupabase();

  if (!supabase || !code) {
    return redirectToPath(`/${lang}/staff/sign-in?error=callback`);
  }

  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) {
    return redirectToPath(`/${lang}/staff/sign-in?error=callback`);
  }
  return redirectToPath(next);
}
