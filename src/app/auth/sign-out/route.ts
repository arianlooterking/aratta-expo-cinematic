import type { NextRequest } from "next/server";
import { redirectToPath } from "@/lib/platform/redirects";
import { createServerSupabase } from "@/lib/supabase/server";

export async function POST(request: NextRequest) {
  const supabase = await createServerSupabase();
  await supabase?.auth.signOut();
  const form = await request.formData().catch(() => null);
  const lang = form?.get("lang") === "en" ? "en" : "fa";
  return redirectToPath(`/${lang}/staff/sign-in`, 303);
}
