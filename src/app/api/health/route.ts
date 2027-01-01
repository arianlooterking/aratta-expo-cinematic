import { APP_VERSION } from "@/lib/app-version";
import { recentHealth } from "@/lib/platform/health";
import { getSupabaseConfig } from "@/lib/supabase/config";

export const dynamic = "force-dynamic";

/**
 * For an uptime watcher: 200 while the site and its database answer, 503 when
 * the database is silent. Only yes and no answers, nothing private.
 *
 * A host's own restart check must use /api/version instead: the site keeps
 * working without the database, and restarting it would not bring that back.
 */
export async function GET() {
  const h = await recentHealth(getSupabaseConfig());
  const ok = h.database?.answers ?? true;
  return Response.json({ ok, version: APP_VERSION, ...h }, { status: ok ? 200 : 503, headers: { "Cache-Control": "no-store" } });
}
